import type { Prisma, ClothingItem as PrismaClothingItem } from '@prisma/client'
import { prisma } from './prisma'
import { initialPlacement } from './collage'
import { nextSequentialName } from '@wardrobe-whimsy/api-client'
import type {
  ClothingItem,
  ImageSource,
  ItemStatus,
  LookWithOutfit,
  OutfitWithItems,
} from './wardrobe-types'

type PrismaOutfitWithItems = Prisma.OutfitGetPayload<{
  include: { items: { include: { clothingItem: true } } }
}>

type PrismaLookWithOutfit = Prisma.LookGetPayload<{
  include: { outfit: { include: { items: { include: { clothingItem: true } } } } }
}>

/**
 * Drive files are fetched through our own proxy, which resolves the owning
 * wardrobe from the file id itself.
 *
 * Deliberately no query string: next/image matches `images.localPatterns`
 * `search` exactly, with no wildcard, so a varying `?wardrobeId=` would be
 * rejected by the optimiser.
 */
export function imageUrlFor(imageFileId: string): string {
  return `/api/drive/image/${imageFileId}`
}

/**
 * Adds the proxied image URL and narrows the columns Prisma types as plain
 * `String` onto their domain unions.
 */
function toClothingItem(row: PrismaClothingItem): ClothingItem {
  return {
    ...row,
    imageSource: row.imageSource as ImageSource,
    status: row.status as ItemStatus,
    imageUrl: imageUrlFor(row.imageFileId),
  }
}

/**
 * Nested clothing items need their proxied image URL too — without this the
 * outfit cards render with no pictures.
 */
export function toOutfitWithItems(row: PrismaOutfitWithItems): OutfitWithItems {
  return {
    ...row,
    coverImageUrl: row.coverImageFileId ? imageUrlFor(row.coverImageFileId) : null,
    items: row.items.map((outfitItem) => ({
      ...outfitItem,
      clothingItem: toClothingItem(outfitItem.clothingItem),
    })),
  }
}

export class ItemsNotFoundError extends Error {
  constructor() {
    super('One or more items not found')
    this.name = 'ItemsNotFoundError'
  }
}

export class WardrobeNotFoundError extends Error {
  constructor() {
    super('Wardrobe not found')
    this.name = 'WardrobeNotFoundError'
  }
}

export class OutfitNotFoundError extends Error {
  constructor() {
    super('Outfit not found')
    this.name = 'OutfitNotFoundError'
  }
}

/** Here rather than in `lib/trips.ts` because `createOutfit` can add an outfit to a trip. */
export class TripNotFoundError extends Error {
  constructor() {
    super('Trip not found')
    this.name = 'TripNotFoundError'
  }
}

// ---- Wardrobe Management ----

export async function getOrCreateDefaultWardrobe(userId: string) {
  let wardrobe = await prisma.wardrobe.findFirst({
    where: { userId, isDefault: true },
  })

  if (!wardrobe) {
    wardrobe = await prisma.wardrobe.create({
      data: {
        userId,
        name: 'My Wardrobe',
        googleFolderId: null, // Set when the app creates the folder in the user's Drive
        isDefault: true,
      },
    })
  }

  return wardrobe
}

export async function getUserWardrobes(userId: string) {
  return prisma.wardrobe.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  })
}

export async function getWardrobe(wardrobeId: string, userId: string) {
  const wardrobe = await prisma.wardrobe.findUnique({
    where: { id: wardrobeId },
  })

  if (!wardrobe || wardrobe.userId !== userId) {
    throw new WardrobeNotFoundError()
  }

  return wardrobe
}

export async function createWardrobe(userId: string, name: string, googleFolderId: string) {
  return prisma.wardrobe.create({
    data: {
      userId,
      name,
      googleFolderId,
      isDefault: false,
    },
  })
}

export async function updateWardrobeGoogleFolderId(
  wardrobeId: string,
  userId: string,
  googleFolderId: string
) {
  // Throws if the wardrobe isn't this user's.
  await getWardrobe(wardrobeId, userId)

  return prisma.wardrobe.update({
    where: { id: wardrobeId },
    data: { googleFolderId },
  })
}

// ---- Clothing Items ----

