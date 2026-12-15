import { useCallback } from 'react'
import { useApi } from './api'
import { preparePhotoForUpload, type LocalPhoto } from './photo'

/**
 * Sends a photo to the user's Drive, as the website does, and returns the
 * file's id. Only called on save, so backing out of a form leaves nothing in
 * Drive.
 */
export function useUploadPhoto() {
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
