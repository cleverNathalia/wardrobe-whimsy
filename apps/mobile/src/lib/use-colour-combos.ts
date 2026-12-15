import { useCallback } from 'react'
import type {
  ColourCombo,
  ColourComboCreate,
  ColourComboWithOutfits,
  DefaultWardrobe,
} from '@wardrobe-whimsy/api-client'
import { useApi } from './api'
import { useRemote } from './use-remote'

const comboPath = (comboId: string, wardrobeId: string) => `/api/colour-combos/${comboId}?wardrobeId=${wardrobeId}`

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** Every colour combo in the wardrobe. Pass the wardrobe when it's already known. */
export function useColourCombos(knownWardrobeId?: string) {
  const api = useApi()

  const load = useCallback(async () => {
    const wardrobeId = knownWardrobeId ?? (await api<DefaultWardrobe>('/api/wardrobes/default')).wardrobeId
    const combos = await api<ColourCombo[]>(`/api/colour-combos?wardrobeId=${wardrobeId}`)
    return { wardrobeId, combos }
  }, [api, knownWardrobeId])

  return useRemote(load)
}

/** One combo, with its linked outfits in full and the wardrobe it's in. */
export function useColourCombo(comboId: string) {
  const api = useApi()

  const load = useCallback(async () => {
    const { wardrobeId } = await api<DefaultWardrobe>('/api/wardrobes/default')
    const combo = await api<ColourComboWithOutfits>(comboPath(comboId, wardrobeId))
    return { combo, wardrobeId }
  }, [api, comboId])

  return useRemote(load)
}

/** What the combo form collects. Name and notes are empty for none. */
export type ComboDetails = Required<Pick<ColourComboCreate, 'name' | 'notes' | 'swatches' | 'outfitIds'>>

/**
 * Creates a combo, or saves one when given its id. The swatches and outfits
 * sent replace the old lists, as on the website.
 */
export function useSaveColourCombo() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, comboId: string | null, details: ComboDetails) =>
      comboId
        ? api<ColourCombo>(comboPath(comboId, wardrobeId), json('PATCH', details))
        : api<ColourCombo>('/api/colour-combos', json('POST', { ...details, wardrobeId })),
    [api]
  )
}

/** Deletes a combo. Its outfits are kept. */
export function useDeleteColourCombo() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, comboId: string) => api<void>(comboPath(comboId, wardrobeId), { method: 'DELETE' }),
    [api]
  )
}

/** Sets which combos one outfit is in, from the outfit's side. */
export function useSetOutfitCombos() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, outfitId: string, comboIds: string[]) =>
      api<void>(`/api/outfits/${outfitId}/colour-combos?wardrobeId=${wardrobeId}`, json('PUT', { comboIds })),
    [api]
  )
}
