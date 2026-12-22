import {defineArrayMember, defineField, defineType} from 'sanity'
import {findSamePriorityOverlaps, type PricePeriod} from '../lib/pricing'

const PL_MONTHS = [
  'sty',
  'lut',
  'mar',
  'kwi',
  'maj',
  'cze',
  'lip',
  'sie',
  'wrz',
  'paź',
  'lis',
  'gru',
]

function formatDay(iso?: string) {
  if (!iso) return '?'
  const [year, month, day] = iso.split('-').map(Number)
  return `${day} ${PL_MONTHS[month - 1]} ${year}`
}

type DateRangeParent = {startDate?: string; endDate?: string}

const lastNightValidation = defineField({
  name: 'endDate',
  title: 'Ostatnia noc',
  description: 'Włącznie. Np. dla pobytów do 31 sierpnia (wyjazd 1 września) wpisz 31 sierpnia.',
  type: 'date',
  validation: (rule) =>
    rule.required().custom((endDate, context) => {
      const parent = context.parent as DateRangeParent | undefined
      if (!parent?.startDate || !endDate) return true
      return endDate >= parent.startDate
        ? true
        : 'Ostatnia noc nie może być wcześniej niż pierwsza noc.'
    }),
})

export const pricePeriod = defineType({
  name: 'pricePeriod',
  title: 'Okres cenowy',
  type: 'object',
  fields: [
    defineField({
      name: 'label',
      title: 'Nazwa',
      description:
        'Widoczna tylko dla Ciebie i w mailu z zapytaniem, np. „Lato 2027” albo „Promocja lipiec”.',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'startDate',
      title: 'Pierwsza noc',
      type: 'date',
      validation: (rule) => rule.required(),
    }),
    lastNightValidation,
    defineField({
      name: 'pricePerNight',
      title: 'Cena za noc (€)',
      description: 'Dokładnie ta kwota, którą zobaczy gość. Strona niczego nie przelicza.',
      type: 'number',
      validation: (rule) => rule.required().positive(),
    }),
    defineField({
      name: 'priority',
      title: 'Priorytet',
      description:
        'Gdy okresy się nakładają, wygrywa wyższy priorytet. Sezony zwykle 1, promocje i wyjątki 2 lub więcej.',
      type: 'number',
      initialValue: 1,
      options: {list: [1, 2, 3, 4, 5, 6, 7, 8, 9], layout: 'radio', direction: 'horizontal'},
      validation: (rule) => rule.required().integer().min(1).max(9),
    }),
    defineField({
      name: 'isPromotion',
      title: 'Pokaż jako promocję',
      description:
        'Gość zobaczy przekreśloną cenę okresu, który ten okres zastępuje, a w kalendarzu oznaczenie „promocja”.',
      type: 'boolean',
      initialValue: false,
    }),
  ],
  preview: {
    select: {
      label: 'label',
      startDate: 'startDate',
      endDate: 'endDate',
      price: 'pricePerNight',
      priority: 'priority',
      isPromotion: 'isPromotion',
    },
    prepare({label, startDate, endDate, price, priority, isPromotion}) {
      const parts = [
        `${formatDay(startDate)} – ${formatDay(endDate)}`,
        price ? `${price} €/noc` : 'brak ceny',
        `priorytet ${priority ?? 1}`,
      ]
      if (isPromotion) parts.push('promocja')
      return {title: label || 'Okres cenowy', subtitle: parts.join(' · ')}
    },
  },
})

export const dateBlock = defineType({
  name: 'dateBlock',
  title: 'Blokada',
  type: 'object',
  fields: [
    defineField({
      name: 'startDate',
      title: 'Pierwsza zablokowana noc',
      type: 'date',
      validation: (rule) => rule.required(),
    }),
    {...lastNightValidation, title: 'Ostatnia zablokowana noc'},
    defineField({
      name: 'note',
      title: 'Notatka',
      description: 'Tylko dla Ciebie. Gość widzi zablokowane dni po prostu jako zajęte.',
      type: 'string',
    }),
  ],
  preview: {
    select: {startDate: 'startDate', endDate: 'endDate', note: 'note'},
    prepare({startDate, endDate, note}) {
      return {
        title: `${formatDay(startDate)} – ${formatDay(endDate)}`,
        subtitle: note || 'Blokada',
      }
    },
  },
})

