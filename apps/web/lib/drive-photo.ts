import { NextResponse } from 'next/server'
import sharp from 'sharp'
import { SMALL_PHOTO_EDGE } from '@wardrobe-whimsy/api-client'
import { requireUser } from './auth'
import { downloadImage } from './google-drive'
import { domainErrorResponse } from './api-errors'
import { prisma } from './prisma'

export type PhotoSize = 'full' | 'small'

/**
 * Whether this user owns a photo with this Drive file id, worked out from the
 * file id alone.
 *
 * The caller does not supply a wardrobeId: it would be an unverified claim, and
 * a query string would break next/image, which matches `localPatterns.search`
 * exactly and cannot wildcard a varying value.
 *
 * Ownership is part of each query, and the three run at once, so this costs
 * one database round trip rather than the five it used to.
 *
 * Every table holding a Drive file id must be searched here. A model that is
 * missed fails quietly as a 404 per image, which reads as a broken photo rather
 * than a missing lookup — the same trap `purgeOrphanedFiles` documents.
 */
export async function ownsPhoto(userId: string, fileId: string): Promise<boolean> {
  const mine = { wardrobe: { userId } }
  const found = await Promise.all([
    prisma.clothingItem.findFirst({ where: { imageFileId: fileId, ...mine }, select: { id: true } }),
    // Outfit covers reuse a clothing item's file id, but check anyway so a
    // cover whose item was deleted still renders.
    prisma.outfit.findFirst({ where: { coverImageFileId: fileId, ...mine }, select: { id: true } }),
    // A look's photo is its own file, shared with no other model — without
    // this every look renders as a broken image.
    prisma.look.findFirst({ where: { imageFileId: fileId, ...mine }, select: { id: true } }),
  ])
  return found.some((row) => row !== null)
}

/**
 * Serves one of the user's photos from their Drive, at full size or as the
 * small version that lists, grids and collages use.
 *
 * An unknown file id and someone else's file both get the same 404, so the
 * response says nothing about other people's photos.
 */
export async function servePhoto(fileId: string, size: PhotoSize): Promise<NextResponse> {
  let userId: string
  try {
    userId = (await requireUser()).id
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    if (!(await ownsPhoto(userId, fileId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const photo = await downloadImage(userId, fileId)
    const { buffer, mimeType } = size === 'small' ? await shrink(photo.buffer) : photo

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': mimeType,
        // The photo behind a file id never changes: a new photo gets a new id.
        'Cache-Control': 'private, max-age=31536000, immutable',
      },
    })
  } catch (err) {
    const res = domainErrorResponse(err)
    if (res) return res

    console.error('[drive/image]', err)
    return NextResponse.json({ error: 'Failed to load image' }, { status: 502 })
  }
}

/**
 * The small version of a photo. Made on request rather than stored, so it
 * works for every photo already saved and puts nothing extra in the user's
 * Drive. Browsers and the phone keep it once loaded, as they do the full one.
 *
 * WebP, because it keeps the transparency of background-removed photos.
 */
async function shrink(buffer: Buffer): Promise<{ buffer: Buffer; mimeType: string }> {
  const small = await sharp(buffer)
    .resize(SMALL_PHOTO_EDGE, SMALL_PHOTO_EDGE, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer()
  return { buffer: small, mimeType: 'image/webp' }
}