export async function listClothingItems(wardrobeId: string, userId: string) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const items = await prisma.clothingItem.findMany({
    where: { wardrobeId },
    orderBy: { createdAt: 'desc' },
  })

  return items.map((item) => toClothingItem(item))
}

export async function getClothingItem(wardrobeId: string, userId: string, itemId: string) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const item = await prisma.clothingItem.findUnique({
    where: { id: itemId },
  })

  if (!item || item.wardrobeId !== wardrobeId) {
    return null
  }

  return toClothingItem(item)
}

export async function createClothingItem(
  wardrobeId: string,
  userId: string,
  data: {
    name: string
    category: string
    subcategory?: string | null
    colour?: string | null
    seasons?: string[]
    occasion?: string | null
    brand?: string | null
    size?: string | null
    imageFileId: string
    imageSource: 'manual' | 'google_photos'
    notes?: string | null
    isFavourite?: boolean
  }
) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  return prisma.clothingItem.create({
    data: {
      wardrobeId,
      ...data,
      isFavourite: data.isFavourite ?? false,
    },
  })
}

export async function updateClothingItem(
  wardrobeId: string,
  userId: string,
  itemId: string,
  data: Partial<Omit<Parameters<typeof createClothingItem>[2], 'imageFileId'> & { imageFileId?: string }>
) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const item = await prisma.clothingItem.findUnique({
    where: { id: itemId },
  })

  if (!item || item.wardrobeId !== wardrobeId) {
    return null
  }

  return prisma.clothingItem.update({
    where: { id: itemId },
    data,
  })
}

export async function deleteClothingItem(
  wardrobeId: string,
  userId: string,
  itemId: string
): Promise<{ fileToDelete: string | null; deleted: boolean }> {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const item = await prisma.clothingItem.findUnique({
    where: { id: itemId },
  })

  if (!item || item.wardrobeId !== wardrobeId) {
    return { fileToDelete: null, deleted: false }
  }

  // Delete outfit items that reference this clothing item
  await prisma.outfitItem.deleteMany({
    where: { clothingItemId: itemId },
  })

  // Delete the clothing item
  await prisma.clothingItem.delete({
    where: { id: itemId },
  })

  return { fileToDelete: item.imageFileId, deleted: true }
}

/**
 * The name to pre-fill on the "add an item" form.
 *
 * Only names matching `item-NNN` are considered, so anything the user has
 * named themselves is left out of the numbering. Scoped to the wardrobe, so
 * each wardrobe counts from one.
 */
export async function suggestItemName(wardrobeId: string, userId: string): Promise<string> {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const rows = await prisma.clothingItem.findMany({
    where: { wardrobeId, name: { startsWith: 'item-', mode: 'insensitive' } },
    select: { name: true },
  })

  return nextSequentialName('item', rows.map((row) => row.name))
}

/** As `suggestItemName`, for outfits. */
export async function suggestOutfitName(wardrobeId: string, userId: string): Promise<string> {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const rows = await prisma.outfit.findMany({
    where: { wardrobeId, name: { startsWith: 'outfit-', mode: 'insensitive' } },
    select: { name: true },
  })

  return nextSequentialName('outfit', rows.map((row) => row.name))
}

// ---- Outfits ----

