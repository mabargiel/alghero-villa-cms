/**
 * Fills the new `homePage` singleton from the current hero, home sections, area highlights
 * and mini gallery, so the redesigned page has photos before the owner uploads the PRD set.
 * Slots with no current equivalent (verandas, relaxation area, host) get the closest photo
 * or stay empty.
 *
 *   npx sanity exec scripts/migrate-home-page.ts --with-user-token -- --dataset dev
 *   npx sanity exec scripts/migrate-home-page.ts --with-user-token -- --dataset production --confirm-production
 *
 * Old documents are left untouched.
 */
import {getCliClient} from 'sanity/cli'

type ImageRef = {
  _type: 'image'
  asset: {_type: 'reference'; _ref: string}
  hotspot?: unknown
  crop?: unknown
}
type MediaImage = {_type?: string; altText?: string; image?: ImageRef}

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
const TARGET_ID = 'homePage'
const published = '!(_id in path("drafts.**"))'

function media(value: MediaImage | undefined, fallbackAlt: string) {
  if (!value?.image?.asset) return undefined
  return {_type: 'mediaImage', altText: value.altText || fallbackAlt, image: value.image}
}

async function main() {
  const existing = await client.fetch<{_id: string} | null>('*[_id == $id][0]{_id}', {
    id: TARGET_ID,
  })
  if (existing && !args.includes('--force')) {
    console.error(`"${TARGET_ID}" already exists in ${dataset}. Re-run with --force to overwrite.`)
    process.exit(1)
  }

  const data = await client.fetch<{
    hero?: {images?: MediaImage[]; mobileImage?: MediaImage; video?: unknown; videoLight?: unknown}
    sections: Array<{sectionKey: string; image?: MediaImage}>
    areas?: {images?: MediaImage[]}
    mini?: {images?: Array<ImageRef & {_key: string}>}
  }>(`{
    "hero": *[_type == "hero" && ${published}] | order(_id asc)[0]{images, mobileImage, video, videoLight},
    "sections": *[_type == "homeSection" && ${published}]{sectionKey, image},
    "areas": *[_type == "areaHighlight" && ${published}] | order(_id asc)[0]{images},
    "mini": *[_type == "miniGallery" && ${published}] | order(_id asc)[0]{images}
  }`)

  const section = (key: string) => data.sections.find((s) => s.sectionKey === key)?.image
  const [interiors, verandas, summerKitchen, sportsField] = data.areas?.images ?? []

  const doc = {
    _id: TARGET_ID,
    _type: 'homePage',
    heroDesktopPoster: media(data.hero?.images?.[0], 'Villa Monte Calvia and its garden'),
    heroMobile: media(data.hero?.mobileImage, 'Villa Monte Calvia'),
    heroVideo: data.hero?.video,
    heroVideoLight: data.hero?.videoLight,
    verandas: media(
      verandas ?? section('interiors'),
      'Breakfast table on the veranda with a view of the hills',
    ),
    villa: media(section('property'), 'Living room of Villa Monte Calvia'),
    garden: media(section('garden'), 'Garden at sunset with lit yuccas'),
    beaches: media(section('beaches'), 'Turquoise water near Capo Caccia'),
    location: media(section('location'), 'Alghero harbour and old town at dusk'),
    tiles: {
      _type: 'object',
      outdoorKitchen: media(summerKitchen, 'Gazebo with outdoor kitchen'),
      sportsCourt: media(sportsField, 'Multi-sports court'),
      bedrooms: media(interiors, 'Bedroom with garden view'),
      relaxationArea: media(verandas, 'View over the valley from the relaxation area'),
    },
    gallery: (data.mini?.images ?? []).slice(0, 5).map((image) => ({
      _type: 'mediaImage',
      _key: image._key,
      altText: 'Villa Monte Calvia',
      image: {_type: 'image', asset: image.asset, hotspot: image.hotspot, crop: image.crop},
    })),
  }

  await client.createOrReplace(doc)
  const filled = Object.entries(doc).filter(([, value]) => value !== undefined).length
  console.log(`Wrote "${TARGET_ID}" to ${dataset} (${filled} fields set). Host photo left empty.`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
