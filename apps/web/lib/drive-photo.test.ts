import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import sharp from 'sharp'
import { SMALL_PHOTO_EDGE } from '@wardrobe-whimsy/api-client'

const db = vi.hoisted(() => ({
  clothingItem: { findFirst: vi.fn() },
  outfit: { findFirst: vi.fn() },
  look: { findFirst: vi.fn() },
}))
vi.mock('./prisma', () => ({ prisma: db }))

const requireUser = vi.hoisted(() => vi.fn())
vi.mock('./auth', () => ({ requireUser }))

const downloadImage = vi.hoisted(() => vi.fn())
vi.mock('./google-drive', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./google-drive')>()),
  downloadImage,
}))

import { imageMimeType } from './google-drive'
import { ownsPhoto, servePhoto } from './drive-photo'

/** A real 1600 x 1200 JPEG, like the ones uploads are saved as. */
async function storedPhoto(): Promise<Buffer> {
  return sharp({ create: { width: 1600, height: 1200, channels: 3, background: '#b25334' } })
    .jpeg()
    .toBuffer()
}

beforeEach(async () => {
  requireUser.mockResolvedValue({ id: 'user-1' })
  db.clothingItem.findFirst.mockResolvedValue(null)
  db.outfit.findFirst.mockResolvedValue(null)
  db.look.findFirst.mockResolvedValue(null)
  downloadImage.mockResolvedValue({ buffer: await storedPhoto(), mimeType: 'image/jpeg' })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('ownsPhoto', () => {
  it('only counts photos in wardrobes the user owns', async () => {
    db.look.findFirst.mockResolvedValue({ id: 'look-1' })

    await expect(ownsPhoto('user-1', 'file-1')).resolves.toBe(true)
    expect(db.clothingItem.findFirst).toHaveBeenCalledWith({
      where: { imageFileId: 'file-1', wardrobe: { userId: 'user-1' } },
      select: { id: true },
    })
    expect(db.outfit.findFirst).toHaveBeenCalledWith({
      where: { coverImageFileId: 'file-1', wardrobe: { userId: 'user-1' } },
      select: { id: true },
    })
  })

  it('is false when no table has it for this user', async () => {
    await expect(ownsPhoto('user-1', 'file-1')).resolves.toBe(false)
  })
})

describe('servePhoto', () => {
  it('turns away a request with no session', async () => {
    requireUser.mockRejectedValue(new Response('Unauthorized', { status: 401 }))

    expect((await servePhoto('file-1', 'full')).status).toBe(401)
    expect(downloadImage).not.toHaveBeenCalled()
  })

  it("gives someone else's photo the same 404 as a missing one", async () => {
    expect((await servePhoto('file-1', 'full')).status).toBe(404)
    expect(downloadImage).not.toHaveBeenCalled()
  })

  it('serves the stored photo unchanged at full size', async () => {
    db.clothingItem.findFirst.mockResolvedValue({ id: 'item-1' })

    const res = await servePhoto('file-1', 'full')

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/jpeg')
    expect(res.headers.get('cache-control')).toContain('immutable')
    const { width } = await sharp(Buffer.from(await res.arrayBuffer())).metadata()
    expect(width).toBe(1600)
  })

  it('shrinks the small version and keeps it as WebP', async () => {
    db.clothingItem.findFirst.mockResolvedValue({ id: 'item-1' })

    const res = await servePhoto('file-1', 'small')

    expect(res.headers.get('content-type')).toBe('image/webp')
    const { width, height, format } = await sharp(Buffer.from(await res.arrayBuffer())).metadata()
    expect(format).toBe('webp')
    expect(width).toBe(SMALL_PHOTO_EDGE)
    expect(height).toBe(480)
  })
})

describe('imageMimeType', () => {
  it('recognises the formats photos are saved in', async () => {
    const blank = { create: { width: 4, height: 4, channels: 4 as const, background: '#0000' } }
    expect(imageMimeType(await sharp(blank).jpeg().toBuffer())).toBe('image/jpeg')
    expect(imageMimeType(await sharp(blank).webp().toBuffer())).toBe('image/webp')
    expect(imageMimeType(await sharp(blank).png().toBuffer())).toBe('image/png')
    expect(imageMimeType(await sharp(blank).gif().toBuffer())).toBe('image/gif')
  })
})
