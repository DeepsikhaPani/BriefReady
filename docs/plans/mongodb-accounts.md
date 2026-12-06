# Plan: MongoDB storage with optional accounts

## Goal

Let people sign up so their projects follow them across devices and survive a cleared browser, without making an account a requirement. Guests keep today's experience: no sign-up, projects saved in the browser.

## Where things stand today

| Data | Stored in | Problem |
|---|---|---|
| Projects (requests, analyses, answers, history, snapshots) | `localStorage` in the browser | Lost when the browser data is cleared; not on other devices; about 5 MB limit |
| Client review links | Redis if `REDIS_URL` is set, otherwise server memory | Without Redis a restart loses every link; 14-day expiry |
| Rate limits, AI budget | Redis or memory | Fine as is |
| Gmail sending token | Encrypted HTTP-only cookie | Fine as is; unrelated to sign-in |

There is no user concept and no database. `next.config.ts` has `cacheComponents: true`, and the workspace is a client component, so auth is a matter of route handlers plus client-side calls.

## Principles

1. **An account is optional.** With no `MONGODB_URI` set, every sign-in control is hidden and the app behaves exactly as it does today. With it set, guests can still do everything; signing in adds sync.
2. **The browser stays the fast path.** `localStorage` remains the working copy for instant loads and offline edits. When signed in, changes also sync to MongoDB in the background.
3. **Nothing is lost on sign-in or sign-out.** Projects in the browser are offered for upload on first sign-in. On sign-out you choose to keep or clear the browser copy, which matters on shared computers.
4. **Every database read is scoped to the signed-in user**, through one server-only data access layer.

## Decisions made

1. **Auth: Better Auth** with its MongoDB adapter. Email and password for the first release; Google sign-in, magic links, email verification and password reset can be switched on later as plugins once an email provider exists. Telemetry is off.
2. **Hosting.** MongoDB Atlas (the free M0 tier is enough to start) for production, and a `mongo` container in `docker-compose` for local development. Both work as a standalone server, so Better Auth runs with `transaction: false`.
3. **Email provider: later.** Password reset, email verification and change-request emails all need one (Resend, Postmark or SES), so they stay in phase 6.

## Data model

Database `briefready`, using the official `mongodb` driver with no ORM. Documents are validated with zod at the API boundary.

