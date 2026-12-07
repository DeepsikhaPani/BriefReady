# Deployment plan: BriefReady on Vercel (frontend) and Render (backend)

The decisions:
- **Frontend:** Vercel serves the pages and forwards every `/api/*` request to the backend. Browsers only ever talk to the Vercel domain.
- **Backend:** Render, running the existing production `Dockerfile` as one always-on web service. It answers `/api/*` only when the request carries the shared proxy secret.
- **Database:** MongoDB Atlas.
- **Rate limits:** Render Key Value (Redis-compatible).
- **Google at launch:** sign-in only. Gmail send stays limited to test users until Google verifies the restricted scope.

## Architecture

```
Browser ──HTTPS──> Vercel (pages, region sin1)
                     │  src/proxy.ts rewrites /api/* and adds
                     │  x-briefready-proxy-secret + x-briefready-client-ip
                     ▼
                   Render web service (Docker, Node 22, next standalone, Singapore)
                     ├── MongoDB Atlas      accounts, synced projects, review links
                     ├── Render Key Value   rate limits, AI daily counter (shared)
                     ├── Gemini API         analysis, assistant, voice
                     ├── Google OAuth       sign-in
                     └── Resend             password reset and verification email
```

How the split works:
- The same codebase runs on both hosts. Which role it plays depends on env vars:
  - `BACKEND_URL` set → **frontend**. `src/proxy.ts` rewrites `/api/*` to that origin. Needs no database or API keys, only `PROXY_SHARED_SECRET`.
  - `FRONTEND_URL` set → **backend**. `/api/*` without a valid secret returns 404 (except `/api/health`). Page requests redirect (308) to the frontend.
  - Neither set → single server, as in local development.
- Because the browser sees one origin, the auth cookies, CSP and Google redirect URIs all use the Vercel domain. No CORS is needed.
- The backend trusts the client IP from `x-briefready-client-ip` only when the secret matches, so rate limits apply per real user, not per Vercel edge.
- API responses carry `Cache-Control: no-store`, and `vercel.json` turns off rewrite caching for `/api/*`.

Why one always-on backend instance:
- The rate limiter and the concurrent-analysis cap fall back to process memory when there's no Redis.
- Analysis calls can take more than 30 seconds.
- Render's free plan spins down when idle, which causes cold starts and drops in-memory state. Use **Starter or higher**.

## Phase 0: code changes before the first deploy

These are small changes, made on a branch and checked with `npm run build` and the Docker build.

1. **Pass the public URL into the Docker build.**
   - The problem:
     - `siteUrl()` feeds `layout.tsx` metadata, `robots.ts` and `sitemap.ts`, and those are rendered at build time.
     - The `Dockerfile` builder stage doesn't declare `ARG NEXT_PUBLIC_APP_URL`, so the build bakes in `http://localhost:3000`.
   - The fix: add `ARG NEXT_PUBLIC_APP_URL` and `ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL` before `RUN npm run build`. Render passes service env vars to Docker builds as build args.
2. **Gmail send behind a flag.**
   - Add `GMAIL_SEND_ENABLED` (default `false` in production).
   - When it's off:
     - `/api/auth/google` returns 503.
     - `/api/auth/google/status` reports the feature as unavailable.
     - The email composer hides "Connect Gmail" and keeps copy/mailto.
   - This keeps public users away from Google's "unverified app" screen.
3. **Add a `render.yaml` blueprint.** It contains the web service (docker, health check `/api/health`, plan Starter, region), the Key Value instance, and every env var with `sync: false` for secrets. Settings then live in the repo instead of only in the dashboard.
4. **Accept both the apex and `www` domains.** Better Auth `trustedOrigins` currently holds only `appUrl()`. Either redirect `www` to the apex at Render, which is preferred and needs no code, or add an optional `BETTER_AUTH_TRUSTED_ORIGINS` list.
5. **Add `/privacy` and `/terms` pages.** Neither exists yet, and Google requires both links before the consent screen can be published. The landing page's privacy section is a starting point for `/privacy`. Link both from the footer.
6. **Update `.env.example` and the README** with a short "Deploy to Render" section that points here.

## Phase 1: external accounts and services

