import {defineArrayMember, defineField, defineType} from 'sanity'

const image = (name: string, title: string, description?: string, required = true) =>
  defineField({
    name,
    title,
    description,
    type: 'mediaImage',
    validation: required ? (rule) => rule.required() : undefined,
  })

export const homePage = defineType({
  name: 'homePage',
  title: 'Strona główna',
  type: 'document',
  groups: [
    {name: 'hero', title: 'Powitanie', default: true},
    {name: 'sections', title: 'Sekcje'},
    {name: 'tiles', title: 'Kafelki'},
    {name: 'gallery', title: 'Galeria'},
    {name: 'host', title: 'Gospodyni'},
  ],
  fields: [
    {
      ...image(
        'heroDesktopPoster',
        'Powitanie – zdjęcie na komputer (poster filmu)',
        'Pokazuje się od razu, zanim film się załaduje. Poziome, min. 1920 px szerokości.',
      ),
      group: 'hero',
    },
    {
      ...image(
        'heroMobile',
        'Powitanie – zdjęcie na telefon',
        'Pionowe (np. 786×1320), bez napisów. Kadrowane od góry, tekst wypada na niebie.',
      ),
      group: 'hero',
    },
    defineField({
      name: 'heroVideo',
      title: 'Powitanie – film na komputer',
      description: 'MP4, bez dźwięku. Na telefonie film się nie wyświetla.',
      type: 'file',
      options: {accept: 'video/mp4'},
      group: 'hero',
    }),
    defineField({
      name: 'heroVideoLight',
      title: 'Powitanie – lżejszy film (wolne łącze)',
      description: 'Opcjonalny. 720p, mniejszy plik, dla gości z wolnym internetem.',
      type: 'file',
      options: {accept: 'video/mp4'},
      group: 'hero',
    }),

    {...image('verandas', 'Werandy i widok'), group: 'sections'},
    {...image('villa', 'Willa (salon)'), group: 'sections'},
    {
      ...image('garden', 'Ogród i wieczory', 'Kadrowane od góry, żeby nie było widać drogi.'),
      group: 'sections',
    },
    {...image('beaches', 'Plaże'), group: 'sections'},
    {...image('location', 'Lokalizacja'), group: 'sections'},

    defineField({
      name: 'tiles',
      title: 'Kafelki',
      description: 'Pionowe 4:5 albo kwadratowe. Główna treść w środku kadru.',
      type: 'object',
      group: 'tiles',
      options: {collapsible: false},
      fields: [
        image('outdoorKitchen', 'Kuchnia letnia'),
        image('sportsCourt', 'Boisko wielofunkcyjne'),
        image('bedrooms', 'Sypialnie i wnętrza'),
        image('relaxationArea', 'Strefa relaksu'),
      ],
    }),

    defineField({
      name: 'gallery',
      title: 'Galeria (5 zdjęć w jednym rzędzie)',
      description:
        'W tej kolejności, w jakiej mają się wyświetlać. Zdjęcia poziome zajmują automatycznie dwa razy więcej miejsca. Najlepiej 2 poziome i 3 pionowe.',
      type: 'array',
      group: 'gallery',
      of: [defineArrayMember({type: 'mediaImage'})],
      validation: (rule) => rule.required().length(5).error('Galeria musi mieć dokładnie 5 zdjęć.'),
    }),

    {
      ...image(
        'hostPhoto',
        'Zdjęcie gospodyni',
        'Kwadratowe. Na stronie wyświetla się w kółku w zielonym pasie rezerwacji.',
      ),
      group: 'host',
    },
  ],
  preview: {prepare: () => ({title: 'Strona główna'})},
})
