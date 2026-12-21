import {defineCliConfig} from 'sanity/cli'

export default defineCliConfig({
  api: {
    projectId: 'x4fnelpw',
    dataset: 'dev'
  },
  // PR builds deploy to a separate host so the owner's production Studio is never replaced.
  studioHost: process.env.SANITY_STUDIO_HOSTNAME || 'algherocms',
  deployment: {
    /**
     * Enable auto-updates for studios.
     * Learn more at https://www.sanity.io/docs/studio/latest-version-of-sanity#k47faf43faf56
     */
    autoUpdates: true,
  }
})