| Service | Action | Output |
|---|---|---|
| MongoDB Atlas | Cluster in Mumbai (`ap-south-1`, already created), a DB user with a strong password, and allow Render's outbound IPs (Render dashboard → service → Connect → Outbound) | `MONGODB_URI` (`mongodb+srv://…`) |
| Render Key Value | Create it in the same region, with maxmemory policy `noeviction` | Internal `REDIS_URL` |
| Google Cloud | Create a **production** OAuth client (separate from dev) with origin `https://<domain>` and redirect `https://<domain>/api/account/auth/callback/google`. Consent screen scopes: `openid email profile` only. Add the domain, privacy policy URL and terms URL, then **Publish** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Resend | Verify the sending domain (DNS records) and create an API key | `RESEND_API_KEY`, `EMAIL_FROM` |
| Gemini | Create a production API key with a quota/budget alert in Google AI Studio or Cloud | `GEMINI_API_KEY` |
| Domain | Choose the domain (or start on `*.onrender.com`) | `NEXT_PUBLIC_APP_URL` |

## Phase 2: production secrets

Generate a fresh value for each one. Never reuse dev values.

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

`BETTER_AUTH_SECRET`, `RATE_LIMIT_HMAC_SECRET`, `TOKEN_ENCRYPTION_SECRET`, `HEALTH_TOKEN`

## Phase 3: create the Render backend

`<domain>` below is always the **Vercel** domain (custom domain, or `<project>.vercel.app` to start).

Env vars on the Render web service:

```
NODE_ENV=production
NEXT_PUBLIC_APP_URL=https://<domain>
BETTER_AUTH_URL=https://<domain>
FRONTEND_URL=https://<domain>
PROXY_SHARED_SECRET=…   (generated by the blueprint; copy it to Vercel)
BETTER_AUTH_SECRET=…
MONGODB_URI=…
MONGODB_DB=briefready
REDIS_URL=<Key Value internal URL>
RATE_LIMIT_HMAC_SECRET=…
TRUSTED_PROXY_HOPS=1
HEALTH_TOKEN=…
GEMINI_API_KEY=…
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_LIVE_MODEL=gemini-3.8-live
AI_ENABLED=true
AI_DAILY_REQUEST_LIMIT=200
GOOGLE_CLIENT_ID=…
GOOGLE_CLIENT_SECRET=…
GOOGLE_REDIRECT_URI=https://<domain>/api/auth/google/callback
TOKEN_ENCRYPTION_SECRET=…
GMAIL_SEND_ENABLED=false
RESEND_API_KEY=…
EMAIL_FROM=BriefReady <no-reply@<domain>>
REQUIRE_EMAIL_VERIFICATION=true
SHARE_LINK_TTL_DAYS=14
```

Steps:
1. Render → New → Blueprint, pick the repo and the `main` branch. Or create a Web Service with runtime Docker.
2. Health check path: `/api/health`. Render ignores the Dockerfile `HEALTHCHECK`.
3. Fill in the secrets, then deploy. The first boot fails loudly if a required secret is missing ([instrumentation.ts](../../src/instrumentation.ts)), so read the logs.
4. Note the service URL (`https://briefready-xxxx.onrender.com`). It needs no custom domain: users never see it.
5. Turn on auto-deploy from `main`. The PR checks (lint, test, build) should pass before merging. See Phase 6.

## Phase 3b: create the Vercel frontend

1. Vercel → Add New → Project, import the same repo. Framework preset Next.js, root directory the repo root. `vercel.json` sets the function region to `sin1` (next to the Render backend) and turns off rewrite caching for `/api/*`.
2. Env vars (Production):
   ```
   NEXT_PUBLIC_APP_URL=https://<domain>
   CONTACT_EMAIL=…
   BACKEND_URL=https://briefready-xxxx.onrender.com
   PROXY_SHARED_SECRET=<the same value as on Render>
   ```
   No database, Redis, Gemini, Google or Resend values go here. The frontend refuses to start in production without `PROXY_SHARED_SECRET`.
