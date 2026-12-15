import type { Look, OutfitWithItems, Timestamp } from '@wardrobe-whimsy/api-client'

// Shared with the mobile app, so they live in packages/api-client.
export type {
  ClothingItem,
  ImageSource,
  ItemStatus,
  Outfit,
  OutfitItem,
  OutfitItemWithClothingItem,
  OutfitWithItems,
  SuggestionResult,
  Timestamp,
  Trip,
  TripDetail,
  WearLog,
  Look,
} from '@wardrobe-whimsy/api-client'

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