| Collection | Owner | Fields | Indexes |
|---|---|---|---|
| `user`, `session`, `account`, `verification` | Better Auth | Its own schema. Passwords are hashed by Better Auth (scrypt) in `account`. | Created by Better Auth's adapter, plus a `session.expiresAt` TTL so expired sessions are swept |
| `projects` | BriefReady | `userId`, `projectId` (the project's existing UUID), `name`, `version` (integer), `updatedAt`, `data` (the whole `WorkspaceProject`) | `{ userId: 1, projectId: 1 }` unique, `{ userId: 1, updatedAt: -1 }` |
| `shareReviews` | BriefReady | `_id` = share token, `ownerId?`, `payload` (the `SharedReviewPayload`), `expiresAt` | `expiresAt` TTL, `ownerId` |

Notes:
- Projects keep their snapshots inside `data`. A project already has to fit in the browser's roughly 5 MB of local storage, far under MongoDB's 16 MB document limit, so splitting snapshots out isn't needed. Writes are capped at 4 MB.
- `projectId` is unique per user, not globally: two accounts used on one browser can both hold a copy of the same project.
- `version` gives optimistic concurrency: a write names the version it started from and gets a 409 if the server has moved on.
- Moving `shareReviews` to MongoDB fixes review links vanishing on restart. It applies to guests too. Redis stays for rate limiting only.
- BriefReady's indexes are created once per server process on first use, so there is no separate setup step. Better Auth creates its own.

## Server

Server-only modules:
- `src/lib/db/client.ts`: one cached `MongoClient` (kept on `globalThis` across dev reloads), `isDatabaseEnabled()`, and index creation.
- `src/lib/auth/server.ts`: the Better Auth instance, created lazily and only when `MONGODB_URI` is set; `getSessionUser(headers)`.
- `src/lib/db/projects.ts`: list, get, put with a version check, delete, import, export and delete-all. Every function takes the `userId`.

Better Auth settings: base path `/api/account/auth` (the existing `/api/auth/google` routes are the Gmail connection and stay as they are), email and password with a 10 character minimum, 30-day sessions refreshed daily, cookie prefix `briefready`, built-in rate limits tightened on sign-in and sign-up, `user.deleteUser` enabled with a hook that removes the user's projects and review links.

Route handlers:

| Route | Purpose |
|---|---|
| `/api/account/auth/*` | Better Auth: sign up, sign in, sign out, session, change password, update name, delete user |
| `GET /api/account/me` | `{ enabled }`, plus the signed-in user if there is one. The UI uses it to decide whether to show sign-in at all |
| `GET /api/account/export` | Download all of your data as JSON |
| `GET /api/projects` | Summaries: id, version, updatedAt |
| `GET`, `PUT`, `DELETE /api/projects/[id]` | Read, write or delete one project. `PUT` sends `baseVersion` and gets 409 with the server copy on a conflict |
| `POST /api/projects/import` | Upload projects from the browser on first sign-in |

The project routes check the `Origin` header on writes, take the `userId` only from the session, and return 404 when accounts are off. `/api/share` stores links in `shareReviews` when the database is enabled and records `ownerId` when the sharer is signed in.

## Client

- **Account state:** a small `useAccount()` hook that calls `/api/account/me` once. Sign-in, sign-up, sign-out, password and deletion calls go through the Better Auth React client.
- **Sync layer** (`src/lib/projects/sync.ts`):
  - When signed in, load the project list from the server and compare it with `localStorage`. Each project's last synced version and a fingerprint of its content are kept in the browser, so the sync can tell "changed here", "changed elsewhere", "deleted here" and "deleted elsewhere" apart. Volatile fields (last opened, last checked for client responses) are left out of the fingerprint.
  - Push each changed project about 2 seconds after the last edit. If offline, keep a retry queue that flushes when the tab is focused or comes back online.
  - On a 409 conflict, keep both versions: the server copy wins and your local edits are saved as "Project name (edited on this device)", with a toast that explains.
- **Save indicator:** the header's "Saved in this browser" becomes "Saved to your account", "Syncing…" or "Offline, will sync".
- **First sign-in:** "Move the 4 projects in this browser to your account?" with Move (the default) or Not now. Projects left behind stay in this browser only.
- **Sign-out:** "Keep a copy in this browser?" Keep, or Remove (the right choice on a shared computer).

## UI

- **Landing nav:** a quiet "Sign in" link next to "Open workspace". The privacy copy changes from "no account" to "no account needed; sign in to sync across devices".
- **Workspace header:** "Sign in to sync" for guests; an account menu (initial avatar, email, Account, Sign out) when signed in.
- **Optional nudge:** after a guest's first analysis, one dismissible line: "Your projects are saved in this browser only. Create a free account to keep them on every device." Once dismissed, it doesn't come back.
- **`/signin` and `/signup` pages:** email, password and name, with inline validation and a link between the two pages. After success they return to where you were.
- **`/account` page:** profile, change password, export data, delete account (type the email to confirm).
- **Data policy text** in the workspace and on the landing page is updated to describe the database, and only when it's enabled.

## Security

- Session cookie set by Better Auth: `httpOnly`, `secure` on HTTPS, `sameSite=lax`, 30 days, refreshed daily. The session token is random and the database lookup is by token.
- Better Auth checks the `Origin` of its own state-changing requests against `trustedOrigins` (`NEXT_PUBLIC_APP_URL`). The project routes do the same check.
- Rate limits: Better Auth's limiter, tightened to 5 sign-in and 5 sign-up attempts per minute per IP.
- Passwords: 10 to 128 characters, no composition rules. Sign-in failures always say the email or password is incorrect.
- Project writes are size-capped (4 MB) and shape-checked with zod. The `userId` always comes from the session and never from the request body.
- `MONGODB_URI` and `BETTER_AUTH_SECRET` are server-only. In production the app refuses to enable accounts without `BETTER_AUTH_SECRET`. The CSP doesn't change, because everything goes through same-origin API routes.
- Logs never include passwords, tokens, emails or project text (this follows the existing `logger.ts` rules).

## Configuration

New entries in `.env.example`:

```
# --- Accounts and database (optional) ---
# Leave blank to run without accounts: projects stay in the browser only.
MONGODB_URI=
MONGODB_DB=briefready
# Signs session cookies. Required in production: generate with `openssl rand -base64 32`.
BETTER_AUTH_SECRET=
```

`docker-compose.dev.yml` gets a `mongo:8` service with a named volume. `docker-compose.yml` documents pointing `MONGODB_URI` at Atlas.

## Phases

1. **Foundation:** driver, `client.ts`, index creation, the Docker service, and a database check on `/api/health`.
2. **Accounts:** Better Auth and its route; `me`; the sign-in and sign-up pages; the header account menu.
3. **Project sync:** the projects API, the client sync layer, the first sign-in import, conflict handling, the sync indicator and the sign-out choice.
4. **Durable review links:** `shareReviews` in MongoDB with `ownerId`; Redis is no longer needed for links.
5. **Account management:** the `/account` page, data export, account deletion and updated privacy copy.
6. **Later (needs an email provider):** email verification, password reset, an email when a client requests changes, and Google sign-in.

Phases 1 to 3 give a usable release. Each phase ships on its own and leaves guest mode untouched.

## Testing

- **Unit tests (vitest):** the sync planner (every case: changed here, changed elsewhere, both, deleted on either side, never synced, kept local) and the fingerprint.
- **Integration tests:** API routes against a real MongoDB, either the Docker service or `mongodb-memory-server` as a dev dependency (decide which), covering:
  - one user can never read another user's project;
  - a 409 conflict;
  - account deletion leaves nothing behind.
- **Browser checks:**
  - guest flow unchanged with `MONGODB_URI` empty;
  - sign up, then import local projects;
  - edit on two tabs to trigger a conflict;
  - sign out and choose Remove;
  - a review link still works after a server restart.
