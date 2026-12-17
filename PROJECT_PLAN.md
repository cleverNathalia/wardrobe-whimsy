# Wardrobe Whimsy — Project Plan (two-app, with Google Photos import)

## Context

**Wardrobe Whimsy** is a full-stack, portfolio-grade wardrobe management and outfit
collage app. Users save their clothes, organise them, build outfits and drag-and-drop
collages, and (eventually) get outfit suggestions from items they own.

This plan adds a new capability on top of the base product: **importing clothing photos
directly from a user's Google Photos library**, in addition to manual device upload.

The repo is currently greenfield — only planning docs exist. This plan is the
foundational plan for the whole project, structured into phases, with the Google Photos
import feature integrated as Phase 3.

### Architecture decision (updated 2026-07-07)

Earlier drafts of this plan specified a single "universal" Expo (React Native)
codebase compiling to iOS, Android, *and* web. That was reconsidered: React Native
doesn't render a DOM, and Expo's web output (`react-native-web`) can't run DOM-based
libraries like Radix/shadcn/ui. Building one universal codebase would have meant giving
up shadcn/ui + real Tailwind CSS for the web experience in favour of NativeWind +
Gluestack UI approximations everywhere — which works against the goal of this project
(showcasing strong React/Tailwind web skills, some backend depth, and picking up React
Native as a new skill).

**Decision: two separate client apps sharing one backend**, in a monorepo:

- **`apps/web`** — a real Next.js (App Router) web app, shadcn/ui + Tailwind CSS,
  Clerk web SDK. This is the primary, full-featured product and where shadcn/ui is used
  exactly as designed in `Wardrobe Whimsy Design System.md`.
- **`apps/mobile`** — an Expo (React Native) app, NativeWind v4 for styling, Clerk Expo
  SDK. Covers the core flows natively on iOS/Android. Not required to have 100% feature
  parity with web on day one (see §Phased plan, Phase 3b/5).
- Both apps call the **same backend**: Prisma + Neon Postgres, exposed as authenticated
  API routes hosted by `apps/web` (Next.js Route Handlers). `apps/mobile` has no direct
  database access — it's a pure HTTP client of the deployed web app's API, authenticated
  via a Clerk session token attached as a Bearer header. This mirrors a realistic
  "one backend, multiple clients" setup and is the main way this plan demonstrates
  backend design, not just CRUD-behind-a-form-per-platform.
