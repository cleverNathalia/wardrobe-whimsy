import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
}))
vi.mock('./prisma', () => ({ prisma: db }))

/** Stands in for Google's token endpoint: the only network call under test. */
const getAccessToken = vi.hoisted(() => vi.fn())
/** Counts sign-in clients made, to tell a reused one from a new one. */
const clientCreated = vi.hoisted(() => vi.fn())
vi.mock('googleapis', () => ({
  google: {
    auth: {
      OAuth2: class {
        constructor() {
          clientCreated()
        }
        setCredentials() {}
        on() {}
        getAccessToken = getAccessToken
      },
    },
  },
}))

import {
  GoogleNotConnectedError,
  forgetReusedClient,
  getAuthedClientForUser,
  isGoogleLoginWorking,
  isInvalidGrantError,
  safeReturnTo,
} from './google-oauth'

const invalidGrant = Object.assign(new Error('invalid_grant'), {
  response: { data: { error: 'invalid_grant' } },
})

beforeEach(() => {
  vi.stubEnv('GOOGLE_CLIENT_ID', 'test-client-id')
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'test-client-secret')
  db.user.findUnique.mockResolvedValue({ googleRefreshToken: 'saved-token' })
  db.user.updateMany.mockResolvedValue({ count: 1 })
  getAccessToken.mockResolvedValue({ token: 'access-token' })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('safeReturnTo', () => {
  const base = 'https://app.example/api/auth/google/start'

  it('keeps a same-origin path, with its query and hash', () => {
    expect(safeReturnTo('/wardrobe/new?google=connected#photo', base)).toBe('/wardrobe/new?google=connected#photo')
  })

  it.each([
    ['nothing', null],
    ['a relative path', 'wardrobe'],
    ['an absolute URL', 'https://evil.example/steal'],
    ['a protocol-relative URL', '//evil.example'],
    // Browsers treat the backslash as a slash, so this is also another site.
    ['a backslash trick', '/\\evil.example'],
  ])('falls back to /wardrobe for %s', (_label, raw) => {
    expect(safeReturnTo(raw, base)).toBe('/wardrobe')
  })
})

describe('isInvalidGrantError', () => {
  it("recognises Google's rejection in either shape it arrives in", () => {
    expect(isInvalidGrantError(invalidGrant)).toBe(true)
    expect(isInvalidGrantError(new Error('invalid_grant: Token has been expired or revoked.'))).toBe(true)
  })

  it('does not mistake other failures for it', () => {
    expect(isInvalidGrantError(new Error('ETIMEDOUT'))).toBe(false)
    expect(isInvalidGrantError(null)).toBe(false)
    expect(isInvalidGrantError('invalid_grant')).toBe(false)
  })
})

describe('getAuthedClientForUser', () => {
  it('returns a client when Google accepts the saved login', async () => {
    await expect(getAuthedClientForUser('user-1')).resolves.toBeDefined()
    expect(db.user.updateMany).not.toHaveBeenCalled()
  })

  it('reports not connected when no login is saved', async () => {
    db.user.findUnique.mockResolvedValue({ googleRefreshToken: null })
    await expect(getAuthedClientForUser('user-1')).rejects.toBeInstanceOf(GoogleNotConnectedError)
    expect(getAccessToken).not.toHaveBeenCalled()
  })

  it('forgets a rejected login — but only if it is still the one that failed', async () => {
    getAccessToken.mockRejectedValue(invalidGrant)

    await expect(getAuthedClientForUser('user-1')).rejects.toBeInstanceOf(GoogleNotConnectedError)

    // Matching on the old token is what stops a reconnect that landed
    // mid-request from being wiped out.
    expect(db.user.updateMany).toHaveBeenCalledWith({
      where: { id: 'user-1', googleRefreshToken: 'saved-token' },
      data: { googleRefreshToken: null, googleScopes: null, googleConnectedAt: null },
    })
  })

  it('keeps the login when Google is merely unreachable', async () => {
    const outage = new Error('ETIMEDOUT')
    getAccessToken.mockRejectedValue(outage)

    await expect(getAuthedClientForUser('user-1')).rejects.toBe(outage)
    expect(db.user.updateMany).not.toHaveBeenCalled()
  })
})

describe('getAuthedClientForUser with reuse', () => {
  // Reused clients outlive a test, so each test uses its own user id.

  it('reuses the client for the same login', async () => {
    const first = await getAuthedClientForUser('reuse-1', { reuse: true })
    const second = await getAuthedClientForUser('reuse-1', { reuse: true })

    expect(second).toBe(first)
    expect(clientCreated).toHaveBeenCalledTimes(1)
  })

  it('makes a new client every time without reuse', async () => {
    await getAuthedClientForUser('reuse-2')
    await getAuthedClientForUser('reuse-2')

    expect(clientCreated).toHaveBeenCalledTimes(2)
  })

  it('makes a new client once the saved login changes', async () => {
    const first = await getAuthedClientForUser('reuse-3', { reuse: true })
    db.user.findUnique.mockResolvedValue({ googleRefreshToken: 'reconnected-token' })

    expect(await getAuthedClientForUser('reuse-3', { reuse: true })).not.toBe(first)
  })

  it('still reports a disconnected login, even with a client kept', async () => {
    await getAuthedClientForUser('reuse-4', { reuse: true })
    db.user.findUnique.mockResolvedValue({ googleRefreshToken: null })

    await expect(getAuthedClientForUser('reuse-4', { reuse: true })).rejects.toBeInstanceOf(GoogleNotConnectedError)
  })

  it('drops a kept client Google rejects, and forgets the login', async () => {
    await getAuthedClientForUser('reuse-5', { reuse: true })
    getAccessToken.mockRejectedValueOnce(invalidGrant)

    await expect(getAuthedClientForUser('reuse-5', { reuse: true })).rejects.toBeInstanceOf(GoogleNotConnectedError)
    expect(db.user.updateMany).toHaveBeenCalled()

    await getAuthedClientForUser('reuse-5', { reuse: true })
    expect(clientCreated).toHaveBeenCalledTimes(2)
  })

  it('makes a new client after forgetReusedClient', async () => {
    await getAuthedClientForUser('reuse-6', { reuse: true })
    forgetReusedClient('reuse-6')
    await getAuthedClientForUser('reuse-6', { reuse: true })

    expect(clientCreated).toHaveBeenCalledTimes(2)
  })
})

describe('isGoogleLoginWorking', () => {
  it('is false for a rejected login and true for a good one', async () => {
    await expect(isGoogleLoginWorking('user-1')).resolves.toBe(true)

    getAccessToken.mockRejectedValue(invalidGrant)
    await expect(isGoogleLoginWorking('user-1')).resolves.toBe(false)
  })

  it('lets other failures through for the caller to decide', async () => {
    getAccessToken.mockRejectedValue(new Error('ETIMEDOUT'))
    await expect(isGoogleLoginWorking('user-1')).rejects.toThrow('ETIMEDOUT')
  })
})