export async function listOutfits(wardrobeId: string, userId: string) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const outfits = await prisma.outfit.findMany({
    where: { wardrobeId },
    include: {
      items: {
        include: {
          clothingItem: true,
        },
        orderBy: { zIndex: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  return outfits.map((outfit) => toOutfitWithItems(outfit))
}

export async function getOutfit(wardrobeId: string, userId: string, outfitId: string) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const outfit = await prisma.outfit.findUnique({
    where: { id: outfitId },
    include: {
      items: {
        include: {
          clothingItem: true,
        },
        orderBy: { zIndex: 'asc' },
      },
    },
  })

  if (!outfit || outfit.wardrobeId !== wardrobeId) {
    return null
  }

  return toOutfitWithItems(outfit)
}

/**
 * Brings an outfit's items in line with `itemIds` while leaving the rows that
 * survive untouched.
 *
 * This used to delete every row and recreate the set, which reset each item's
 * position, scale, rotation and layer. Because the edit form sends `itemIds` on
 * every save, that meant renaming an outfit silently flattened its collage.
 *
 * Duplicate ids collapse to one row: an item is either in the outfit or it is not.
 */
async function reconcileOutfitItems(outfitId: string, itemIds: string[]) {
  const wanted = new Set(itemIds)

  const existing = await prisma.outfitItem.findMany({
    where: { outfitId },
    orderBy: { zIndex: 'asc' },
  })

  const existingItemIds = new Set(existing.map((row) => row.clothingItemId))
  const removed = existing.filter((row) => !wanted.has(row.clothingItemId))
  const added = [...wanted].filter((id) => !existingItemIds.has(id))

  if (removed.length > 0) {
    await prisma.outfitItem.deleteMany({
      where: { id: { in: removed.map((row) => row.id) } },
    })
  }

  if (added.length > 0) {
    // New items are dealt above whatever is already arranged, so they land on
    // top rather than hidden under the existing collage.
    const firstNewIndex = existing.length - removed.length

    await prisma.outfitItem.createMany({
      data: added.map((clothingItemId, offset) => ({
        outfitId,
        clothingItemId,
        ...initialPlacement(firstNewIndex + offset),
      })),
    })
  }
}

export async function createOutfit(
  wardrobeId: string,
  userId: string,
  data: {
    name: string
    occasion?: string | null
    season?: string | null
    notes?: string | null
    tags?: string[]
    itemIds: string[]
    /** Made from a trip's page: add it to that trip too. */
    tripId?: string
  }
) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  // Verify all items belong to this wardrobe
  const items = await prisma.clothingItem.findMany({
    where: { id: { in: data.itemIds }, wardrobeId },
  })

  if (items.length !== data.itemIds.length) {
    throw new ItemsNotFoundError()
  }

  if (data.tripId && !(await prisma.trip.count({ where: { id: data.tripId, wardrobeId } }))) {
    throw new TripNotFoundError()
  }

  // No cover yet: the browser renders the collage and saves it as the
  // outfit's picture once the outfit exists (see setOutfitPicture).
  return prisma.outfit.create({
    data: {
      wardrobeId,
      name: data.name,
      occasion: data.occasion,
      season: data.season,
      notes: data.notes,
      tags: data.tags ?? [],
      items: {
        create: data.itemIds.map((clothingItemId, index) => ({
          clothingItemId,
          ...initialPlacement(index),
        })),
      },
      ...(data.tripId && { trips: { create: { tripId: data.tripId } } }),
    },
    include: {
      items: {
        include: {
          clothingItem: true,
        },
      },
    },
  })
}

export async function updateOutfit(
  wardrobeId: string,
  userId: string,
  outfitId: string,
  data: Partial<{
    name: string
    occasion: string | null
    season: string | null
    notes: string | null
    tags: string[]
    itemIds: string[]
  }>
) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const outfit = await prisma.outfit.findUnique({
    where: { id: outfitId },
  })

  if (!outfit || outfit.wardrobeId !== wardrobeId) {
    return null
  }

  if (data.itemIds) {
    // Verify all items belong to this wardrobe
    const items = await prisma.clothingItem.findMany({
      where: { id: { in: data.itemIds }, wardrobeId },
    })

    if (items.length !== data.itemIds.length) {
      throw new ItemsNotFoundError()
    }

    await reconcileOutfitItems(outfitId, data.itemIds)
  }

  return prisma.outfit.update({
    where: { id: outfitId },
    data: {
      name: data.name,
      occasion: data.occasion,
      season: data.season,
      notes: data.notes,
      tags: data.tags,
    },
    include: {
      items: {
        include: {
          clothingItem: true,
        },
      },
    },
  })
}

export interface OutfitLayoutEntry {
  clothingItemId: string
  positionX: number
  positionY: number
  scale: number
  rotation: number
  zIndex: number
}

/**
 * Saves a collage arrangement.
 *
 * Deliberately separate from `updateOutfit`: this path only ever writes the
 * five layout columns, so a collage save can never add or drop an item, and an
 * item save can never move one. The collage editor can only rearrange what the
 * outfit already contains.
 *
 * An entry naming an item the outfit does not contain is rejected rather than
 * skipped, so a stale editor tab fails loudly instead of saving half a layout.
 */
export async function updateOutfitLayout(
  wardrobeId: string,
  userId: string,
  outfitId: string,
  entries: OutfitLayoutEntry[]
) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const outfit = await prisma.outfit.findUnique({
    where: { id: outfitId },
  })

  if (!outfit || outfit.wardrobeId !== wardrobeId) {
    return null
  }

  const rows = await prisma.outfitItem.findMany({ where: { outfitId } })
  const rowIdByItemId = new Map(rows.map((row) => [row.clothingItemId, row.id]))

  const updates = entries.map((entry) => {
    const rowId = rowIdByItemId.get(entry.clothingItemId)
    if (!rowId) throw new ItemsNotFoundError()

    return prisma.outfitItem.update({
      where: { id: rowId },
      data: {
        positionX: entry.positionX,
        positionY: entry.positionY,
        scale: entry.scale,
        rotation: entry.rotation,
        zIndex: entry.zIndex,
      },
    })
  })

  // One transaction so a partly-applied arrangement can never be persisted.
  await prisma.$transaction(updates)

  return getOutfit(wardrobeId, userId, outfitId)
}

