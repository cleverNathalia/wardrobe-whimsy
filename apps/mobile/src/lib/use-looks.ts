import { useCallback } from 'react'
import type { DefaultWardrobe, LookCreate, LookUpdate, LookWithOutfit } from '@wardrobe-whimsy/api-client'
import { useApi } from './api'
import type { LocalPhoto } from './photo'
import { useRemote } from './use-remote'
import { useUploadPhoto } from './use-upload-photo'

const lookPath = (lookId: string, wardrobeId: string) => `/api/looks/${lookId}?wardrobeId=${wardrobeId}`

const json = (method: string, body: unknown) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** The signed-in user's looks, most recently worn first. */
export function useLooks() {
  const api = useApi()

  const load = useCallback(async () => {
    const wardrobe = await api<DefaultWardrobe>('/api/wardrobes/default')
    const looks = await api<LookWithOutfit[]>(`/api/looks?wardrobeId=${wardrobe.wardrobeId}`)
    return { ...wardrobe, looks }
  }, [api])

  return useRemote(load)
}

/** One look, with the wardrobe it's in — which editing and deleting it need. */
export function useLook(lookId: string) {
  const api = useApi()

  const load = useCallback(async () => {
    const { wardrobeId } = await api<DefaultWardrobe>('/api/wardrobes/default')
    const look = await api<LookWithOutfit>(lookPath(lookId, wardrobeId))
    return { look, wardrobeId }
  }, [api, lookId])

  return useRemote(load)
}

/** What the look form collects. */
export interface LookDetails {
  /** The day worn, `YYYY-MM-DD`: the user's own date, stored as that day. */
  wornAt: string
  outfitId: string | null
  /** Empty for none. */
  notes: string
}

/** Saves a new look: the photo goes to Drive first, then the look points at it. */
export function useCreateLook() {
  const api = useApi()
  const uploadPhoto = useUploadPhoto()

  return useCallback(
    async (wardrobeId: string, photo: LocalPhoto, details: LookDetails) => {
      const imageFileId = await uploadPhoto(wardrobeId, photo)
      // The day goes as `YYYY-MM-DD`, which the server stores as midnight UTC on that day.
      const look: Omit<LookCreate, 'wornAt'> & { wornAt: string } = {
        ...details,
        notes: details.notes || undefined,
        imageFileId,
        imageSource: 'manual',
      }
      return api<LookWithOutfit>('/api/looks', json('POST', { ...look, wardrobeId }))
    },
    [api, uploadPhoto]
  )
}

/**
 * Saves changes to a look, with a new photo only if one was chosen. The old
 * photo is left for the server's tidy-up rather than deleted here, so a
 * failed save can't lose the only copy — as on the website.
 */
export function useUpdateLook() {
  const api = useApi()
  const uploadPhoto = useUploadPhoto()

  return useCallback(
    async (wardrobeId: string, lookId: string, newPhoto: LocalPhoto | null, details: LookDetails) => {
      // Notes go as an empty string when cleared, which is how the website clears them.
      const update: Omit<LookUpdate, 'wornAt'> & { wornAt: string } = { ...details }
      if (newPhoto) {
        update.imageFileId = await uploadPhoto(wardrobeId, newPhoto)
        update.imageSource = 'manual'
      }
      return api<LookWithOutfit>(lookPath(lookId, wardrobeId), json('PATCH', update))
    },
    [api, uploadPhoto]
  )
}

/** Deletes a look. The server moves its photo to the Drive bin. */
export function useDeleteLook() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, lookId: string) => api<void>(lookPath(lookId, wardrobeId), { method: 'DELETE' }),
    [api]
  )
}
