import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {schemaTypes} from './schemaTypes'
import {SINGLETONS, structure} from './structure'
import {availabilityCalendarTool} from './tools/availabilityCalendar'

const dataset =
  process.env.SANITY_STUDIO_DATASET || process.env.NEXT_PUBLIC_SANITY_DATASET || 'dev'

export default defineConfig({
  name: 'default',
  title: 'alghero-villa-cms',

  projectId: 'x4fnelpw',
  dataset,

  plugins: [structureTool({structure}), visionTool()],

  tools: (prev) => [...prev, availabilityCalendarTool],

  schema: {
    types: schemaTypes,
    // Singletons are opened from the menu only; hide them from "create new".
    templates: (templates) => templates.filter(({schemaType}) => !(schemaType in SINGLETONS)),
  },

  document: {
    actions: (actions, {schemaType}) =>
      schemaType in SINGLETONS
        ? actions.filter(({action}) => action !== 'duplicate' && action !== 'delete')
        : actions,
  },
})
