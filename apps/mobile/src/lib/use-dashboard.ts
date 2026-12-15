import { useCallback } from 'react'
import type { DashboardStats, DefaultWardrobe } from '@wardrobe-whimsy/api-client'
import { useApi } from './api'
import { useRemote } from './use-remote'

/** The dashboard's figures, worked out by the server as the website's are. */
export function useDashboard() {
  const api = useApi()

  const load = useCallback(async () => {
    const { wardrobeId } = await api<DefaultWardrobe>('/api/wardrobes/default')
    return api<DashboardStats>(`/api/dashboard?wardrobeId=${wardrobeId}`)
  }, [api])

  return useRemote(load)
}
