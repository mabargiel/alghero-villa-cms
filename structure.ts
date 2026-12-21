import {CalendarIcon, HomeIcon} from '@sanity/icons'
import type {StructureResolver} from 'sanity/structure'

export const SINGLETONS = {
  homePage: {id: 'homePage', title: 'Strona główna', icon: HomeIcon},
  pricingConfig: {id: 'pricingConfig', title: 'Cennik i terminy', icon: CalendarIcon},
} as const

// Types replaced by the singletons above. They stay in the schema so the production
// documents keep working until the migration runs there, but are hidden from the menu.
const RETIRED_TYPES = new Set(['homeSection', 'areaHighlight', 'hero', 'miniGallery'])

const singletonTypes = new Set<string>(Object.keys(SINGLETONS))

export const structure: StructureResolver = (S) =>
  S.list()
    .title('Treści')
    .items([
      ...Object.entries(SINGLETONS).map(([type, {id, title, icon}]) =>
        S.listItem()
          .title(title)
          .id(id)
          .icon(icon)
          .child(S.document().schemaType(type).documentId(id).title(title)),
      ),
      S.divider(),
      ...S.documentTypeListItems().filter((item) => {
        const id = item.getId() ?? ''
        return !singletonTypes.has(id) && !RETIRED_TYPES.has(id)
      }),
    ])