3. Deploy, then add the custom domain under Settings → Domains and redirect `www` to the apex there.
4. If the domain changed from the first deploy, update `NEXT_PUBLIC_APP_URL` on Vercel and `NEXT_PUBLIC_APP_URL`, `BETTER_AUTH_URL` and `FRONTEND_URL` on Render, then redeploy both (`NEXT_PUBLIC_APP_URL` is baked in at build time).
5. Google Cloud OAuth client: authorized origin `https://<domain>`, redirect `https://<domain>/api/account/auth/callback/google`. Both on the Vercel domain, never the Render one.
6. Preview deployments: they use their own `*.vercel.app` URLs, which Better Auth doesn't trust. Either leave `BACKEND_URL` unset for Preview, or point it at a separate Render staging service.

## Phase 4: verification on the live URL

- [ ] `https://<domain>/api/health` (through Vercel) returns ok, with `cache-control: no-store`.
- [ ] Split guard: `https://<render-url>/api/projects` returns 404, and `https://<render-url>/` redirects to `https://<domain>/`.
- [ ] A long analysis (a large pasted request) completes through Vercel without a 504. If it times out, the Vercel rewrite timeout is the limit: point heavy calls at a shorter path or move the frontend to Render too.
- [ ] `GET /api/health` returns ok. With an `X-Health-Token` header it shows Redis connected, the DB ok and the AI provider.
- [ ] The landing page loads. View-source canonical/OG URLs use the real domain, as do `/robots.txt` and `/sitemap.xml`.
- [ ] Response headers include HSTS and CSP, and there's no `x-powered-by`.
- [ ] Sign up with email: the verification email arrives, the link signs you in, and password reset works.
- [ ] "Continue with Google" signs in and creates the account in Atlas.
- [ ] Paste a request and analyze it. It completes, and the result syncs to the account. Open the same account in another browser and the project appears.
- [ ] Create a client review link, open it in a private window, and submit a response. It shows in the workspace.
- [ ] Voice assistant: the microphone permission prompt appears and a session connects (CSP allows the Gemini websocket).
- [ ] The rate limit trips after the configured number of requests from one IP, and the counter is shared across a restart (Redis). Requests from two different networks count separately (the real client IP crosses the proxy).
- [ ] The Gmail connect button is hidden, and `/api/auth/google` returns 503.
- [ ] Delete the test account and confirm its data is gone from Atlas.

## Phase 5: operations

- **Rotating `PROXY_SHARED_SECRET`:** change it on Render and Vercel together; the API is down for the minutes in between.
- **Monitoring:** use Render's health alerts and log retention. Optionally add an uptime check on `/api/health` (UptimeRobot or Better Stack).
- **Costs:** a Gemini budget alert, `AI_DAILY_REQUEST_LIMIT` as the hard cap, and `AI_ENABLED=false` as the kill switch (it takes effect on restart).
- **Backups:** Atlas M0 has no automated backups. Either move to Flex or M10, or run a scheduled `mongodump`. Decide before real users arrive.
- **Rollback:** Render → Deploys → "Rollback" to a previous image. Database changes are additive only, so a rollback is safe.
- **Secrets rotation:**
  - Rotating `BETTER_AUTH_SECRET` signs everyone out.
  - Rotating `TOKEN_ENCRYPTION_SECRET` disconnects Gmail.
  - Follow [SECURITY_INCIDENT_RESPONSE.md](../SECURITY_INCIDENT_RESPONSE.md).

## Phase 6 (optional, after launch)

- A GitHub Actions workflow running lint, test and build on PRs, so a broken `main` never auto-deploys.
- Start Google's restricted-scope verification for `gmail.send`. When it's approved, set `GMAIL_SEND_ENABLED=true` and add the Gmail callback URI to the production client.
- Use a Render preview environment for PRs, pointed at a separate Atlas database.

## Open decisions

- The domain name, or launching on `*.vercel.app` first.
- Region: decided. Atlas is in Mumbai (AWS `ap-south-1`); Render has no India region, so the web service and Key Value run in **Singapore**, the closest. Expect about 30–60 ms per database round trip. The Vercel frontend only forwards to Render, so it runs in `sin1` (Singapore), next to the backend, not in `bom1`.
- Who the privacy policy and terms name as the operator, and the contact email.
- The Atlas tier: M0 (free, no backups) or Flex.