export async function deleteOutfit(
  wardrobeId: string,
  userId: string,
  outfitId: string
): Promise<{ fileToDelete: string | null; deleted: boolean }> {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const outfit = await prisma.outfit.findUnique({
    where: { id: outfitId },
  })

  if (!outfit || outfit.wardrobeId !== wardrobeId) {
    return { fileToDelete: null, deleted: false }
  }

  await prisma.outfit.delete({
    where: { id: outfitId },
  })

  return { fileToDelete: await outfitPictureToDelete(wardrobeId, outfit.coverImageFileId), deleted: true }
}

/**
 * Records a freshly saved collage picture as the outfit's cover, and returns
 * the previous one if it is now safe to delete from Drive.
 */
export async function setOutfitPicture(
  wardrobeId: string,
  userId: string,
  outfitId: string,
  fileId: string
): Promise<{ fileToDelete: string | null; updated: boolean }> {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const outfit = await prisma.outfit.findUnique({
    where: { id: outfitId },
  })

  if (!outfit || outfit.wardrobeId !== wardrobeId) {
    return { fileToDelete: null, updated: false }
  }

  await prisma.outfit.update({
    where: { id: outfitId },
    data: { coverImageFileId: fileId },
  })

  return { fileToDelete: await outfitPictureToDelete(wardrobeId, outfit.coverImageFileId), updated: true }
}

/**
 * The old cover, unless something else still shows it. Outfits made before
 * collage pictures existed used their first item's photo as the cover, so
 * deleting the cover blindly would delete that item's photo from Drive.
 */
async function outfitPictureToDelete(wardrobeId: string, fileId: string | null): Promise<string | null> {
  if (!fileId) return null

  const [itemUses, lookUses, outfitUses] = await Promise.all([
    prisma.clothingItem.count({ where: { wardrobeId, imageFileId: fileId } }),
    prisma.look.count({ where: { wardrobeId, imageFileId: fileId } }),
    prisma.outfit.count({ where: { wardrobeId, coverImageFileId: fileId } }),
  ])

  return itemUses + lookUses + outfitUses === 0 ? fileId : null
}

// ---- Looks ----

/**
 * The linked outfit is included whole so a look can be shown next to the
 * collage it recreates, which needs the outfit's item images too.
 */
function toLookWithOutfit(row: PrismaLookWithOutfit): LookWithOutfit {
  return {
    ...row,
    imageSource: row.imageSource as ImageSource,
    imageUrl: imageUrlFor(row.imageFileId),
    outfit: row.outfit ? toOutfitWithItems(row.outfit) : null,
  }
}

const lookInclude = {
  outfit: { include: { items: { include: { clothingItem: true }, orderBy: { zIndex: 'asc' } } } },
} satisfies Prisma.LookInclude

/**
 * A look may point at an outfit, so the outfit has to be proven to belong to
 * the same wardrobe — otherwise a crafted id could link one user's look to
 * another user's outfit and leak its contents through the detail page.
 */
