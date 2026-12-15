import type { PackingList, TripRecap, TripStatus } from './packing-list'
import type { PackingLimits } from './schemas'

/**
 * The shapes the API sends back, shared by the web and mobile apps so a change
 * to a response is a type error in both rather than a quiet gap in one.
 */

export type ImageSource = 'manual' | 'google_photos'
export type ItemStatus = 'DRAFT' | 'ACTIVE'

/** Prisma hands back Date objects; API responses serialise them to strings. */
export type Timestamp = string | Date

export interface ClothingItem {
  id: string
  wardrobeId: string
  name: string
  category: string
  subcategory: string | null
  colour: string | null
  /** Any of Spring, Summer, Autumn, Winter. Empty means any season. */
  seasons: string[]
  occasion: string | null
  brand: string | null
  size: string | null
  /** Relative to the API, e.g. "/api/drive/image/abc". */
  imageUrl: string
  imageFileId: string
  imageSource: ImageSource
  status: ItemStatus
  notes: string | null
  isFavourite: boolean
  createdAt: Timestamp
  updatedAt: Timestamp
}

/** One item's place in an outfit's collage. See `collage.ts` for the coordinates. */
export interface OutfitItem {
  id: string
  outfitId: string
  clothingItemId: string
  positionX: number
  positionY: number
  scale: number
  rotation: number
  zIndex: number
}

export interface OutfitItemWithClothingItem extends OutfitItem {
  clothingItem: Pick<ClothingItem, 'id' | 'name' | 'category' | 'imageUrl'>
}

export interface Outfit {
  id: string
  wardrobeId: string
  name: string
  occasion: string | null
  season: string | null
  notes: string | null
  tags: string[]
  coverImageFileId: string | null
  coverImageUrl: string | null
  createdAt: Timestamp
  updatedAt: Timestamp
}

/** `GET /api/outfits` and `GET /api/outfits/:id`: an outfit with its items in paint order. */
export interface OutfitWithItems extends Outfit {
  items: OutfitItemWithClothingItem[]
}

/** `GET /api/wardrobes/default` — the signed-in user's wardrobe. */
export interface DefaultWardrobe {
  wardrobeId: string
  /** False until the user has connected Google Drive on the web app. */
  driveFolderConnected: boolean
}

/** `GET /api/wear-logs`: "Wore it" on a day, without a photo. */
export interface WearLog {
  id: string
  outfitId: string
  /** Midnight UTC on the day worn. */
  wornAt: Timestamp
  notes: string | null
}

/** `GET /api/looks`: a photo of an outfit being worn. Linked to an outfit, it counts as a wear. */
export interface Look {
  id: string
  wardrobeId: string
  outfitId: string | null
  imageUrl: string
  imageFileId: string
  imageSource: ImageSource
  notes: string | null
  wornAt: Timestamp
  createdAt: Timestamp
  updatedAt: Timestamp
}

/** `GET /api/looks` and `/api/looks/:id`: a look plus the outfit it was linked to, if any. */
export interface LookWithOutfit extends Look {
  outfit: OutfitWithItems | null
}

/** A packing plan: a set of outfits, plus items added on their own. */
export interface Trip {
  id: string
  wardrobeId: string
  name: string
  notes: string | null
  /** Midnight UTC on the day; both set or both null. */
  startDate: Timestamp | null
  endDate: Timestamp | null
  /** Per packing group; a group left out has no limit. */
  limits: PackingLimits
  status: TripStatus
  /** Days the trip spans, counting both ends; null without dates. */
  days: number | null
  outfitIds: string[]
  /** The packing list worked out from the outfits and per-item state. */
  packingList: PackingList
  createdAt: Timestamp
  updatedAt: Timestamp
}

/** A trip with its outfits in full, and what was worn once it has started. */
export interface TripDetail extends Trip {
  outfits: OutfitWithItems[]
  /** Outfits worn during the trip's dates. Empty while it is upcoming. */
  wornOutfitIds: string[]
  /** Only once the trip is over. */
  recap: TripRecap | null
}

/** One outfit idea from the suggester, e.g. `POST /api/trips/:id/suggestions`. */
export interface SuggestionResult {
  reason: string
  /** The suggested items in full, so the UI can show them without a second fetch. */
  items: ClothingItem[]
}

export type SwatchSource = 'picker' | 'image'

export interface ColourSwatch {
  id: string
  /** Lowercase six-digit hex, e.g. "#4f7942". */
  hex: string
  label: string | null
  source: SwatchSource
  order: number
}

/** A hand-built palette that outfits can be linked to. */
export interface ColourCombo {
  id: string
  wardrobeId: string
  /** Optional — see comboDisplayName for what an unnamed combo is called. */
  name: string | null
  notes: string | null
  /** In display order. */
  swatches: ColourSwatch[]
  outfitIds: string[]
  createdAt: Timestamp
  updatedAt: Timestamp
}

/** A combo with its linked outfits in full, for drawing their collages. */
export interface ColourComboWithOutfits extends ColourCombo {
  outfits: OutfitWithItems[]
}

/** `GET /api/dashboard`: the wardrobe at a glance. Days are `YYYY-MM-DD`. */
export interface DashboardStats {
  totals: {
    items: number
    outfits: number
    wearsThisMonth: number
    wearsLastMonth: number
  }
  recentlyWorn: Array<{ outfitId: string; outfitName: string; day: string }>
  mostWornOutfits: Array<{ outfitId: string; name: string; count: number; lastWorn: string }>
  mostWornItems: Array<{ itemId: string; name: string; imageUrl: string; count: number; lastWorn: string }>
  notWornLately: {
    /** How many active items qualify, of which `items` is the oldest few. */
    total: number
    items: Array<{ itemId: string; name: string; imageUrl: string; lastWorn: string | null }>
  }
}
