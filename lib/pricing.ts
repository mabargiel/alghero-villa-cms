// Shared price resolver. An identical copy lives in alghero-house/app/src/lib/pricing.ts;
// `npm run check:pricing` in the CMS repo fails when the two drift apart.
// Dates are ISO "YYYY-MM-DD" strings in the villa's time zone, so no Date/time-zone math leaks in.

export type PricePeriod = {
  _key: string
  label: string
  startDate: string
  endDate: string
  pricePerNight: number
  priority: number
  isPromotion?: boolean
}

export type NightPrice = {
  date: string
  price: number
  period: PricePeriod
  originalPrice?: number
  overridden: PricePeriod[]
}

export type StaySegment = {
  startDate: string
  endDate: string
  nights: number
  label: string
  pricePerNight: number
  total: number
  isPromotion: boolean
  originalTotal?: number
}

export type StayPrice = {
  nights: number
  nightsTotal: number
  cleaningFee: number
  total: number
  segments: StaySegment[]
  hasPromotion: boolean
}

export function addDaysIso(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + days))
  return date.toISOString().slice(0, 10)
}

export function nightsBetween(arrival: string, departure: string): number {
  const toUtc = (iso: string) => {
    const [year, month, day] = iso.split('-').map(Number)
    return Date.UTC(year, month - 1, day)
  }
  return Math.round((toUtc(departure) - toUtc(arrival)) / 86_400_000)
}

function covers(period: PricePeriod, date: string): boolean {
  return period.startDate <= date && date <= period.endDate
}

export function resolveNight(date: string, periods: readonly PricePeriod[]): NightPrice | null {
  const covering = periods
    .filter((period) => covers(period, date))
    .sort((a, b) => b.priority - a.priority)
  const [winner, ...rest] = covering
  if (!winner) return null
  const next = rest[0]
  return {
    date,
    price: winner.pricePerNight,
    period: winner,
    originalPrice: winner.isPromotion && next ? next.pricePerNight : undefined,
    overridden: rest,
  }
}

export function priceStay(
  arrival: string,
  departure: string,
  periods: readonly PricePeriod[],
  cleaningFee: number,
): StayPrice | null {
  const nights = nightsBetween(arrival, departure)
  if (nights < 1) return null

  const segments: StaySegment[] = []
  for (let i = 0; i < nights; i++) {
    const date = addDaysIso(arrival, i)
    const night = resolveNight(date, periods)
    if (!night) return null

    const last = segments.at(-1)
    const sameSegment =
      last &&
      last.label === night.period.label &&
      last.pricePerNight === night.price &&
      last.isPromotion === Boolean(night.originalPrice)
    if (sameSegment) {
      last.nights += 1
      last.total += night.price
      last.endDate = addDaysIso(date, 1)
      if (night.originalPrice) last.originalTotal = (last.originalTotal ?? 0) + night.originalPrice
    } else {
      segments.push({
        startDate: date,
        endDate: addDaysIso(date, 1),
        nights: 1,
        label: night.period.label,
        pricePerNight: night.price,
        total: night.price,
        isPromotion: Boolean(night.originalPrice),
        originalTotal: night.originalPrice,
      })
    }
  }

  const nightsTotal = segments.reduce((sum, segment) => sum + segment.total, 0)
  return {
    nights,
    nightsTotal,
    cleaningFee,
    total: nightsTotal + cleaningFee,
    segments,
    hasPromotion: segments.some((segment) => segment.isPromotion),
  }
}

export function findSamePriorityOverlaps(
  periods: readonly PricePeriod[],
): Array<[PricePeriod, PricePeriod]> {
  const clashes: Array<[PricePeriod, PricePeriod]> = []
  periods.forEach((a, i) => {
    periods.slice(i + 1).forEach((b) => {
      const overlaps = a.startDate <= b.endDate && b.startDate <= a.endDate
      if (a.priority === b.priority && overlaps) clashes.push([a, b])
    })
  })
  return clashes
}
