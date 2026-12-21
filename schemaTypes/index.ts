import {areaHighlight} from './areaHighlight'
import {gallery, galleryImageItem} from './galleryImage'
import {hero} from './hero'
import {homeSection} from './homeSection'
import {mediaImage} from './mediaImage'
import {miniGallery} from './miniGallery'
import {homePage} from './homePage'
import {dateBlock, pricePeriod, pricingConfig} from './pricingConfig'

import {locationImageSet, locationPage} from './locationPage'
import {pricingPromotion} from './pricingPromotion'
import {pricingRange} from './pricingRange'
import {villaExteriorImage, villaPage, villaRoomImages} from './villaPage'

export const schemaTypes = [
  galleryImageItem,
  mediaImage,
  hero,
  homeSection,
  miniGallery,
  gallery,
  areaHighlight,
  pricingPromotion,

  pricingRange,
  pricePeriod,
  dateBlock,
  pricingConfig,
  homePage,
  villaRoomImages,
  villaExteriorImage,
  villaPage,
  locationImageSet,
  locationPage,
]