const settingsNumber = (name: string, title: string, initialValue: number, description?: string) =>
  defineField({
    name,
    title,
    description,
    type: 'number',
    initialValue,
    validation: (rule) => rule.required().min(0),
  })

const settingsTime = (name: string, title: string, initialValue: string) =>
  defineField({
    name,
    title,
    type: 'string',
    initialValue,
    validation: (rule) =>
      rule.required().regex(/^([01]\d|2[0-3]):[0-5]\d$/, {name: 'godzina GG:MM'}),
  })

export const pricingConfig = defineType({
  name: 'pricingConfig',
  title: 'Cennik i terminy',
  type: 'document',
  groups: [
    {name: 'prices', title: 'Ceny', default: true},
    {name: 'blocks', title: 'Blokady'},
    {name: 'settings', title: 'Ustawienia rezerwacji'},
  ],
  fields: [
    defineField({
      name: 'periods',
      title: 'Okresy cenowe',
      description:
        'Każda noc kosztuje tyle, ile okres o najwyższym priorytecie, który ją obejmuje. Noce bez żadnego okresu są dla gości niedostępne.',
      type: 'array',
      group: 'prices',
      of: [defineArrayMember({type: 'pricePeriod'})],
      validation: (rule) =>
        rule.custom((periods) => {
          const items = (periods ?? []) as PricePeriod[]
          const complete = items.filter((p) => p.startDate && p.endDate && p.priority)
          const [clash] = findSamePriorityOverlaps(complete)
          if (!clash) return true
          const [a, b] = clash
          return `Okresy „${a.label}” i „${b.label}” mają ten sam priorytet (${a.priority}) i nakładają się. Zmień daty albo nadaj jednemu z nich wyższy priorytet.`
        }),
    }),
    defineField({
      name: 'blocks',
      title: 'Blokady',
      description:
        'Zamyka terminy tylko na stronie. Rezerwacje z Airbnb, Booking i Vrbo strona widzi sama.',
      type: 'array',
      group: 'blocks',
      of: [defineArrayMember({type: 'dateBlock'})],
    }),
    defineField({
      name: 'settings',
      title: 'Ustawienia rezerwacji',
      type: 'object',
      group: 'settings',
      options: {collapsible: false},
      fields: [
        settingsNumber('cleaningFee', 'Sprzątanie i pościel (€ za pobyt)', 450),
        settingsNumber('minNights', 'Minimalna liczba nocy', 7),
        settingsNumber('depositAmount', 'Kaucja zwrotna (€)', 1000),
        settingsTime('checkInFrom', 'Zameldowanie od', '16:00'),
        settingsTime('checkInUntil', 'Zameldowanie do', '22:00'),
        settingsTime('checkOutBy', 'Wymeldowanie do', '10:00'),
        settingsNumber('maxAdults', 'Maks. liczba dorosłych', 10),
        settingsNumber('maxPeople', 'Maks. liczba osób razem z dziećmi', 12),
      ],
    }),

    // Pre-2027 model, kept read-only so the production document stays intact until the
    // migration has run there. Removed in the follow-up cleanup (task 6.4).
    defineField({
      name: 'baseRanges',
      title: 'Stare zakresy cenowe (nieużywane)',
      type: 'array',
      of: [defineArrayMember({type: 'pricingRange'})],
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: 'perks',
      title: 'Stare udogodnienia (nieużywane)',
      type: 'array',
      of: [defineArrayMember({type: 'string'})],
      readOnly: true,
      hidden: true,
    }),
  ],
  preview: {prepare: () => ({title: 'Cennik i terminy'})},
})
