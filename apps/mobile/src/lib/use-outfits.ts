import { useCallback } from 'react'
import {
  compactLayers,
  type CollagePlacement,
  type DefaultWardrobe,
  type OutfitCreate,
  type OutfitUpdate,
  type OutfitWithItems,
} from '@wardrobe-whimsy/api-client'
import { useApi } from './api'
import { useRemote } from './use-remote'

const outfitPath = (outfitId: string, wardrobeId: string) => `/api/outfits/${outfitId}?wardrobeId=${wardrobeId}`

/** The signed-in user's outfits, newest first. */
export function useOutfits() {
  const api = useApi()

  const load = useCallback(async () => {
    const wardrobe = await api<DefaultWardrobe>('/api/wardrobes/default')
    const outfits = await api<OutfitWithItems[]>(`/api/outfits?wardrobeId=${wardrobe.wardrobeId}`)
    return { ...wardrobe, outfits }
  }, [api])

  return useRemote(load)
}

/** One outfit, with the wardrobe it's in — which editing and deleting it need. */
export function useOutfit(outfitId: string) {
  const api = useApi()

  const load = useCallback(async () => {
    const { wardrobeId } = await api<DefaultWardrobe>('/api/wardrobes/default')
    const outfit = await api<OutfitWithItems>(outfitPath(outfitId, wardrobeId))
    return { outfit, wardrobeId }
  }, [api, outfitId])

  return useRemote(load)
}

/** The details the outfit form collects. Tags aren't edited on the phone. */
export type OutfitDetails = Required<Pick<OutfitCreate, 'name' | 'occasion' | 'season' | 'notes' | 'itemIds'>>

/** Creates an outfit. With a `tripId`, it's added to that trip as well. */
export function useCreateOutfit() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, details: Partial<OutfitDetails> & Pick<OutfitDetails, 'name' | 'itemIds'>, tripId?: string) =>
      api<OutfitWithItems>('/api/outfits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...details, wardrobeId, tags: [], ...(tripId && { tripId }) }),
      }),
    [api]
  )
}

/**
 * Saves an outfit's details and items. Items that stay keep their place in
 * the collage; new ones are dealt into a free spot by the server.
 */
export function useUpdateOutfit() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, outfitId: string, details: OutfitDetails) =>
      api<OutfitWithItems>(outfitPath(outfitId, wardrobeId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(details satisfies OutfitUpdate),
      }),
    [api]
  )
}

/** Deletes an outfit. Its items stay in the wardrobe. */
export function useDeleteOutfit() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, outfitId: string) => api<void>(outfitPath(outfitId, wardrobeId), { method: 'DELETE' }),
    [api]
  )
}

/**
 * Saves a collage arrangement, through the same endpoint as the website's
 * editor. Layers are renumbered 0…n−1 first, so what's stored matches what's
 * drawn however much the stack was shuffled.
 */
export function useSaveCollage() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, outfitId: string, placements: CollagePlacement[]) =>
      api<OutfitWithItems>(`/api/outfits/${outfitId}/layout?wardrobeId=${wardrobeId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: compactLayers(placements) }),
      }),
    [api]
  )
}
