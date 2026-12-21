/**
 * Copies the old pricing document (ranges with nested promotions) into the new
 * `pricingConfig` singleton (flat periods with priorities), then proves that every
 * night costs the same in both models.
 *
 *   npx sanity exec scripts/migrate-pricing.ts --with-user-token -- --dataset dev
 *   npx sanity exec scripts/migrate-pricing.ts --with-user-token -- --dataset production --confirm-production
 *
 * The old document is left untouched. The new one also keeps the old `baseRanges` and
 * `perks`, so code still reading the old model keeps working during the switch-over.
 */
import {getCliClient} from 'sanity/cli'
import {addDaysIso, resolveNight, type PricePeriod} from '../lib/pricing'

type OldPromotion = {
  _key: string
  label: string
  startDate: string
  endDate: string
  type: 'percentage' | 'fixed'
  value: number
}
type OldRange = {
  _key: string
  label: string
  startDate: string
  endDate: string
  pricePerDay: number
  promotions?: OldPromotion[] | null
}
type OldDoc = {_id: string; baseRanges?: OldRange[]; perks?: string[] | null}

const args = process.argv.slice(2)
const dataset = args[args.indexOf('--dataset') + 1] || 'dev'
if (dataset === 'production' && !args.includes('--confirm-production')) {
  console.error('Refusing to write to production without --confirm-production.')
  process.exit(1)
}

const client = getCliClient({apiVersion: '2024-10-01'}).withConfig({
  dataset,
  // `--with-user-token` does not reach the client in this CLI version; accept a token from env.
  ...(process.env.SANITY_AUTH_TOKEN ? {token: process.env.SANITY_AUTH_TOKEN} : {}),
})
const TARGET_ID = 'pricingConfig'

function oldPromotionPrice(range: OldRange, promotion: OldPromotion) {
  if (promotion.type === 'fixed') return promotion.value
  return Math.round(range.pricePerDay * (1 - promotion.value / 100) * 100) / 100
}

function oldNightPrice(date: string, ranges: OldRange[]) {
  const range = ranges.find((r) => r.startDate <= date && date <= r.endDate)
  if (!range) return null
  const promotion = range.promotions?.find((p) => p.startDate <= date && date <= p.endDate)
  return promotion ? oldPromotionPrice(range, promotion) : range.pricePerDay
}

async function main() {
  const existing = await client.fetch<{_id: string} | null>('*[_id == $id][0]{_id}', {
    id: TARGET_ID,
  })
  if (existing && !args.includes('--force')) {
    console.error(`"${TARGET_ID}" already exists in ${dataset}. Re-run with --force to overwrite.`)
    process.exit(1)
  }

  const old = await client.fetch<OldDoc | null>(
    '*[_type == "pricingConfig" && _id != $id && !(_id in path("drafts.**"))] | order(_id asc)[0]{_id, baseRanges, perks}',
    {id: TARGET_ID},
  )
  const ranges = old?.baseRanges ?? []

  const periods: Array<PricePeriod & {_type: 'pricePeriod'}> = []
  for (const range of ranges) {
    periods.push({
      _type: 'pricePeriod',
      _key: range._key,
      label: range.label,
      startDate: range.startDate,
      endDate: range.endDate,
      pricePerNight: range.pricePerDay,
      priority: 1,
      isPromotion: false,
    })
    for (const promotion of range.promotions ?? []) {
      periods.push({
        _type: 'pricePeriod',
        _key: promotion._key,
        label: promotion.label,
        startDate: promotion.startDate,
        endDate: promotion.endDate,
        pricePerNight: oldPromotionPrice(range, promotion),
        priority: 2,
        isPromotion: true,
      })
    }
  }

  const mismatches: string[] = []
  for (const range of ranges) {
    for (let date = range.startDate; date <= range.endDate; date = addDaysIso(date, 1)) {
      const before = oldNightPrice(date, ranges)
      const after = resolveNight(date, periods)?.price ?? null
      if (before !== after) mismatches.push(`${date}: ${before} → ${after}`)
    }
  }
  if (mismatches.length > 0) {
    console.error('Per-night prices differ, nothing written:\n' + mismatches.join('\n'))
    process.exit(1)
  }

  await client.createOrReplace({
    _id: TARGET_ID,
    _type: 'pricingConfig',
    periods,
    blocks: [],
    settings: {
      cleaningFee: 450,
      minNights: 7,
      depositAmount: 1000,
      checkInFrom: '16:00',
      checkInUntil: '22:00',
      checkOutBy: '10:00',
      maxAdults: 10,
      maxPeople: 12,
    },
    baseRanges: ranges,
    perks: old?.perks ?? [],
  })
  console.log(
    `Wrote "${TARGET_ID}" to ${dataset}: ${periods.length} periods from ${ranges.length} ranges (source ${old?._id ?? 'none'}). Per-night diff: empty.`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
