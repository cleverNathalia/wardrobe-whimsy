import { useCallback } from 'react'
import type { ClothingItem, ClothingItemCreate, ClothingItemUpdate } from '@wardrobe-whimsy/api-client'
import { useApi } from './api'
import { preparePhotoForUpload, type LocalPhoto } from './photo'

export type NewItemDetails = Omit<ClothingItemCreate, 'imageFileId' | 'imageSource'>
export type ItemDetailsUpdate = Omit<ClothingItemUpdate, 'imageFileId' | 'imageSource'>

const itemPath = (itemId: string, wardrobeId: string) => `/api/clothing-items/${itemId}?wardrobeId=${wardrobeId}`

/**
 * Sends a photo to the user's Drive, as the website does, and returns the
 * file's id. Only called on save, so backing out of a form leaves nothing in
 * Drive.
 */
function useUploadPhoto() {
  const api = useApi()

  return useCallback(
    async (wardrobeId: string, photo: LocalPhoto): Promise<string> => {
      const file = await preparePhotoForUpload(photo)
      const form = new FormData()
      form.append('wardrobeId', wardrobeId)
      form.append('file', file)
      const { imageFileId } = await api<{ imageFileId: string }>('/api/drive/upload', { method: 'POST', body: form })
      return imageFileId
    },
    [api]
  )
}

/** Saves a new item: the photo goes to Drive first, then the item points at it. */
export function useCreateItem() {
  const api = useApi()
  const uploadPhoto = useUploadPhoto()

  return useCallback(
    async (wardrobeId: string, photo: LocalPhoto, details: NewItemDetails): Promise<ClothingItem> => {
      const imageFileId = await uploadPhoto(wardrobeId, photo)
      return api<ClothingItem>('/api/clothing-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...details, wardrobeId, imageFileId, imageSource: 'manual' }),
      })
    },
    [api, uploadPhoto]
  )
}

/**
 * Saves changes to an item, with a new photo only if one was chosen. As on
 * the website, saving also makes a draft item (from a Google Photos import)
 * active, since its details have now been checked.
 */
export function useUpdateItem() {
  const api = useApi()
  const uploadPhoto = useUploadPhoto()

  return useCallback(
    async (
      wardrobeId: string,
      itemId: string,
      newPhoto: LocalPhoto | null,
      details: ItemDetailsUpdate
    ): Promise<ClothingItem> => {
      const update: ClothingItemUpdate = { ...details, status: 'ACTIVE' }
      if (newPhoto) {
        update.imageFileId = await uploadPhoto(wardrobeId, newPhoto)
        update.imageSource = 'manual'
      }
      return api<ClothingItem>(itemPath(itemId, wardrobeId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update),
      })
    },
    [api, uploadPhoto]
  )
}

/** Deletes an item. The server moves its photo to the Drive bin and takes it out of any outfits. */
export function useDeleteItem() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, itemId: string) => api<void>(itemPath(itemId, wardrobeId), { method: 'DELETE' }),
    [api]
  )
}
