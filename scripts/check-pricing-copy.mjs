/* global process, console, URL */
// Fails when lib/pricing.ts differs from the site's copy (alghero-house/app/src/lib/pricing.ts).
// Usage: node scripts/check-pricing-copy.mjs [path-to-site-copy]
import {readFileSync} from 'node:fs'

const sitePath = process.argv[2] || '../alghero-house/app/src/lib/pricing.ts'
const studio = readFileSync(new URL('../lib/pricing.ts', import.meta.url), 'utf8')
const site = readFileSync(sitePath, 'utf8')
if (studio !== site) {
  console.error(`lib/pricing.ts differs from ${sitePath}. Copy one over the other.`)
  process.exit(1)
}
console.log('Price resolver copies are identical.')
