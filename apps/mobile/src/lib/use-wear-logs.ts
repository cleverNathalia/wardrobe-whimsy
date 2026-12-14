import { useCallback } from 'react'
import type { Look, WearLog } from '@wardrobe-whimsy/api-client'
import { useApi } from './api'
import { useRemote } from './use-remote'

/** One line of an outfit's wear history: a "Wore it", or a look (a photo of it worn). */
export type WearEntry =
  | { kind: 'log'; id: string; day: string; notes: string | null }
  | { kind: 'look'; id: string; day: string; notes: string | null; imageUrl: string }

/** Both are stored at midnight UTC on the day, so the date part is the day. */
const dayOf = (wornAt: string | Date) => new Date(wornAt).toISOString().slice(0, 10)

/**
 * An outfit's wear history, as the website's outfit page shows it.
 *
 * Built from the existing wear-log and looks endpoints, so the phone needs
 * nothing new from the server. A look linked to the outfit counts as a wear,
 * and a day worn counts once however many entries it has — the same rule the
 * website's dashboard uses.
 */
export function useOutfitWears(wardrobeId: string, outfitId: string) {
  const api = useApi()

  const load = useCallback(async () => {
    const [logs, looks] = await Promise.all([
      api<WearLog[]>(`/api/wear-logs?wardrobeId=${wardrobeId}&outfitId=${outfitId}`),
      api<Look[]>(`/api/looks?wardrobeId=${wardrobeId}`),
    ])

    const entries: WearEntry[] = [
      ...logs.map((log) => ({ kind: 'log' as const, id: log.id, day: dayOf(log.wornAt), notes: log.notes })),
      ...looks
        .filter((look) => look.outfitId === outfitId)
        .map((look) => ({
          kind: 'look' as const,
          id: look.id,
          day: dayOf(look.wornAt),
          notes: look.notes,
          imageUrl: look.imageUrl,
        })),
    ].sort((a, b) => b.day.localeCompare(a.day))

    return { entries, timesWorn: new Set(entries.map((entry) => entry.day)).size }
  }, [api, wardrobeId, outfitId])

  return useRemote(load)
}

/** Logs the outfit as worn on a day (`YYYY-MM-DD`, the user's own date). */
export function useLogWear() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, outfitId: string, day: string, notes: string) =>
      api<WearLog>('/api/wear-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wardrobeId, outfitId, wornAt: day, notes: notes || undefined }),
      }),
    [api]
  )
}

export function useDeleteWear() {
  const api = useApi()

  return useCallback(
    (wardrobeId: string, wearLogId: string) =>
      api<void>(`/api/wear-logs/${wearLogId}?wardrobeId=${wardrobeId}`, { method: 'DELETE' }),
    [api]
  )
}
