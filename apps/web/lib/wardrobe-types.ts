import type { ClothingItem, ImageSource, PackingLimits, Timestamp } from '@wardrobe-whimsy/api-client'
import type { PackingList, TripRecap, TripStatus } from './trips/packing-list'

// Shared with the mobile app, so they live in packages/api-client.
export type { ClothingItem, ImageSource, ItemStatus, Timestamp } from '@wardrobe-whimsy/api-client'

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

export interface OutfitWithItems extends Outfit {
  items: OutfitItemWithClothingItem[]
}

export interface WearLog {
  id: string
  outfitId: string
  wornAt: string
  notes: string | null
}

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

/** A look plus the outfit it was linked to, if any. */
export interface LookWithOutfit extends Look {
  outfit: OutfitWithItems | null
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
