import {CalendarIcon} from '@sanity/icons'
import {Badge, Box, Button, Card, Flex, Grid, Heading, Stack, Text} from '@sanity/ui'
import {useEffect, useMemo, useState, type CSSProperties} from 'react'
import {IntentButton, useClient, type Tool} from 'sanity'
import {addDaysIso, resolveNight, type PricePeriod} from '../lib/pricing'

type DateBlock = {_key: string; startDate: string; endDate: string; note?: string}
type BusyRange = {from: string; to: string}
type PricingDoc = {_id: string; periods?: PricePeriod[]; blocks?: DateBlock[]}

const SITE_URL = (process.env.SANITY_STUDIO_SITE_URL || 'https://montecalvia.com').replace(
  /\/$/,
  '',
)
const MONTHS = [
  'Styczeń',
  'Luty',
  'Marzec',
  'Kwiecień',
  'Maj',
  'Czerwiec',
  'Lipiec',
  'Sierpień',
  'Wrzesień',
  'Październik',
  'Listopad',
  'Grudzień',
]
const WEEKDAYS = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']

function todayIso() {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

function isBusy(date: string, busy: BusyRange[]) {
  return busy.some((range) => range.from <= date && date < range.to)
}

function blockFor(date: string, blocks: DateBlock[]) {
  return blocks.find((block) => block.startDate <= date && date <= block.endDate)
}

function usePricingDoc() {
  const client = useClient({apiVersion: '2024-10-01'})
  const [doc, setDoc] = useState<PricingDoc | null>(null)

  useEffect(() => {
    const query = '*[_id in ["pricingConfig", "drafts.pricingConfig"]]{_id, periods, blocks}'
    const load = () =>
      client.fetch<PricingDoc[]>(query).then((docs) => {
        setDoc(docs.find((d) => d._id.startsWith('drafts.')) ?? docs[0] ?? null)
      })
    load()
    const subscription = client.listen(query).subscribe(() => setTimeout(load, 500))
    return () => subscription.unsubscribe()
  }, [client])

  return doc
}

function useBusyRanges() {
  const [state, setState] = useState<{busy: BusyRange[]; error: boolean}>({busy: [], error: false})
  useEffect(() => {
    fetch(`${SITE_URL}/api/availability?source=feed`)
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((data: {busy: BusyRange[]}) => setState({busy: data.busy, error: false}))
      .catch(() => setState({busy: [], error: true}))
  }, [])
  return state
}

type DayInfo = {
  date: string
  price?: number
  originalPrice?: number
  period?: PricePeriod
  overridden: PricePeriod[]
  busy: boolean
  block?: DateBlock
  past: boolean
}

function dayStyle(day: DayInfo, selected: boolean): CSSProperties {
  const style: CSSProperties = {
    minHeight: 44,
    padding: 4,
    borderRadius: 4,
    cursor: 'pointer',
    border: '1px solid transparent',
    background: 'var(--card-bg-color)',
    opacity: day.past ? 0.4 : 1,
  }
  if (day.busy) style.background = 'var(--card-muted-bg-color, #e3e4e8)'
  if (day.block) {
    style.background =
      'repeating-linear-gradient(45deg, #f3d9b1, #f3d9b1 4px, transparent 4px, transparent 8px)'
  }
  if (!day.period && !day.past) style.border = '1px solid #e0443e'
  if (selected) style.outline = '2px solid #2276fc'
  return style
}

function MonthGrid({
  year,
  month,
  info,
  selected,
  onSelect,
}: {
  year: number
  month: number
  info: (date: string) => DayInfo
  selected?: string
  onSelect: (date: string) => void
}) {
  const first = `${year}-${String(month + 1).padStart(2, '0')}-01`
  const leading = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const days = Array.from({length: daysInMonth}, (_, i) => info(addDaysIso(first, i)))

  return (
    <Card padding={3} radius={2} shadow={1}>
      <Stack space={3}>
        <Heading size={1}>
          {MONTHS[month]} {year}
        </Heading>
        <Grid columns={7} gap={1}>
          {WEEKDAYS.map((weekday) => (
            <Text key={weekday} size={0} muted align="center">
              {weekday}
            </Text>
          ))}
          {Array.from({length: leading}, (_, i) => (
            <div key={`empty-${i}`} />
          ))}
          {days.map((day) => (
            <div
              key={day.date}
              role="button"
              tabIndex={0}
              title={day.date}
              style={dayStyle(day, day.date === selected)}
              onClick={() => onSelect(day.date)}
              onKeyDown={(event) => event.key === 'Enter' && onSelect(day.date)}
            >
              <Text size={0} weight="semibold">
                {Number(day.date.slice(8))}
              </Text>
              <Text size={0} muted={!day.originalPrice}>
                {day.price ? `${day.price}€` : '–'}
              </Text>
            </div>
          ))}
        </Grid>
      </Stack>
    </Card>
  )
}

function DayDetails({day}: {day: DayInfo}) {
  return (
    <Card padding={4} radius={2} shadow={1}>
      <Stack space={4}>
        <Heading size={1}>{day.date}</Heading>
        {day.busy && <Badge tone="caution">Zajęte (rezerwacja z portalu)</Badge>}
        {day.block && <Text size={1}>Blokada{day.block.note ? `: ${day.block.note}` : ''}</Text>}
        {day.period ? (
          <Stack space={2}>
            <Text size={1} weight="semibold">
              Obowiązuje: {day.period.label} · {day.period.pricePerNight} € · priorytet{' '}
              {day.period.priority}
              {day.period.isPromotion ? ' · promocja' : ''}
            </Text>
            {day.overridden.map((period) => (
              <Text key={period._key} size={1} muted>
                Zastąpiony: {period.label} · {period.pricePerNight} € · priorytet {period.priority}
              </Text>
            ))}
          </Stack>
        ) : (
          <Text size={1}>Brak ceny – ten dzień jest dla gości niedostępny.</Text>
        )}
        <IntentButton
          intent="edit"
          params={{id: 'pricingConfig', type: 'pricingConfig'}}
          text="Edytuj cennik"
          mode="ghost"
        />
      </Stack>
    </Card>
  )
}

function Legend() {
  const swatch = (style: CSSProperties) => (
    <span style={{display: 'inline-block', width: 14, height: 14, borderRadius: 3, ...style}} />
  )
  return (
    <Flex gap={4} wrap="wrap">
      <Flex gap={2} align="center">
        {swatch({background: 'var(--card-muted-bg-color, #e3e4e8)'})}
        <Text size={1}>Rezerwacja z portalu</Text>
      </Flex>
      <Flex gap={2} align="center">
        {swatch({
          background:
            'repeating-linear-gradient(45deg, #f3d9b1, #f3d9b1 4px, transparent 4px, transparent 8px)',
        })}
        <Text size={1}>Twoja blokada</Text>
      </Flex>
      <Flex gap={2} align="center">
        {swatch({border: '1px solid #e0443e'})}
        <Text size={1}>Brak ceny</Text>
      </Flex>
    </Flex>
  )
}

function CalendarTool() {
  const doc = usePricingDoc()
  const {busy, error} = useBusyRanges()
  const [selected, setSelected] = useState<string>()
  const today = todayIso()

  const info = useMemo(() => {
    const periods = (doc?.periods ?? []).filter((p) => p.startDate && p.endDate)
    const blocks = (doc?.blocks ?? []).filter((b) => b.startDate && b.endDate)
    return (date: string): DayInfo => {
      const night = resolveNight(date, periods)
      return {
        date,
        price: night?.price,
        originalPrice: night?.originalPrice,
        period: night?.period,
        overridden: night?.overridden ?? [],
        busy: isBusy(date, busy),
        block: blockFor(date, blocks),
        past: date < today,
      }
    }
  }, [doc, busy, today])

  const [year, month] = today.split('-').map(Number)
  const months = Array.from({length: 12}, (_, i) => {
    const index = month - 1 + i
    return {year: year + Math.floor(index / 12), month: index % 12}
  })

  return (
    <Box padding={4} style={{overflow: 'auto', height: '100%'}}>
      <Stack space={4}>
        <Heading size={2}>Kalendarz</Heading>
        <Text size={1} muted>
          Ceny, jakie zobaczy gość, rezerwacje z portali i Twoje blokady. Widok uwzględnia
          nieopublikowane zmiany w cenniku.
        </Text>
        {error && (
          <Card tone="caution" padding={3} radius={2}>
            <Text size={1}>
              Nie udało się pobrać rezerwacji z portali. Ceny i blokady są aktualne.
            </Text>
          </Card>
        )}
        <Legend />
        <Flex gap={4} align="flex-start" wrap="wrap">
          <Box flex={3} style={{minWidth: 320}}>
            <Grid columns={[1, 1, 2, 3]} gap={3}>
              {months.map(({year: y, month: m}) => (
                <MonthGrid
                  key={`${y}-${m}`}
                  year={y}
                  month={m}
                  info={info}
                  selected={selected}
                  onSelect={setSelected}
                />
              ))}
            </Grid>
          </Box>
          <Box flex={1} style={{minWidth: 260, position: 'sticky', top: 0}}>
            {selected ? (
              <DayDetails day={info(selected)} />
            ) : (
              <Card padding={4} radius={2} shadow={1}>
                <Stack space={3}>
                  <Text size={1}>Kliknij dzień, żeby zobaczyć, skąd bierze się jego cena.</Text>
                  <Button text="Dzisiaj" mode="ghost" onClick={() => setSelected(today)} />
                </Stack>
              </Card>
            )}
          </Box>
        </Flex>
      </Stack>
    </Box>
  )
}

export const availabilityCalendarTool: Tool = {
  name: 'kalendarz',
  title: 'Kalendarz',
  icon: CalendarIcon,
  component: CalendarTool,
}
