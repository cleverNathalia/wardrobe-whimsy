import { google, type Auth } from 'googleapis'
import { prisma } from './prisma'

type OAuth2Client = Auth.OAuth2Client
type Credentials = Auth.Credentials

/**
 * drive.file is deliberately the only scope. It grants access solely to files
 * and folders this app creates, which is why the app creates the wardrobe
 * folder itself rather than accepting a pasted link. Staying off the broader
 * `drive` scope keeps us out of Google's restricted-scope verification and
 * CASA security assessment entirely.
 */
export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const

/** Holds the CSRF state and post-connect return path across the Google round trip. */
export const OAUTH_STATE_COOKIE = 'ww_google_oauth_state'

const DEFAULT_RETURN_TO = '/wardrobe'

/**
 * Narrows an untrusted `returnTo` down to a same-origin path.
 *
 * Prefix checks are not sufficient here. For http(s) URLs the WHATWG parser
 * treats backslashes as forward slashes, so `/\evil.example` survives a
 * `startsWith('//')` test and still resolves to `https://evil.example` — an
 * open redirect the moment Google hands the user back.
 *
 * Resolving against the app's own origin and comparing is what actually makes
 * this safe; it covers backslashes, protocol-relative URLs and absolute URLs
 * without needing to enumerate them.
 */
export function safeReturnTo(raw: string | null | undefined, base: string): string {
  if (!raw || !raw.startsWith('/')) return DEFAULT_RETURN_TO

  try {
    const appOrigin = new URL(base).origin
    const resolved = new URL(raw, base)

    if (resolved.origin !== appOrigin) return DEFAULT_RETURN_TO

    return `${resolved.pathname}${resolved.search}${resolved.hash}`
  } catch {
    return DEFAULT_RETURN_TO
  }
}

/**
 * True when Google rejected our refresh token — it expired, was revoked, or the
 * user removed the app's access.
 *
 * This is routine in development: while the OAuth app's publishing status is
 * "Testing", Google expires every refresh token after 7 days. Treat it as
 * "not connected" so the UI offers a reconnect instead of throwing a 500.
 */
export function isInvalidGrantError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false

  const candidate = err as {
    message?: string
    response?: { data?: { error?: string } }
  }

  return (
    candidate.response?.data?.error === 'invalid_grant' ||
    (typeof candidate.message === 'string' && candidate.message.includes('invalid_grant'))
  )
}

export class GoogleNotConnectedError extends Error {
  constructor() {
    super('This user has not connected their Google account')
    this.name = 'GoogleNotConnectedError'
  }
}

function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `${name} is not set. Add it to apps/web/.env.local — see the Google Drive setup notes in README.md.`,
    )
  }
  return value
}

export function getRedirectUri(): string {
  const explicit = process.env.GOOGLE_OAUTH_REDIRECT_URI
  if (explicit) return explicit

  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  return `${base.replace(/\/$/, '')}/api/auth/google/callback`
}

export function createOAuthClient(): OAuth2Client {
  const clientId = requireEnv(
    'GOOGLE_CLIENT_ID',
    process.env.GOOGLE_CLIENT_ID ?? process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
  )
  const clientSecret = requireEnv('GOOGLE_CLIENT_SECRET', process.env.GOOGLE_CLIENT_SECRET)

  return new google.auth.OAuth2(clientId, clientSecret, getRedirectUri())
}

/**
 * `prompt: 'consent'` is not redundant with `access_type: 'offline'`. Google
 * only returns a refresh token on the first consent for a given client/user
 * pair; without forcing the prompt, a re-connect yields an access token with
 * no refresh token and the user silently breaks an hour later.
 */
export function getConsentUrl(state: string, loginHint?: string): string {
  return createOAuthClient().generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [...DRIVE_SCOPES],
    include_granted_scopes: true,
    state,
    // Pre-selects the account the user signed in with, so connecting Drive
    // right after sign-up does not ask them to pick an account a second time.
    ...(loginHint && { login_hint: loginHint }),
  })
}

export async function exchangeCodeForTokens(code: string): Promise<Credentials> {
  const { tokens } = await createOAuthClient().getToken(code)
  return tokens
}

export async function saveUserTokens(userId: string, tokens: Credentials): Promise<void> {
  if (!tokens.refresh_token) {
    throw new Error('Google did not return a refresh token — re-consent with prompt=consent.')
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      googleRefreshToken: tokens.refresh_token,
      googleScopes: tokens.scope ?? null,
      googleConnectedAt: new Date(),
    },
  })
}

