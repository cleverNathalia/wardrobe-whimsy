import { useCallback, useEffect, useRef } from 'react'
import { useAuth } from '@clerk/expo'

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '')
if (!BASE_URL) {
  throw new Error('EXPO_PUBLIC_API_BASE_URL is not set. Copy apps/mobile/.env.example to .env.local.')
}

/** The web app hosts the API; paths it returns (like image URLs) are relative to it. */
export function apiUrl(path: string): string {
  return `${BASE_URL}${path}`
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** The server's machine-readable reason, when it sends one — e.g. GOOGLE_NOT_CONNECTED. */
    readonly code?: string
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/**
 * Clerk's getToken, but the same function on every render.
 *
 * @clerk/expo's useAuth() hands back a new getToken each render. Anything
 * built on it with useCallback — useApi, and so every screen's load function —
 * then changed every render too, and the effects that depend on them re-ran
 * every render: screens refetched in an endless loop, and the item page hit
 * "Maximum update depth exceeded".
 */
export function useGetToken(): () => Promise<string | null> {
  const { getToken } = useAuth()
  const latest = useRef(getToken)
  useEffect(() => {
    latest.current = getToken
  })
  return useCallback(() => latest.current(), [])
}

/**
 * fetch() against the web API as the signed-in user. The phone has no session
 * cookie, so Clerk's session token goes in the Authorization header instead —
 * the same Clerk instance as the web app checks it on the other end.
 */
export function useApi() {
  const getToken = useGetToken()

  return useCallback(
    async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
      const token = await getToken()
      const res = await fetch(apiUrl(path), {
        ...init,
        headers: { ...init.headers, Authorization: `Bearer ${token}` },
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`, body.code)
      }
      return (res.status === 204 ? undefined : await res.json()) as T
    },
    [getToken]
  )
}
