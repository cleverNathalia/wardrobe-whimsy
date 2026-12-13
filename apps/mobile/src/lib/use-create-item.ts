import { useCallback } from 'react'
import type { ClothingItem, ClothingItemCreate } from '@wardrobe-whimsy/api-client'
import { useApi } from './api'
import { preparePhotoForUpload, type LocalPhoto } from './photo'

export type NewItemDetails = Omit<ClothingItemCreate, 'imageFileId' | 'imageSource'>

/**
 * Saves a new item the way the website does: the photo goes to the user's
 * Drive first, then the item is created pointing at it. The photo is only
 * uploaded on save, so backing out of the form leaves nothing in Drive.
 */
export function useCreateItem() {
  const api = useApi()

  return useCallback(
    async (wardrobeId: string, photo: LocalPhoto, details: NewItemDetails): Promise<ClothingItem> => {
      const uri = await preparePhotoForUpload(photo)

      // React Native's FormData takes a file as { uri, name, type } and
      // streams it from disk; the web app sees an ordinary file upload.
      const form = new FormData()
      form.append('wardrobeId', wardrobeId)
      form.append('file', { uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob)
      const { imageFileId } = await api<{ imageFileId: string }>('/api/drive/upload', { method: 'POST', body: form })

      return api<ClothingItem>('/api/clothing-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...details, wardrobeId, imageFileId, imageSource: 'manual' }),
      })
    },
    [api]
  )
}