export async function disconnectUser(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { googleRefreshToken: null, googleScopes: null, googleConnectedAt: null },
  })
}

/**
 * Whether Google still accepts the saved login. Checking that one is merely
 * saved is not enough: an expired login stays saved until something tries it.
 * Costs a round trip to Google, and clears the login if it has been rejected
 * (see getAuthedClientForUser).
 */
export async function isGoogleLoginWorking(userId: string): Promise<boolean> {
  try {
    await getAuthedClientForUser(userId)
    return true
  } catch (err) {
    if (err instanceof GoogleNotConnectedError) return false
    throw err
  }
}

/**
 * Builds a client that acts as this user. Any file it creates is owned by them
 * and counts against their 15GB — which is the whole reason we are not using a
 * service account, since those have zero quota and cannot create files at all.
 */
export async function getAuthedClientForUser(
  userId: string,
  options: {
    /**
     * Reuse a client this server already made for the same login, so its
     * access token is reused too, instead of asking Google for a new one.
     * That round trip happened for every photo on a page.
     *
     * Only for reading photos. A reused client won't notice a revoked login
     * until its access token runs out (up to an hour), so the dead-login
     * handling below wouldn't run. Uploads and the Settings check need it.
     */
    reuse?: boolean
  } = {},
): Promise<OAuth2Client> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { googleRefreshToken: true },
  })

  if (!user?.googleRefreshToken) {
    throw new GoogleNotConnectedError()
  }

  // Keyed by the refresh token as well, so a disconnect or reconnect is
  // never served by a client made for the previous login.
  const cacheKey = `${userId}:${user.googleRefreshToken}`
  const cached = options.reuse ? reusableClients.get(cacheKey) : undefined
  const client = cached ?? createOAuthClient()

  if (cached) {
    // Moved to the back, so the least recently used client is evicted first.
    reusableClients.delete(cacheKey)
    reusableClients.set(cacheKey, cached)
  } else {
    setUpClient(client, userId, user.googleRefreshToken)
  }

  // Fetching the access token here, not lazily on the first Drive call, is
  // what lets a dead login be caught in the one place every caller passes
  // through. A reused client keeps its token until it expires, so this costs
  // no round trip until then.
  try {
    await client.getAccessToken()
  } catch (err) {
    reusableClients.delete(cacheKey)
    if (!isInvalidGrantError(err)) throw err

    // Cleared only if it is still the token that failed. A reconnect that
    // landed while this request was in flight must not be wiped out.
    await prisma.user.updateMany({
      where: { id: userId, googleRefreshToken: user.googleRefreshToken },
      data: { googleRefreshToken: null, googleScopes: null, googleConnectedAt: null },
    })
    throw new GoogleNotConnectedError()
  }

  if (options.reuse && !cached) {
    reusableClients.set(cacheKey, client)
    if (reusableClients.size > MAX_REUSABLE_CLIENTS) {
      const oldest = reusableClients.keys().next().value
      if (oldest !== undefined) reusableClients.delete(oldest)
    }
  }

  return client
}

/**
 * Clients kept by getAuthedClientForUser's `reuse` option, oldest first. Lives
 * as long as the server instance does, which on Vercel is minutes to hours.
 */
const reusableClients = new Map<string, OAuth2Client>()
const MAX_REUSABLE_CLIENTS = 200

/**
 * Drops any reused client for this user. Call it when Google rejects a reused
 * client's access token, so the next request signs in afresh.
 */
export function forgetReusedClient(userId: string): void {
  for (const key of reusableClients.keys()) {
    if (key.startsWith(`${userId}:`)) reusableClients.delete(key)
  }
}

function setUpClient(client: OAuth2Client, userId: string, refreshToken: string): void {
  client.setCredentials({ refresh_token: refreshToken })

  // Google occasionally rotates refresh tokens; persist the new one or the
  // connection dies the next time the old one is used.
  client.on('tokens', (tokens) => {
    if (!tokens.refresh_token) return
    prisma.user
      .update({
        where: { id: userId },
        data: { googleRefreshToken: tokens.refresh_token },
      })
      .catch((err: unknown) => {
        console.error('Failed to persist rotated Google refresh token', err)
      })
  })
}
