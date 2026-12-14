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
