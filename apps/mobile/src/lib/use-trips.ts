import { useCallback } from 'react'
import type {
  DefaultWardrobe,
  OutfitWithItems,
  PackingLimits,
  SuggestionResult,
  Trip,
  TripDetail,
  TripItemUpdate,
} from '@wardrobe-whimsy/api-client'
import { useApi } from './api'
import { useRemote } from './use-remote'

const tripPath = (tripId: string, wardrobeId: string, rest = '') =>
  `/api/trips/${tripId}${rest}?wardrobeId=${wardrobeId}`

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** Every trip in the wardrobe, with its packing list worked out by the server. */
export function useTrips(knownWardrobeId?: string) {
  const api = useApi()

  const load = useCallback(async () => {
    const wardrobeId = knownWardrobeId ?? (await api<DefaultWardrobe>('/api/wardrobes/default')).wardrobeId
    const trips = await api<Trip[]>(`/api/trips?wardrobeId=${wardrobeId}`)
    return { wardrobeId, trips }
  }, [api, knownWardrobeId])

  return useRemote(load)
}

/** One trip with its outfits in full, what was worn, and the recap once it's over. */
export function useTrip(tripId: string) {
  const api = useApi()

  const load = useCallback(async () => {
    const { wardrobeId } = await api<DefaultWardrobe>('/api/wardrobes/default')
    const trip = await api<TripDetail>(tripPath(tripId, wardrobeId))
    return { trip, wardrobeId }
  }, [api, tripId])

  return useRemote(load)
}

/** What the trip form sends. Dates are `YYYY-MM-DD` calendar days, both or neither. */
export interface TripDetails {
  name: string
  notes: string
  startDate: string | null
  endDate: string | null
  limits: PackingLimits
  outfitIds: string[]
}

export function useSaveTrip() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, tripId: string | null, details: TripDetails) =>
      tripId
        ? api<Trip>(tripPath(tripId, wardrobeId), json('PATCH', details))
        : api<Trip>('/api/trips', json('POST', { ...details, wardrobeId })),
    [api]
  )
}

/** Deletes a trip. Its outfits and items are kept. */
export function useDeleteTrip() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, tripId: string) => api<void>(tripPath(tripId, wardrobeId), { method: 'DELETE' }),
    [api]
  )
}

/** Ticks an item as packed, or adds it to (or takes it off) the list on its own. */
export function useSetTripItem() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, tripId: string, itemId: string, change: TripItemUpdate) =>
      api<void>(tripPath(tripId, wardrobeId, `/items/${itemId}`), json('PUT', change)),
    [api]
  )
}

/** "Mix and match": new outfits from items already on the packing list. */
export function useTripSuggestions() {
  const api = useApi()

  return useCallback(
    async (wardrobeId: string, tripId: string) =>
      (await api<{ suggestions: SuggestionResult[] }>(tripPath(tripId, wardrobeId, '/suggestions'), { method: 'POST' }))
        .suggestions,
    [api]
  )
}

/** Replaces which trips an outfit is in, from the outfit's side. */
export function useSetOutfitTrips() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, outfitId: string, tripIds: string[]) =>
      api<void>(`/api/outfits/${outfitId}/trips?wardrobeId=${wardrobeId}`, json('PUT', { tripIds })),
    [api]
  )
}

/** Every outfit, for picking a trip's outfits and for naming a new one. */
export function useAllOutfits(wardrobeId: string | undefined) {
  const api = useApi()

  const load = useCallback(
    async () => (wardrobeId ? api<OutfitWithItems[]>(`/api/outfits?wardrobeId=${wardrobeId}`) : []),
    [api, wardrobeId]
  )

  return useRemote(load)
}