- A small shared `packages/design-tokens` package (colours, spacing, radius, type scale
  — the values in `Wardrobe Whimsy Design System.md`) is consumed by both apps' Tailwind
  configs (`tailwind.config.ts` for web, NativeWind's config for mobile), so the two
  apps look like the same product even though their component implementations differ.
- A shared `packages/api-client` package holds the Zod schemas and typed fetch
  wrappers for every endpoint, so both apps validate/consume the API the same way and
  a breaking API change is a type error in both, not a runtime surprise in one.

### Key research finding (verified against Google's official docs, July 2026)

The Picker API instinct is correct — and stronger than "probably the best fit":

- As of **March 31, 2025**, Google **removed** the `photoslibrary.readonly`,
  `photoslibrary`, and `photoslibrary.sharing` scopes. The old **Library API can no
  longer read any photo the app did not itself upload** (returns `403 PERMISSION_DENIED`).
- The **Google Photos Picker API is now the only supported way** for a user to select
  photos from their existing library and share only those with an app. There is no viable
  alternative to reconsider.
- Required scope is minimal: **`https://www.googleapis.com/auth/photospicker.mediaitems.readonly`**.
- Picked-media **`baseUrl`s expire after ~60 minutes**, and Google **does not allow service
  accounts** (interactive user Google sign-in is required). Both facts reinforce the
  intended architecture: **treat Google Photos strictly as an import source, copy bytes to
  Cloudinary immediately, and persist only Cloudinary URLs.**
- **Any app calling the Google Photos APIs must pass Google's OAuth verification review**
  — this is not optional past a small number of manually-added test users. Verification
  needs a live, hosted privacy policy at minimum. Plan to submit for verification once the
  consent screen and privacy policy exist (see Phase 3 checklist); until then, the import
  feature only works for accounts added as test users in the Google Cloud project.

Sources:
- [Picker API / Library API changes — Google Developers Blog](https://developers.googleblog.com/en/google-photos-picker-api-launch-and-library-api-updates/)
- [Updates to the Google Photos APIs](https://developers.google.com/photos/support/updates)
- [Authorization scopes — Google Photos APIs](https://developers.google.com/photos/overview/authorization)
- [Get started with the Picker API](https://developers.google.com/photos/picker/guides/get-started-picker)
- [Create and manage sessions](https://developers.google.com/photos/picker/guides/sessions)
- [List and retrieve media items](https://developers.google.com/photos/picker/guides/media-items)

### Architecture decision (updated 2026-07-31, corrected 2026-09-15)

The Cloudinary + Neon Postgres backend above was fully built through Phase 4 (outfit
CRUD). This decision replaces **Cloudinary** with **each user's own Google Drive** as the
permanent media store. Clerk remains the sole identity provider — this replaces the
storage layer, not authentication.

> **Correction (2026-09-15).** An earlier version of this section also claimed that
> Prisma and Neon were removed entirely and that all metadata had moved into a per-user
> `index.json` document in a hidden Drive `appDataFolder`. **That never happened.** The
> database is still here and every feature is built on it. The document described an app
> that does not exist, which is confusing enough to be worth stating plainly rather than
> quietly deleting.
>
> What is actually true today:
>
> - **Photos** live in the user's own Google Drive, in a folder the app creates.
> - **Metadata** — clothing items, outfits, wear logs, looks — lives in Postgres on Neon
>   via Prisma 5. The live schema is `apps/web/prisma/schema.prisma`.
> - **Cloudinary is gone.** No `CLOUDINARY_*` variable is read by any code path.

**Motivation:** the app is meant to be self-hostable by people other than the original
owner. A shared Postgres DB and shared Cloudinary quota mean storage/hosting cost scales
with every self-hoster's users, which the app owner would otherwise have to monitor and
pay for centrally. Storing *photos* in each user's own Drive makes the part that actually
grows — image bytes — each user's own cost and quota, not the app owner's. The app is not
stateless: it still runs a database, but that database holds only rows of text, which is
a far cheaper thing to host for other people's users than their photo libraries.

This directly reverses the 2026-07-07 decision's rejection of Google Drive (see
"Decisions locked in" below). Revisiting those three objections under the new design:

1. **"Drive is a document store, not a media CDN — unstable URLs, complex sharing,
   no CDN/optimization."** Addressed with scope, not avoided: the `drive.file` OAuth
   scope gives the app a normal, visible "Wardrobe Whimsy" folder it created in the
   user's own Drive (no sharing/permissions complexity — nothing is shared, it's the
   user's own file), and a server-side proxy route (`api/drive/image/[fileId]`)
   resolves stable internal Drive file ids to bytes on demand with long-lived immutable
   caching, since a given Drive file id's content never changes. The "no optimization"
   gap is mitigated, not eliminated, by resizing every upload down to a sane maximum
   (~1600px) via `sharp` at upload time — WebP when the image has an alpha channel to
   preserve, JPEG otherwise. There is no on-the-fly resize/format negotiation like
   Cloudinary provided, and this is an accepted tradeoff.
2. **"Requires persisting long-lived Google OAuth refresh tokens in the database,
   expanding security surface."** **Accepted, not avoided** — and this is the part the
   original text got wrong. It claimed Google would be a Clerk SSO connection and that
   Clerk would hold the token, so the app never stored one. That is not what was built.
   The app runs its **own** Google OAuth flow (`lib/google-oauth.ts`, with
   `api/auth/google/start` and `api/auth/google/callback`) and stores the refresh token
   itself, on the `users` row: `googleRefreshToken`, alongside `googleScopes` and
   `googleConnectedAt`. `clerkClient.users.getUserOauthAccessToken` is not called
   anywhere. Clerk is identity only. Users connect Drive from Settings, and the app
   creates the folder at that point — `drive.file` cannot adopt a pre-existing one.
   The security surface this objection named is therefore real and present: the database
   holds long-lived Google refresh tokens, and protecting it is load-bearing.
3. **"If the user revokes Google access, the app loses all their images."** Accepted
   as a tradeoff, and treated as the intended behavior, not a bug: since the user's
   images now live in the user's own Drive rather than the app owner's Cloudinary
   account, "the app loses access if Google is revoked" really means "the user's own
   data is exactly as available as the user chooses to make it available" — which is
   the entire point of this pivot's cost/ownership model. Note the consequence, though:
   revoking Google leaves the metadata rows intact but every image reference dangling,
   so the wardrobe renders as a grid of broken photos rather than emptying cleanly.

**Net effect:** Cloudinary is removed entirely; Prisma and Neon stay. A `ClothingItem`
no longer carries `imageUrl` / `imagePublicId` but a single `imageFileId` — the Drive
file id — which `lib/wardrobe-db.ts` turns into a proxied URL on read. Cascade deletes
remain database-level via `onDelete: Cascade`, not application code.

A `Wardrobe` model was added that the original draft below does not have. It owns the
Drive folder id, and every item, outfit, wear log and look is scoped by `wardrobeId`
rather than directly by user — which is why every API route takes `?wardrobeId=`.

The existing Google Photos Picker import flow is unchanged; only its final upload step
targets Drive instead of Cloudinary, unifying manual upload and Google Photos import
onto one ingestion path.

**Known limitations:**

- **Drive is not a CDN.** There is no on-the-fly resize or format negotiation. Uploads
  are resized to ~1600px at upload time and encoded as WebP when the image has an alpha
  channel (so background-removal cut-outs keep transparency) or JPEG when it does not.
- **Orphaned files.** A Drive file is written before the row that references it in some
  paths, so `lib/drive-cleanup.ts` sweeps unreferenced files after a grace period. Every
  model holding a `imageFileId` must be registered in that sweep — one that is missed
  does not fail loudly, its photos simply get binned an hour after upload.
- **Account deletion.** The Clerk `user.deleted` webhook was removed in the service
  account refactor; `ensureDbUser()` upserts the row on demand instead. Nothing currently
  cascades a Clerk account deletion into this database. A user-initiated "delete my
  account & data" flow is still a follow-up.
- **No migrations.** The schema is applied with `prisma db push`; there is no
  `prisma/migrations` directory, and `prisma migrate` will offer to reset.

---

## Decisions locked in

- **Monorepo, two clients, one backend** (see Architecture decision above). Package
  manager: pnpm workspaces + Turborepo (fast, cache-aware task running across
  `apps/*`/`packages/*` — also a resume-worthy detail).
- **Postgres host:** Neon (serverless, built-in pooling, first-class Vercel integration). *(Still current. An earlier edit marked this superseded on the grounds that "there is no database anymore" — that was never true; see the 2026-09-15 correction above.)*
- **Permanent media store: Cloudinary (not user-owned Google Drive).** *(Superseded — see "Architecture decision (updated 2026-07-31)" above; replaced by per-user Google Drive storage.)* Google Drive was considered as a zero-cost, user-owned storage option but rejected for three reasons: (1) Drive is a document store, not a media CDN — image URLs are unstable, sharing permissions are complex to manage, and there is no built-in image optimization or CDN delivery; (2) it would require persisting long-lived Google OAuth refresh tokens in the database, expanding the security surface significantly compared to the current short-lived-token approach; (3) if the user ever revokes Google access the app would lose all their images. Cloudinary's free tier is a **shared pool of 25 credits/month** (1 credit = 1 GB storage *or* 1 GB bandwidth *or* 1,000 transformations, not a flat 25 GB + 25 GB as earlier assumed) — sufficient for a portfolio build, but worth monitoring once automatic resizing/format conversion is in use since that draws from the same pool.
- **Image model:** No separate `ImportedImage` model. `imageSource` and a `status`
  (`DRAFT` | `ACTIVE`) stay on `ClothingItem`. *(Partly superseded: `imageUrl` /
  `imagePublicId` were replaced by a single `imageFileId` when storage moved to Drive.)*
- **Uploads are signed, server-issued, never via a public unsigned preset.** *(Superseded
  — there is no Cloudinary and no signature endpoint. Uploads now POST the bytes to
  `api/drive/upload`, which authenticates the user, resizes, and writes to their Drive as
  them. Image bytes do pass through the backend, which the Cloudinary design avoided.)*

---

## Clerk vs Google Photos OAuth — the separation (important)

These are **two independent identity/authorization concerns** and must not be conflated:

| Concern | Provider | When requested | Scope | Token lifetime |
|---|---|---|---|---|
| **App login/session** (who the user is) | **Clerk** | At normal sign-in | (managed by Clerk) | Managed by Clerk session |
| **Google Photos access** (a capability) | **Google OAuth 2.0** (direct) | Only when the user clicks "Import from Google Photos" | `photospicker.mediaitems.readonly` | Short-lived; used for the import, then discarded |

**Chosen approach — dedicated, on-demand Google OAuth (incremental authorization):**
Clerk remains the sole app-identity provider, on **both** clients — `@clerk/nextjs` on
web, `@clerk/clerk-expo` on mobile, same Clerk application/instance, so a user can sign
in with the same account on either platform. Google Photos is a *separate*, *lazily
requested* capability, and the entire Google OAuth + Picker flow lives **only in
`apps/web`** (it's a web-page-based Google flow — see the mobile handoff note below).
When a user starts an import, the backend runs a standalone Google OAuth 2.0 flow (via
`google-auth-library`) requesting **only** the picker scope, protected by a `state`
parameter to prevent CSRF. The resulting access token is held server-side just long
enough to create the picker session and download the picked bytes into Cloudinary, then
is discarded (not persisted long-term). Because Vercel functions are stateless, the
token is held in a short-lived, encrypted, signed cookie scoped to the import flow
(alternative: a KV store such as Upstash Redis keyed by session id, if cookie size
becomes a constraint) — not in the database.

This satisfies every requirement: Clerk sign-in never asks for Google Photos permission; the
picker scope is requested only at the moment of import; no Google tokens are stored
long-term; secrets stay server-side.

**Mobile handoff:** Google's Picker UI is a web page — there is no native picker. On
`apps/mobile`, "Import from Google Photos" opens the exact same `apps/web`-hosted flow
in an in-app browser (`expo-web-browser`'s `openAuthSessionAsync`), pointed at the
deployed web app's `/wardrobe/import-google-photos` route. When the flow completes,
that page redirects to a custom URL scheme (`wardrobewhimsy://import-complete?draftIds=...`)
that Expo's linking config catches to close the browser and return to the app, which
then fetches the newly created DRAFT items by id. This reuses 100% of the Phase 3
server-side logic — the mobile app never talks to Google directly.

*Auth0 considered and rejected:* Auth0 v4 is a capable option but is overbuilt for a
single-user-type app and requires more boilerplate than Clerk's Next.js/Expo SDKs, both
of which need no custom auth pages and share one user base — reducing time-to-feature for
a portfolio build with two clients.

---

## Architecture overview

**Monorepo** (pnpm workspaces + Turborepo):

```
wardrobe-whimsy/
  apps/
    web/                               # Next.js 15 App Router — the primary product
      app/
        (marketing)/page.tsx           # public landing page
        sign-in/[[...rest]]/page.tsx   # Clerk <SignIn />
        sign-up/[[...rest]]/page.tsx   # Clerk <SignUp />
        (app)/                         # authenticated route group (Clerk middleware)
          layout.tsx                   # app shell: sidebar (desktop) / bottom nav (mobile web)
          page.tsx                     # dashboard
          wardrobe/
            page.tsx                   # wardrobe grid + empty state
            new/page.tsx               # "Add item" source selection
            import-google-photos/page.tsx
            [id]/page.tsx
          outfits/ ...
          settings/page.tsx
        api/                           # Route Handlers — the shared backend
          webhooks/clerk/route.ts      # user.created + user.deleted → sync/cascade-delete User
          clothing-items/route.ts, [id]/route.ts
          outfits/route.ts, [id]/route.ts
          wear-logs/route.ts
          cloudinary/sign/route.ts     # short-lived signed upload signature
          google/photos/authorize/route.ts
          google/photos/callback/route.ts
          google/photos/session/[id]/route.ts
      components/                      # shadcn/ui-based components (per design system)
      lib/ (auth.ts, prisma.ts, cloudinary.ts, google-photos.ts, validations/ — re-exports from packages/api-client)
      prisma/schema.prisma
    mobile/                            # Expo (Expo Router), React Native, TS
      app/
        _layout.tsx                    # ClerkProvider (clerk-expo), navigation container
        sign-in.tsx | sign-up.tsx
        (app)/
          _layout.tsx                  # tab bar
          index.tsx                    # dashboard (read-mostly)
          wardrobe/index.tsx | new.tsx | [id].tsx
          outfits/index.tsx | [id].tsx
          settings.tsx
      components/                      # lighter native components, NativeWind-styled,
                                        #   using packages/design-tokens for colour/spacing
      lib/ (auth.ts, api.ts — thin fetch wrapper using packages/api-client + Clerk getToken())
  packages/
    api-client/                        # Zod schemas + typed fetch functions, shared by both apps
    design-tokens/                     # colours, spacing, radius, type scale (source of truth)
    config/                            # shared eslint/tsconfig/tailwind-preset
```

`apps/mobile` never imports Prisma or touches Postgres directly — every read/write goes
through `apps/web`'s deployed API over HTTPS, authenticated with a Clerk session token
obtained via `getToken()` and sent as `Authorization: Bearer <token>`. The web app's
middleware verifies it as a cross-origin request using Clerk's backend SDK.

### Google Photos import — end-to-end flow (server-side heavy, web-hosted)

1. User (signed in via Clerk on either client) starts an import: on web, directly at
   `/wardrobe/import-google-photos`; on mobile, via the in-app-browser handoff above.
2. Client hits `api/google/photos/authorize` → server redirects to Google consent for
   `photospicker.mediaitems.readonly` only, with a `state` value tied to the session.
3. Google → `api/google/photos/callback` → server validates `state`, exchanges code for a
   **short-lived access token** held in an encrypted, signed cookie (not the DB).
4. Server calls **`sessions.create`** (Picker API) → returns `pickerUri` + `pollingConfig`.
5. UI opens `pickerUri` (with `/autoclose` appended) in a new tab; meanwhile the client polls
   `api/google/photos/session/[id]` which proxies **`sessions.get`** at `pollingConfig.pollInterval`.
6. When `mediaItemsSet === true`, server calls **`mediaItems.list`** for the session,
   filtering out non-image media items (the Picker can also return videos).
7. For each picked photo: server downloads bytes from `baseUrl` + `=d`, sending
   `Authorization: Bearer <token>` (must happen within the 60-min window), and **uploads to
   Cloudinary** via `lib/cloudinary.ts`.
8. Server creates **DRAFT** `ClothingItem` rows with the Cloudinary `imageUrl` +
   `imagePublicId` + `imageSource = google_photos`, tied to the authenticated user.
9. Server calls **`sessions.delete`** and discards the Google token/cookie.
10. Web UI shows draft item cards directly. On mobile, the completion redirect passes the
    new draft ids back through the custom-scheme deep link so the app can fetch and show
    them. User fills metadata (RHF + Zod) → save flips status to **ACTIVE**.

Manual upload is the same tail end on both clients: request a signed Cloudinary
signature from the backend → upload directly to Cloudinary from the client → create
DRAFT item via the API → fill metadata → save, with `imageSource = manual`. On mobile,
image selection/capture uses `expo-image-picker` (covers both photo library and camera),
with `NSCameraUsageDescription` / `NSPhotoLibraryUsageDescription` (iOS) and
`CAMERA` / `READ_MEDIA_IMAGES` (Android) permissions declared in `app.config.ts`.

**Security:** picker scope requested only on demand; Google tokens never persisted long-term;
Cloudinary secrets and Google client secret stay server-side; every API route re-derives
the Clerk user (from either the web session or the mobile Bearer token) and scopes all
queries by `userId`; all inputs validated with Zod (shared schemas from
`packages/api-client`); the `pickerUri` is never embedded in an iframe (Google forbids it);
the Clerk webhook endpoint verifies the Svix signature using `CLERK_WEBHOOK_SIGNING_SECRET`.

---

## Prisma schema (original draft — the live schema is `apps/web/prisma/schema.prisma`)

**Prisma is live.** This block is the original Phase 2 draft, kept for the reasoning
behind the model shapes; it is not what runs. Read the real file for anything you intend
to rely on. It has drifted in four ways:

1. **`Wardrobe` was added.** It holds the Drive folder id, and everything hangs off
   `wardrobeId` rather than `userId`.
2. **`User` survived** rather than being dropped in favour of Clerk alone — it holds the
   Google refresh token, scopes, and connection timestamp.
3. **`imageUrl` + `imagePublicId` became `imageFileId`**, a Drive file id resolved to a
   proxied URL on read.
4. **`Look` was added** in Phase 5, and enums are plain `String` columns in the live
   schema rather than Prisma enums.

An earlier edit labelled this block "no longer live" on the grounds that the whole
database had been replaced by a Drive `index.json`. That did not happen — see the
2026-09-15 correction above.

```prisma
enum ImageSource { manual google_photos }
enum ItemStatus  { DRAFT ACTIVE }

model User {
  id        String   @id @default(cuid())
  clerkId   String   @unique
  email     String   @unique
  name      String?
  image     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  clothingItems ClothingItem[]
  outfits       Outfit[]
  wearLogs      WearLog[]
}

model ClothingItem {
  id            String      @id @default(cuid())
  userId        String
  user          User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  name          String
  category      String
  subcategory   String?
  colour        String?     // picked from ITEM_COLOURS, or a custom name
  seasons       String[]    // any of Spring/Summer/Autumn/Winter; empty = any (was one `season`, 2026-12)
  occasion      String?
  brand         String?
  size          String?
  imageUrl      String
  imagePublicId String
  imageSource   ImageSource
  status        ItemStatus  @default(DRAFT)   // supports import-then-fill flow
  notes         String?
  isFavourite   Boolean     @default(false)
  createdAt     DateTime    @default(now())
  updatedAt     DateTime    @updatedAt
  outfitItems   OutfitItem[]
  @@index([userId])
}

model Outfit {
  id            String   @id @default(cuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  name          String
  occasion      String?
  season        String?
  notes         String?
  tags          String[]
  coverImageUrl String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  items         OutfitItem[]
  wearLogs      WearLog[]
  @@index([userId])
}

model OutfitItem {
  id             String  @id @default(cuid())
  outfitId       String
  outfit         Outfit  @relation(fields: [outfitId], references: [id], onDelete: Cascade)
  clothingItemId String
  clothingItem   ClothingItem @relation(fields: [clothingItemId], references: [id], onDelete: Cascade)
  positionX Float @default(0)
  positionY Float @default(0)
  scale     Float @default(1)
  rotation  Float @default(0)
  zIndex    Int   @default(0)
  @@index([outfitId])
}

model WearLog {
  id       String   @id @default(cuid())
  userId   String
  user     User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  outfitId String
  outfit   Outfit   @relation(fields: [outfitId], references: [id], onDelete: Cascade)
  wornAt   DateTime @default(now())
  notes    String?
  @@index([userId])
}
```

`onDelete: Cascade` on every foreign key means deleting a `User` row cascades to all
their `ClothingItem`/`Outfit`/`OutfitItem`/`WearLog` rows automatically **at the database
level** — the remaining application-level responsibility is to actually delete the
`User` row when Clerk reports the account is gone, which is why the `user.deleted`
webhook handler (Phase 2) matters: Clerk deleting its own account record does not touch
this database at all unless that webhook is wired up.

---

## Environment variables

```bash
# Clerk (app login) — shared Clerk application, two SDKs
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=    # pk_test_... (apps/web, @clerk/nextjs)
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=    # same pk_test_... value (apps/mobile, @clerk/clerk-expo)
CLERK_SECRET_KEY=                     # sk_test_... (server-side only, apps/web)
CLERK_WEBHOOK_SIGNING_SECRET=         # whsec_... — verifies Svix signature on api/webhooks/clerk

# Database (Neon) — apps/web only, never shipped to apps/mobile
DATABASE_URL=              # the only DB URL the schema reads; lives in .env, not
                           #   .env.local, so the Prisma CLI can see it
# DIRECT_URL is NOT in schema.prisma — the datasource declares `url` only. The README
# still asks for it; it is unused by Prisma as things stand.

# Google (one OAuth app, apps/web only) — Drive storage, plus the Photos picker
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_OAUTH_REDIRECT_URI=      # http://localhost:3000/api/auth/google/callback (+ prod)
NEXT_PUBLIC_GOOGLE_CLIENT_ID=   # client-side; also the flag that enables the Photos picker
NEXT_PUBLIC_APP_URL=            # used to build the OAuth redirect when the explicit one is unset

# Cloudinary is gone. CLOUDINARY_* may linger in .env.local from before the Drive pivot,
# but nothing reads it. IMPORT_COOKIE_SECRET is likewise unused — the Drive refresh token
# is stored on the users row, not in a cookie.

# Cross-app wiring
EXPO_PUBLIC_API_BASE_URL=   # deployed apps/web URL that apps/mobile calls, e.g. https://wardrobe-whimsy.vercel.app
EXPO_PUBLIC_APP_SCHEME=     # wardrobewhimsy — custom scheme for the Google-import deep-link return
```

Callback/redirect URLs to register:
- Clerk Dashboard → Allowed redirect URLs: `http://localhost:3000` (+ Vercel URL) for web;
  `wardrobewhimsy://` scheme registered for mobile per `@clerk/clerk-expo` setup.
- Google OAuth Authorized redirect URI: value of `GOOGLE_OAUTH_REDIRECT_URI` (+ Vercel URL).
- Google Cloud project: enable **Photos Picker API**; configure OAuth consent screen with
  the single picker scope; add test users while unverified; publish a hosted privacy
  policy and submit for OAuth verification before relying on this for anyone besides
  test-user accounts.
- Expo `app.config.ts`: register the `wardrobewhimsy` URL scheme and the camera/photo
  library permission strings.

---

## Phased implementation plan

**Phase 1 — Web foundation**
Next.js (App Router) + TS + Tailwind + shadcn/ui setup; app shell (sidebar desktop /
bottom nav mobile-web); landing page; Clerk sign-in/sign-up (`@clerk/nextjs`); middleware
protecting the authenticated route group — unauthenticated users are redirected to
`/sign-in`. Monorepo scaffolding (pnpm workspaces + Turborepo, `packages/design-tokens`,
`packages/api-client`, `packages/config`).

**Phase 2 — Data + manual upload (backend + web)**
Prisma + Neon; `prisma.ts` singleton; Clerk↔`User` sync via webhook — **both**
`user.created` (create/find User) **and** `user.deleted` (delete User, cascades via
Prisma `onDelete: Cascade`) — with Svix signature verification using
`CLERK_WEBHOOK_SIGNING_SECRET`; wardrobe CRUD as Route Handlers + Zod (schemas live in
`packages/api-client` so mobile can reuse them); signed Cloudinary upload flow
(`api/cloudinary/sign`); `ClothingItem` DRAFT→ACTIVE flow; wardrobe grid + empty state;
item detail/edit. This phase is also where cross-origin API auth is set up (Clerk
backend SDK verifying a Bearer token from `apps/mobile`, in addition to standard web
session auth), even though `apps/mobile` doesn't exist yet — so Phase 3b isn't blocked
on backend rework later.

**Phase 3 — Google Photos import (web)**
`lib/google-photos.ts` service module; on-demand Google OAuth (picker scope only, with
CSRF `state`); picker session create/poll/list/delete API routes; download picked
bytes → Cloudinary (image items only — video media items from the Picker are filtered
out and reported to the user, not silently imported); create DRAFT items with
`imageSource = google_photos`; import UI (source cards, loading/error states, draft
cards, multi-photo support, friendly microcopy). Submit the Google Cloud project for
OAuth verification around this phase (needs the privacy policy live).

> **Hidden from the UI since 2026-11-26.** The Photos Picker scope has not passed
> Google's OAuth verification, so importing shows an "unverified app" warning. The
> "Google Photos" source card is gone from item and Look uploads (and the landing page
> no longer mentions it); only "Upload from device" shows. The import code is all still
> there. To bring it back, set `SHOW_GOOGLE_PHOTOS_IMPORT` to `true` in
> `components/wardrobe/photo-source-selector.tsx` once verification is through, and
> restore the line on the landing page.

**Phase 3b — Mobile app bootstrap**
Expo app scaffolding, NativeWind v4 configured against `packages/design-tokens`; Clerk
Expo sign-in/sign-up sharing the same Clerk users as web; thin API client
(`packages/api-client` + Bearer-token fetch wrapper) wired to `EXPO_PUBLIC_API_BASE_URL`;
wardrobe list/detail, manual upload (`expo-image-picker` for camera + library, signed
Cloudinary upload), and the Google Photos import handoff (in-app browser → deep link
back into the app) reusing Phase 3's backend as-is.

**Phase 4 — Outfits** — Outfit CRUD + gallery (web + mobile, both against the shared API).
**Phase 5 — Collage builder (web-first)** — drag/scale/rotate/layer canvas on web using
pointer events (a library such as `react-moveable`/`@dnd-kit` or a canvas approach like
`react-konva`, chosen once the interaction is prototyped), persisting `OutfitItem`
layout; works with mouse and touch (pointer events cover both) on web. **Native collage
editing on mobile is a stretch goal for a later phase** — the mobile app shows outfit
collages read-only (rendered from the same `OutfitItem` data) until/unless a native
gesture-based editor (Reanimated + Gesture Handler) is built; this is an explicit,
deliberate scope cut rather than a gap, given the mobile app's goal is breadth of core
flows, not full parity. *(Since built: see Phase 3b in the progress tracker.)*
**Phase 6 — Dashboard** — wear logs + stats (web + mobile).
**Phase 7 — Suggestions** — AI outfit-suggestion service placeholder + interface,
consumed by both clients.
**Phase 8 — Polish** — Storybook (web components), unit tests (Vitest, for
`packages/api-client` schemas and service logic like `google-photos.ts`), Playwright
(web E2E) + Detox (native E2E, core flows only given the reduced mobile scope), CI
(lint/typecheck/test on PR), basic error monitoring (e.g. Sentry), README, app-store
readiness (privacy policy, icons, screenshots, Play Data Safety form) + EAS Build
submission and Vercel web deployment.

**Phase 6 — Collage builder** *(specced 2026-09-20; GitHub issue #6)*

> Numbering here follows the GitHub issues, where Phase 5 is Looks (#14) and Phase 9 is
> Polish (#9). The inline Phase 5–8 numbering above predates the Looks phase and is
> one behind the issue tracker.

The collage is what makes an Outfit visual rather than a list: the user drags item
photos onto a stage, scales, rotates and layers them, and that arrangement *is* the
outfit's picture. It satisfies FR-5.1 – FR-5.5.

The `OutfitItem` model already carries `positionX`, `positionY`, `scale`, `rotation`
and `zIndex`, and reads are already ordered by `zIndex`, so **no migration is needed**.

### Rendering approach — DOM, not canvas

Items are absolutely-positioned DOM nodes with CSS transforms, driven by pointer
events. Canvas (`react-konva`) was considered and rejected:

- **Accessibility.** `PLANNING_REVIEW.md` flags that FR-5 has no keyboard alternative
  to drag-and-drop, which WCAG 2.1.1 expects. DOM nodes are focusable, so arrow-key
  control comes almost free; a canvas would need an entire parallel control surface.
- **Design system fit.** `CollageChip` is already specced as a DOM component with
  44×44px handles.
- **Reuse.** Item photos keep using `next/image` against the existing
  `/api/drive/image/[fileId]` proxy. A canvas would need CORS headers added to it.

Pointer events cover mouse and touch with one code path, which is what FR-5.5 asks for.

### Coordinate model

`positionX`/`positionY` are stored **normalised, 0–1**, as fractions of the stage's
width and height; `scale` is relative to a base item size rather than in pixels. A
layout therefore renders identically on a 360px phone and a 1400px desktop, which
NFR-4.1 requires, and the same numbers will drive the mobile app's read-only render
later. Every existing row is `0`, so there is nothing to convert.

### Layout persistence is a prerequisite, not a side effect

`updateOutfit()` currently deletes every `OutfitItem` and recreates it at
`positionX: 0, scale: 1, rotation: 0` whenever `itemIds` is present — and the edit
form sends `itemIds` on every save. As things stand, renaming an outfit would wipe its
collage. Before any canvas work:

- `updateOutfit()` **reconciles** instead of destroying: rows for items that are still
  selected are left alone (layout preserved), removed items are deleted, newly added
  items are created with a staggered initial placement rather than all stacking at the
  origin.
- A separate `updateOutfitLayout()` writes only the five layout fields and never
  touches item membership.

### Cover images (FR-5.4)

The gallery renders the **saved layout live**, scaled down, rather than storing a
rasterised snapshot. The cover can never drift from the arrangement. This replaces
today's "cover = the first item's photo" behaviour, and the gallery stops reading
`coverImageFileId`.

**Revised 2026-10-24:** each outfit now *also* gets a picture in the user's Drive, so
outfits can be browsed there. The browser renders the collage (white background) after
the outfit is created, edited, or its layout saved, posts it to
`POST /api/outfits/[id]/picture`, and that becomes `coverImageFileId`; the previous
picture is deleted, unless an item or look still uses that file (outfits from before
this change point at an item photo). Deleting an outfit deletes its picture. The app
still draws thumbnails live. The Drive picture goes stale when an item is deleted or
its photo replaced, until the outfit is next saved — the server cannot re-render it.

### Scope

- **API:** `PATCH /api/outfits/[id]/layout` (wardrobeId-scoped like every other route),
  with its Zod schema in `packages/api-client` so mobile can reuse it.
- **Pages:** `/outfits/[id]/collage` — a dedicated full-bleed stage. A collage needs the
  screen space and has its own save action, so it is not a tab on the metadata form.
- **Components:** `CollageCanvas` (stage, layout state, dirty tracking, save),
  `CollageItem` (the design system's `CollageChip` — drag, 44×44px rotate and scale
  handles, `touch-action: none`), `CollagePreview` (read-only scaled render used by
  `OutfitCard`), plus a layer toolbar (bring forward / send back / reset / remove).
- **Keyboard parity:** items are focusable; arrows nudge, `Shift`+arrows scale,
  `[`/`]` rotate, `PageUp`/`PageDown` change layer, with an `aria-live` region
  announcing each change. This closes the WCAG gap recorded in `PLANNING_REVIEW.md`.

### Notes / open questions for later

- Items without background removal render as rectangles, so collages look right mainly
  for cut-out photos. That is the existing background-removal feature doing the work,
  not something this phase adds.
- Mobile read-only rendering is in issue #6's scope list but `apps/mobile` does not
  exist yet (#3b). Normalised coordinates and the shared Zod schema are what make it
  cheap to add once it does.
- Snapping, alignment guides and multi-select are deliberate non-goals for a first cut.

**Phase 10 — Colour Combos** *(added 2026-09-14; built 2026-10-25)*

> **As built, part 1** — combos, the colour picker and outfit linking. Where it differs
> from the spec below: combos are scoped by `wardrobeId` like every other table, not
> `userId`; `source` is a plain string, matching the other "enum" columns; a colour
> sampled from a photo keeps only the colour, so `sourceImageId`/`sampleX`/`sampleY` were
> dropped and there is nothing in Drive to clean up; demo mode no longer exists. Outfit
> links are edited from either end — the combo form, or `PUT /api/outfits/[id]/colour-combos`
> from the outfit page. Part 2, the photo sampler, reads a photo chosen from the device
> in the browser only — Google Photos is not offered, since importing from it goes through
> Drive — and averages a 5×5 square around the tap (`lib/colour-sampling.ts`).

A **Colour Combo** is a named palette the user builds by hand — "green, yellow, purple" —
and then links outfits to. It's a sibling tab to Looks: its own top-level page, its own
gallery, independent of any single outfit.

Each colour in a combo comes from one of two sources:

1. **Colour picker** — the user picks a hex value directly.
2. **Image sample** — the user uploads a photo (via the same `PhotoSourceSelector` used by
   wardrobe/Looks), taps a point on it, and the app samples that pixel's colour. The
   resulting hex is what's stored; keeping the source image is optional, and if kept it
   goes to the user's Drive like every other photo.

Either way the stored value is a hex string, so rendering a combo is just swatches.

The name is **optional** — an unnamed combo falls back to something derived, e.g. its
swatch count or nearest colour names, so the user is never blocked on naming it.

Outfits link to combos **many-to-many**: one combo can be worn as several outfits, and one
outfit can belong to more than one combo.

### Data model

```prisma
enum ColourSource { picker image }

model ColourCombo {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  name      String?                              // optional — user may leave it unnamed
  notes     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  swatches  ColourSwatch[]
  outfits   OutfitColourCombo[]

  @@index([userId])
}

model ColourSwatch {
  id            String       @id @default(cuid())
  comboId       String
  combo         ColourCombo  @relation(fields: [comboId], references: [id], onDelete: Cascade)
  hex           String                           // "#4F7942" — always present
  label         String?                          // optional user label, e.g. "moss"
  source        ColourSource
  sourceImageId String?                          // Drive file id, only when source = image
  sampleX       Float?                           // 0–1 normalised tap point on that image
  sampleY       Float?
  order         Int          @default(0)

  @@index([comboId])
}

model OutfitColourCombo {
  outfitId String
  outfit   Outfit      @relation(fields: [outfitId], references: [id], onDelete: Cascade)
  comboId  String
  combo    ColourCombo @relation(fields: [comboId], references: [id], onDelete: Cascade)

  @@id([outfitId, comboId])
  @@index([comboId])
}
```

### Scope

- **API:** `/api/colour-combos` (GET list, POST create), `/api/colour-combos/[id]`
  (GET, PATCH, DELETE); outfit links managed as part of the combo PATCH payload.
- **Pages:** `/colour-combos` gallery, `/colour-combos/new`, `/colour-combos/[id]`
  detail/edit (swatch strip + linked-outfit grid).
- **Components:** `ColourComboCard` (the swatch strip as the card's whole visual),
  `EmptyColourCombos`, `ColourComboForm`, `SwatchEditor` (add/remove/reorder),
  `ColourPickerInput`, `ImageColourSampler` (canvas tap-to-sample), `OutfitLinkPicker`.
- **Wardrobe-wide:** outfit detail page shows the combos an outfit belongs to and can
  link/unlink from there too, so the relationship is editable from both ends.
- **Demo mode:** seed 2–3 demo combos in `lib/demo.ts`.
- **Drive cleanup:** delete any sampled source images on combo delete, as Looks does.

### Notes / open questions for later

- Sampling should average a small radius (e.g. 5×5 px) rather than a single pixel —
  one pixel on a photo is noisy and often picks up compression artefacts.
- `ClothingItem` already has a `colour` field, so a "suggest a combo from this outfit"
  action is a cheap follow-on once combos exist — and pairs naturally with Phase 8's
  AI suggestions (find outfits matching a saved palette).
- Reordering swatches is a nice-to-have; `order` is in the schema so the UI can add
  drag-to-reorder without a migration.

**Phase 11 — Trips** *(specced 2026-11-26; GitHub issue #43)*

> **As built, 11b (2026-11-27).** Follows the spec below. Details worth knowing:
> `TripNotFoundError` lives in `lib/wardrobe-db.ts` (re-exported from `lib/trips.ts`)
> because `createOutfit` takes an optional `tripId`; outfits on a trip are ordered by
> creation date, which is the order the over-limit check uses; an over-limit group names
> each extra item and the outfit that brought it; `/trips/[id]/edit` is the form, and the
> trip page itself is the packing list. Trip "today" is the server's UTC date.

A **Trip** — "Italy 2026" — is a packing plan. The user adds outfits to it, and the trip
page turns those outfits into a packing list: every item they use, grouped by type, with
a count of how many of the trip's outfits each item appears in. The point is to pack less:
five tops that each go with several bottoms beat nine tops that each go with one. Per-group
limits ("Tops: 5") warn when an outfit pushes the list over, and items used by only one
outfit are flagged as the first to cut.

Decisions (settled 2026-11-26):

- **Trips link existing outfits, many-to-many** — the `OutfitColourCombo` pattern. One
  outfit can be in several trips. An outfit made from inside a trip is an ordinary outfit,
  already linked, so wear logs, Looks and collages need no changes.
- **Optional dates, outfits as a pool** — no day-by-day assignment. With dates set, the
  page shows "8 days · 6 outfits planned". A day planner can come later.
- **Counts plus optional soft limits** — every group can have a limit; going over shows a
  warning naming the outfit that added the extra item. Nothing is blocked.
- **Loose items allowed** — swimwear, pyjamas or a rain jacket can be added to a trip
  without being in an outfit. They appear in the packing list, count towards limits, and
  are labelled "not in any outfit yet".
- **Packed checklist** — every item has a packed tick; the header shows "Packed 11 / 14".
  An item that was ticked and then lost its last outfit **stays** on the list, labelled
  "packed, but no longer in any outfit", so it does not vanish while it is in the case.
- **Status comes from the dates, not a column** — Upcoming (start in the future, or no
  dates), Now (today within the dates), Past (end before today). During and after the trip,
  each outfit shows whether it was worn within the dates, and a past trip shows a recap:
  "Wore 7 of 9 outfits · packed but never worn: black cami". Built from existing wear logs
  and Looks; nothing new is recorded, and wears are never logged automatically.
- **Web first, API built for mobile** — the packing list is computed server-side and
  returned by the API, so the phone app renders it without redoing the maths. A native
  checklist screen is added to Phase 3b's to-do list.

### Packing groups — one map, shared with the suggester

Categories are plain strings, and `lib/suggestions/rule-based.ts` already sorts them into
slots. That map moves next to `CATEGORIES` in `packages/api-client` as `CATEGORY_GROUPS`,
and both the suggester and Trips import it, so adding a category means editing one place.

| Group | Categories | Counts as an outfit base? |
|---|---|---|
| Tops | Tops, Long Sleeve Shirts, Bodysuits, Sweaters, Sweatshirts | yes |
| Bottoms | Jeans, Pants, Sweatpants, Shorts, Skirts | yes |
| Dresses & one-pieces | Dresses, Jumpsuits, Rompers, Overalls, Suits | yes |
| Layers | Jackets, Coats, Blazers, Cardigans, Shrugs, Vests | no |
| Shoes | Footwear | no |
| Accessories | Bags, Jewelry, Scarves, Hats, Belts, Glasses, Hair Accessories, Other Accessories | no |
| Other | anything not listed above (Swimwear, Underwear, …) | no |

The headline reads "5 tops + 3 bottoms + 1 dress → 9 outfits planned". That is the
**planned** count, not every possible combination; a "could make up to 15" hint belongs
with 11c.

### Data model

```prisma
model Trip {
  id         String    @id @default(cuid())
  wardrobeId String
  name       String                     // "Italy 2026"
  notes      String?
  startDate  DateTime?                  // midnight UTC, like wornAt — both or neither
  endDate    DateTime?
  limits     Json?                      // { "top": 5, "bottom": 3, "shoes": 2 } — Zod-validated
  createdAt  DateTime  @default(now())
  updatedAt  DateTime  @updatedAt

  wardrobe Wardrobe     @relation(fields: [wardrobeId], references: [id], onDelete: Cascade)
  outfits  TripOutfit[]
  items    TripItem[]

  @@index([wardrobeId])
  @@map("trips")
}

model TripOutfit {
  tripId   String
  outfitId String

  trip   Trip   @relation(fields: [tripId], references: [id], onDelete: Cascade)
  outfit Outfit @relation(fields: [outfitId], references: [id], onDelete: Cascade)

  @@id([tripId, outfitId])
  @@index([outfitId])
  @@map("trip_outfits")
}

/// Per-trip state for one item. A row exists only when the item was added loose or
/// has been ticked as packed — items that only come from outfits need no row until
/// then. A row with isLoose = false and packedAt = null is deleted, not kept.
model TripItem {
  tripId         String
  clothingItemId String
  isLoose        Boolean   @default(false)
  packedAt       DateTime?

  trip         Trip         @relation(fields: [tripId], references: [id], onDelete: Cascade)
  clothingItem ClothingItem @relation(fields: [clothingItemId], references: [id], onDelete: Cascade)

  @@id([tripId, clothingItemId])
  @@index([clothingItemId])
  @@map("trip_items")
}
```

Applied with `prisma db push`, to local **and** prod (prod is a separate database).
Deleting an outfit drops it from its trips; items ticked from it survive through their
`TripItem` row. Deleting a clothing item removes it from every trip.

### The packing list — one pure function

`lib/trips/packing-list.ts` exports `buildPackingList(outfits, tripItems, limits)`: no
database, no dates, so it is cheap to unit-test. It returns, per group, the items with
their outfit count, packed state and flags (`weakLink` when in exactly one outfit,
`orphanedPacked` when packed but in none, `loose`), the group total against its limit,
and for an over-limit group the outfit(s) that introduced the extra items. The headline
outfit count comes from the same call.

"Worn during the trip" reuses the one-wear-per-outfit-per-day rule in `lib/wears.ts`
(wear logs and linked Looks both count), filtered to the trip's outfits and dates — a new
export there, not a second copy of the rule. Loose items have no wear data, so the recap
says nothing about them.

### Scope

**11a — Scrollable bottom nav** (own PR, first)

The bottom nav already has seven slots (six tabs plus the account button), and Trips
makes eight. Rather than drop a tab:

- Tabs get a fixed width (~72px) and the row scrolls sideways with snap, scrollbar hidden.
- The account button is pinned on the right, outside the scrolling part.
- A fade on the right edge shows there is more.
- The active tab is scrolled into view on load.
- New order: Dashboard, Wardrobe, Outfits, Trips, Looks, Colours, Settings. The desktop
  sidebar shows all of them as before.

**11b — Trips core**

- **API:** `/api/trips` (GET list, POST create), `/api/trips/[id]` (GET with the computed
  packing list, PATCH, DELETE), `PUT /api/trips/[id]/outfits` (`{ outfitIds }`),
  `PUT /api/trips/[id]/items/[itemId]` (`{ isLoose?, packed? }`). Zod schemas in
  `packages/api-client` so mobile reuses them.
- **Pages:** `/trips` gallery (grouped Now / Upcoming / Past), `/trips/new`,
  `/trips/[id]` — outfits strip, packing list, recap when past.
- **Components:** `TripCard`, `EmptyTrips`, `TripForm` (name, dates, notes, limits),
  `TripOutfitPicker`, `PackingList`, `PackingGroup` (header with "5 / 5" and over-limit
  warning), `PackingItemRow` (tick, count, flags), `LooseItemPicker`, `TripRecap`.
- **New outfit from a trip:** "New outfit" on the trip page opens the existing outfit
  builder with the trip pre-selected, like "Add a look" from an outfit (PR #41).
- **Outfit page:** shows the trips an outfit is in and can link/unlink, as it does for
  colour combos.
- **Tests:** Vitest for `buildPackingList` (counts, limits, weak links, orphaned packed
  items, loose items, one-pieces) and the trip-dates wear filter.

**11c — "Suggest outfits from what I'm packing"** (later)

Runs `OutfitSuggester` with the candidate pool limited to the trip's items (outfit items
plus loose items). A kept suggestion is saved as a normal outfit linked to the trip. This
is also where "these 8 items could make up to 15 outfits" belongs.

> **As built (2026-11-27).** A "Mix and match" panel on the trip page (hidden once the trip
> is over) calls `POST /api/trips/[id]/suggestions`. The suggester is asked for 20 and
> `newCombinations()` keeps the first 3 whose top + bottom (or one-piece) aren't already
> together in one of the trip's outfits — new shoes on an old pairing don't count as new.
> The panel says how many outfits the list could make (tops × bottoms + one-pieces) against
> how many are planned. "Add to trip" saves the suggestion as an outfit already on the trip.

### Notes / open questions for later

- Outfits made only for a trip sit in the main Outfits gallery. If that gets cluttered,
  add a "show trip-only outfits" filter there — no schema change needed.
- A day-by-day planner (outfits per day) can be layered on with a `day` column on
  `TripOutfit` without changing anything else.
- The mobile checklist screen (tick items while packing) is the most phone-shaped part
  of the app; it is on Phase 3b's list and needs only the 11b API.

### Storybook stories (Phase 8, web components built earlier)
Add-item source selection, image upload, Google Photos import card/button, import loading
state, import error state, draft item card, clothing item card, empty wardrobe.

### Test coverage (Phase 8)
- **Vitest (unit):** Zod schemas in `packages/api-client`; `lib/google-photos.ts` and
  `lib/cloudinary.ts` logic in isolation (no browser/server needed).
- **Playwright (web E2E):** Wardrobe page loads; Add-item page renders both source options; manual
  upload with mocked Cloudinary; **Google Photos import fully mocked**; protected routes
  redirect when unauthenticated.
- **Detox (native E2E, mobile):** Core happy paths — sign-in, add item (manual + Google
  Photos handoff), view outfit; auth guard redirects to sign-in screen when signed out.

---

**Phase 12 — Premium features** *(researched 2026-12-17; proposed, nothing decided yet)*

The full research, with sources, is in
[docs/research/premium-features-2026-12.md](docs/research/premium-features-2026-12.md).
It looked at the founders' three ideas, at competitors' pricing, and at the privacy and
Play Store rules. None of it is legal advice.

### Verdicts on the three ideas
- **Shared wardrobes between partners: build, and keep it free.** It brings the second
  partner in and keeps both using the app. Couple outfits need it first.
- **AI couple outfits from both wardrobes: the premium headline.** No wardrobe app was
  found doing this from two real closets. It costs about $0.002 per suggestion on a cheap
  model, because only text about the clothes is sent, never the photos.
- **"AI that trains on my photos and shows me in the outfit": drop the training, park the
  try-on.** Current models work from one photo, so per-user training isn't needed. Try-on
  costs $0.03–$0.23 a picture, Alta gives it away free, and it carries the heaviest legal
  load (POPIA section 57, Illinois BIPA, EU AI labelling since 2 Aug 2026).

### Proposed free vs premium split
- **Free:** everything the app does today, partner linking, AI auto-tagging at upload
  (issue #10), 3 AI couple outfits a month, shareable outfit cards.
- **Premium "Duo" plan, one subscription for both linked partners:** AI suggestions with a
  stylist's reason, AI couple outfits, an event planner (weddings, family photos), insights
  (cost-per-wear trends, declutter prompts), weather-aware packing. About US$6.99 a month
  or US$49.99 a year. The South African price (roughly R50–R75 a month or R360–R540 a year,
  an estimate) is set by hand in Play. Trial of about a month.
- **Paid credits, later and only after a lawyer's review:** virtual try-on.

### Steps, in order
| # | What | Free or premium | Blocked by |
|---|---|---|---|
| 1 | Decide: no per-user AI training; no-training models if try-on ever happens | Decision | — |
| 2 | Decide: keep the `drive.file` scope only; never ask for full Drive access, which needs a yearly paid audit | Decision | — |
| 3 | Partner linking: invite code, view-only, hide items, revoke any time, partner photos served through `/api/drive/image` with a partner check, wear logs hidden by default, in-app consent | Free | Privacy policy update |
| 4 | Rules + cheap AI suggestions: describe items once at upload (with issue #10), the AI picks item IDs, the server checks them and falls back to the rules, the AI company is swappable, thumbs-down/report on every AI result | Auto-tagging free, AI suggestions premium | Choose an AI company and sign its DPA; in-app AI consent; quality test on our own wardrobes |
| 5 | AI couple outfits: shared accent, same palette, tonal, contrast, twinning; same formality, one bold pattern at most | Premium, 3 free a month | 3, 4 |
| 6 | Play Store groundwork already planned: in-app account deletion, a deletion page reachable signed out, Data safety form, production Clerk and domain | Free | Money for the account and domain (paused) |
| 7 | Decide the developer account before charging: a personal account shows the full payments address publicly. Use a business address or an organisation account. Confirm South Africa payouts | Decision | 6 |
| 8 | Billing: Play Billing in the app, Stripe or Paddle on the web, RevenueCat to join them per user, grace period and account hold on, no web-price links in the app outside the US | — | 6, 7 |
| 9 | Launch the Duo plan | Premium | 5, 8 |
| 10 | Recruit six couples as the Play closed testers, to test linking and couple outfits before charging | — | 6 |
| 11 | Event planner, insights, weather-aware packing; shareable couple-look cards | Planner/insights/packing premium, cards free | 4 for the planner |
| 12 | Virtual try-on: parked. If revisited: credits, the user's own in-app photo, 18+, no swimwear or underwear, AI label, report button, short data retention | Premium credits | Lawyer review (POPIA s57, BIPA, DPIA, EU AI Act); quality test on our Looks photos |

Points to check before relying on them: whether a web purchase may unlock the Android app
(ask Play support), whether South Africa is a supported Play merchant country, and the
current closed-test rule for new personal accounts.

---

## Verification (per phase, when implemented)

- **Phase 1:** `next dev`; `/` renders; navigating to `/(app)` while signed out redirects
  to `/sign-in`; after sign-in the app shell renders; sign-out clears the session.
- **Phase 2:** `prisma migrate dev` succeeds against Neon; create/edit/delete a clothing
  item; confirm rows are scoped to the logged-in user; manual image appears from
  Cloudinary; deleting a Clerk test user removes their rows via the `user.deleted`
  webhook; a forged webhook payload (bad Svix signature) is rejected.
- **Phase 3:** trigger import; complete Google picker in a new tab; confirm bytes land in
  Cloudinary and DRAFT items appear with `imageSource = google_photos`; confirm the Google
  token is not persisted and the picker session is deleted; confirm a selected video is
  filtered out with a clear message instead of silently failing.
- **Phase 3b:** `npx expo start`; sign in on mobile with the same account used on web and
  confirm the same wardrobe data appears; trigger Google Photos import from mobile and
  confirm the in-app browser → deep-link return flow produces the same draft items as web.
- **Cross-cutting:** Playwright suite green; Vitest suite green; Storybook builds; second
  user cannot see the first user's items (authorization check), on both clients.

---

## CV goal

> "Designed and built Wardrobe Whimsy, a wardrobe management and outfit collage product
> shipped as a Next.js web app (TypeScript, Tailwind, shadcn/ui) and a companion Expo
> (React Native) mobile app, sharing one Prisma/PostgreSQL backend exposed as an
> authenticated API. Implemented Clerk-based auth shared across both clients, manual and
> Google Photos Picker API image imports, signed Cloudinary uploads, gesture-driven
> outfit collage creation, outfit tracking, a monorepo build (pnpm + Turborepo) with a
> shared design-token and API-client package, and a testing stack spanning Vitest,
> Playwright, and Detox."

---

## Progress tracker

- [x] Phase 1 — Web foundation (Next.js, Tailwind, shadcn/ui, app shell, landing, Clerk, monorepo scaffold)
- [x] Phase 2 — Data + manual upload — **reworked 2026-07-31**: photos moved from
      Cloudinary to the user's Drive. Metadata stayed in Postgres. The Clerk
      `user.deleted` webhook was removed, not reworked; `ensureDbUser()` upserts instead.
- [x] Phase 3 — Google Photos Picker import (web) — import pipeline unchanged, its
      upload target moved from Cloudinary to the user's Drive on 2026-07-31.
- [ ] Phase 3b — Mobile app bootstrap (Expo, Clerk Expo, shared API, manual upload + Google import handoff).
      GitHub issue #4. The phone app now does everything the website does, each part
      tested by hand on Android in Expo Go against the live site:
  - [x] Foundation: sign-in (email code), wardrobe list, item page — PRs #54, #55, #57
  - [x] Add items from the camera or gallery — PR #58
  - [x] Edit and delete items — PR #59
  - [x] Outfits, plus background removal (RMBG-1.4 in a hidden WebView) — PR #60
  - [x] Wear logging and trips, including the packing checklist — PR #61
  - [x] Looks — PR #62
  - [x] Dashboard and colour combos (sampling a colour from a photo) — PR #63
  - [x] Collage arranging (drag, pinch, twist, layers) — PR #64
  - [x] Installable Android app from EAS Build (preview APK and a production AAB
        profile), with the app's own icon; Google sign-in works there — PR #65
  - [x] Account button like the website's (Manage account, Sign out) — PR #66
  - [x] Faster photos: cheaper photo requests and small versions for lists — PR #67
  - [x] Download the APK from the website's `/android` page until the app is on Google
        Play. Builds are published as GitHub releases with
        `apps/mobile/scripts/publish-apk.sh <build id>` — PR #68
  - [x] Accessibility pass on the website and the phone (contrast, focus, labels,
        collage buttons, 44pt targets); the phone now uses the website's plum and teal — PR #69
  - [ ] Still to do: iOS testing, a production Clerk instance and Play Store listing
        before release, and the Google Photos handoff (waits on the Picker scope passing
        Google's verification, as on the website).
- [x] Phase 4 — Outfits — **reworked 2026-07-31**: outfit item photos moved to Drive.
      Outfit and wear-log rows stayed in Postgres.
- [x] Phase 5 — Looks (photo of yourself; optional outfit link) — GitHub issue #14.
      Merged 2026-09-20 via PR #23; the `looks` table is live in Neon.
- [x] Phase 5 — Collage builder (web-first; mobile read-only) — GitHub issue #6.
      Merged 2026-09-21 via PR #28: DOM + pointer events, normalised coordinates,
      live-rendered covers, PNG export. Outfit pictures in Drive added via PR #31.
      On the phone: read-only collages since PR #60, and a touch
      collage editor since PR #64. Saving there doesn't refresh the outfit's picture in
      Drive, which is drawn by the browser; the next save on the website does.
- [x] Phase 6 — Dashboard / wear logs / stats — GitHub issue #7. On the phone since
      PRs #61 (wear logs) and #63 (dashboard, through `GET /api/dashboard`). A Look linked to an outfit
      counts as a wear alongside "Wore it" logs, once per outfit per day.
- [x] Phase 7 — Outfit suggestions (rule-based — no AI model yet) — GitHub issue #8. `OutfitSuggester` in
      `apps/web/lib/suggestions/` is the contract; a rule-based stand-in fills slots by
      category, honours occasion/season, and prefers items not worn lately. A real
      model replaces the export in `lib/suggestions/index.ts`. Web only for now.
- [ ] Phase 8 — Storybook / Vitest / Detox + Playwright / CI / README / EAS Build + deploy
- [x] Phase 10 — Colour Combos (palette tab, picker + image sampling, outfits linked many-to-many).
      Part 1 (combos, picker, outfit links) merged 2026-10-25 via PR #38; part 2 (sample a
      colour from a photo on the device — 5×5 average, photo never uploaded) built 2026-10-25.
      On the phone since PR #63.
- [ ] Phase 11 — Trips (packing plans built from outfits; counts, soft limits, packed
      checklist, worn-during-trip recap). GitHub issue #43. Specced 2026-11-26.
  - [x] 11a — Scrollable bottom nav (Trips makes eight slots) — PR #46
  - [x] 11b — Trips core (schema, API, packing list, gallery + trip page) — PR #48, live 2026-11-27
  - [x] 11c — Suggest outfits from the trip's items ("Mix and match" on the trip page)
  - [x] Mobile: native packing checklist — PR #61
- [ ] Phase 12 — Premium features (proposed 2026-12-17, nothing decided yet). Verdicts, the
      free vs premium split and 12 steps are in the Phase 12 section above; research in
      `docs/research/premium-features-2026-12.md`.