export async function assertOutfitInWardrobe(wardrobeId: string, outfitId: string) {
  const outfit = await prisma.outfit.findUnique({ where: { id: outfitId } })

  if (!outfit || outfit.wardrobeId !== wardrobeId) {
    throw new OutfitNotFoundError()
  }
}

export async function listLooks(wardrobeId: string, userId: string) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const looks = await prisma.look.findMany({
    where: { wardrobeId },
    include: lookInclude,
    // Newest worn first — a look is a diary entry, so the date it records
    // matters more than the date it was typed in.
    orderBy: [{ wornAt: 'desc' }, { createdAt: 'desc' }],
  })

  return looks.map((look) => toLookWithOutfit(look))
}

export async function getLook(wardrobeId: string, userId: string, lookId: string) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const look = await prisma.look.findUnique({
    where: { id: lookId },
    include: lookInclude,
  })

  if (!look || look.wardrobeId !== wardrobeId) {
    return null
  }

  return toLookWithOutfit(look)
}

export async function createLook(
  wardrobeId: string,
  userId: string,
  data: {
    imageFileId: string
    imageSource: 'manual' | 'google_photos'
    outfitId?: string | null
    notes?: string | null
    wornAt?: Date
  }
) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  if (data.outfitId) {
    await assertOutfitInWardrobe(wardrobeId, data.outfitId)
  }

  const created = await prisma.look.create({
    data: {
      wardrobeId,
      imageFileId: data.imageFileId,
      imageSource: data.imageSource,
      outfitId: data.outfitId ?? null,
      notes: data.notes,
      wornAt: data.wornAt ?? new Date(),
    },
    include: lookInclude,
  })

  return toLookWithOutfit(created)
}

export async function updateLook(
  wardrobeId: string,
  userId: string,
  lookId: string,
  data: Partial<{
    imageFileId: string
    imageSource: 'manual' | 'google_photos'
    outfitId: string | null
    notes: string | null
    wornAt: Date
  }>
) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const look = await prisma.look.findUnique({
    where: { id: lookId },
  })

  if (!look || look.wardrobeId !== wardrobeId) {
    return null
  }

  if (data.outfitId) {
    await assertOutfitInWardrobe(wardrobeId, data.outfitId)
  }

  const updated = await prisma.look.update({
    where: { id: lookId },
    // `outfitId: null` unlinks, `undefined` leaves the link alone — which is
    // why the schema uses `.nullish()` rather than `.optional()`.
    data,
    include: lookInclude,
  })

  return toLookWithOutfit(updated)
}

export async function deleteLook(
  wardrobeId: string,
  userId: string,
  lookId: string
): Promise<{ fileToDelete: string | null; deleted: boolean }> {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const look = await prisma.look.findUnique({
    where: { id: lookId },
  })

  if (!look || look.wardrobeId !== wardrobeId) {
    return { fileToDelete: null, deleted: false }
  }

  await prisma.look.delete({
    where: { id: lookId },
  })

  return { fileToDelete: look.imageFileId, deleted: true }
}

// ---- Wear Logs ----

/**
 * Midnight UTC on the given calendar date. Dates from `<input type="date">`
 * parse to exactly this, which is how both wear logs and looks store the day
 * they record, so the two can be compared by date.
 */
export function startOfUtcDay(date: Date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

export async function listWearLogs(wardrobeId: string, userId: string, outfitId?: string) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  return prisma.wearLog.findMany({
    where: {
      wardrobeId,
      ...(outfitId && { outfitId }),
    },
    orderBy: { wornAt: 'desc' },
  })
}

export async function createWearLog(
  wardrobeId: string,
  userId: string,
  data: { outfitId: string; wornAt?: Date; notes?: string | null }
) {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)
  await assertOutfitInWardrobe(wardrobeId, data.outfitId)

  return prisma.wearLog.create({
    data: {
      wardrobeId,
      outfitId: data.outfitId,
      wornAt: data.wornAt ?? startOfUtcDay(),
      notes: data.notes?.trim() || null,
    },
  })
}

export async function deleteWearLog(wardrobeId: string, userId: string, wearLogId: string): Promise<boolean> {
  // Verify ownership
  await getWardrobe(wardrobeId, userId)

  const { count } = await prisma.wearLog.deleteMany({
    where: { id: wearLogId, wardrobeId },
  })

  return count > 0
}
