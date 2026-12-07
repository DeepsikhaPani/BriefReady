# BriefReady

**AI-Powered Project Brief Analysis & Requirements Clarification Platform**

BriefReady helps delivery teams (freelancers, agencies and in-house IT or product teams) transform vague client requests into structured, evidence-linked project briefs, prioritised clarification questions, and actionable deliverables checklists—without inventing requirements or presenting assumptions as facts.

---

## Key Features & Distinctive Improvements

1. **Evidence-Linked Requirements**
   - Every requirement is classified as **Confirmed**, **Unclear**, or **Missing**.
   - Confirmed requirements require an exact verbatim substring quotation from the client's original request.
   - Server-side validation verifies every quotation against the original input; any fabricated or unmatched quotation is rejected and reclassified as **Unclear**.
   - Clicking any requirement or ambiguity in the workspace highlights its exact source phrase in the split-screen **Original Request & Evidence Panel**.

2. **Risk-Based Clarification Prioritisation**
   - Missing decisions and ambiguous expressions (e.g., *"modern"*, *"simple"*, *"quickly"*) are converted into natural, client-ready questions.
   - Questions are prioritised as **High**, **Medium**, or **Low** with an explicit explanation of *why* each question matters (impact on scope, effort, timeline, cost, or feasibility).

3. **Consistency-Aware Editable Project Brief**
   - Generates a structured 11-section project brief grounded strictly in confirmed information, plus a 15-section SRS export (Markdown, text, Word, PDF).
   - Unresolved fields default to `"To be confirmed"`.
   - Tracks provenance (`AI-Extracted (Confirmed)`, `Heuristic-Extracted (Confirmed)`, `To be confirmed`, `User-Edited (Modified from original)`, `User-Added`) so manual edits are never misrepresented as the client's original words.

4. **Deliverables Checklist & Export**
   - Separates **Confirmed Deliverables** from **Needs Clarification** items.
   - Supports completion checkboxes, inline editing, notes, adding/removing items, clipboard copy, and `.md` / `.txt` downloads.

---

## Tech Stack & Dependencies

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript
- **Styling:** Tailwind CSS v4
- **Icons:** `lucide-react`
- **Validation:** `zod`
- **Testing:** `vitest`
- **AI Providers (Optional, Server-Side Only):**
  - Google Gemini REST API (`GEMINI_API_KEY`, default `gemini-3.5-flash-lite`, optional `GEMINI_FALLBACK_MODEL`; retries with backoff on 429/503/timeouts)
  - OpenAI-compatible Chat Completions API (`OPENAI_API_KEY`, default `gpt-4o-mini`)
  - **Automatic Heuristic Fallback Mode:** Works out-of-the-box with no API key configured and automatically activates if the AI provider is unavailable, rate-limited, or returns malformed JSON. The Summary says which mode and model produced the result, and why the fallback ran.

---

## Setup & Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (optional):**
   ```bash
   cp .env.example .env.local
   ```
   Add `GEMINI_API_KEY` or `OPENAI_API_KEY` in `.env.local` for AI-powered semantic analysis. Leave them blank to run in **Heuristic Fallback Mode**.

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

4. **Run tests:**
   ```bash
   npm test
   ```

5. **Production build:** the app builds as a standalone server (`output: "standalone"`), so `next start` is not used:
   ```bash
   npm run build
   cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/
   NODE_ENV=production node .next/standalone/server.js
   ```
   In production the server refuses to start without `RATE_LIMIT_HMAC_SECRET` (and `BETTER_AUTH_SECRET` when `MONGODB_URI` is set, `TOKEN_ENCRYPTION_SECRET` when Gmail is configured). Generate each with `openssl rand -hex 32`.

6. **Accounts (optional):** start MongoDB (`docker compose -f docker-compose.dev.yml up mongo`), then set `MONGODB_URI=mongodb://localhost:27017` and `BETTER_AUTH_SECRET` in `.env.local`.

---

## Technical Architecture

```text
src/
├── app/
│   ├── api/analyze/route.ts       # Server-side POST endpoint (Zod validation, no key exposure)
│   ├── globals.css                # Tailwind v4 theme & base styles
│   ├── layout.tsx                 # Root metadata & typography
│   ├── page.tsx                   # Landing page
│   └── workspace/page.tsx         # Main application state & split-screen workspace
├── components/
│   ├── analysis-summary/          # Summary cards, mode banner, status legend, OverviewTab
│   ├── clarification-questions/   # Risk-prioritised QuestionsTab with copy actions
│   ├── deliverables-checklist/    # DeliverablesChecklistTab (Confirmed vs Needs Clarification)
│   ├── evidence-panel/            # Unchanged source text with live substring highlighting
│   ├── project-brief-editor/      # Consistency-aware 11-section editable brief & export
│   ├── request-input/             # Landing input, sample loader, validation, privacy notice
│   └── ui/                        # StatusBadge, PriorityBadge, ProvenanceBadge
├── lib/
│   ├── analysis/
│   │   ├── analyzer.ts            # AI provider orchestration + timeout + automatic fallback
│   │   ├── fallback-analyzer.ts   # Deterministic heuristic analyzer (offline-ready)
│   │   ├── prompt.ts              # Strict non-invention system & user prompts
│   │   └── validator.ts           # Zod validation + verbatim evidence verification
│   ├── schemas/analysis.ts        # Input & raw AI output Zod schemas
│   ├── utils/export.ts            # Markdown, text, checklist, clipboard & download helpers
│   └── sample-request.ts          # Built-in bakery demonstration request
└── types/analysis.ts              # Shared TypeScript interfaces
```

---

## Privacy, Data Storage & Security

- **Without an account** (default), projects live only in your browser (localStorage). The server analyses a request and keeps nothing.
- **With an account** (when `MONGODB_URI` is configured), projects you create are synced to that MongoDB database under your user id so they follow you across devices. You can download all of it (Account → Download your data) or delete the account, which removes your projects and review links.
- **Client review links** store a copy of the shared brief, requirements and questions (in MongoDB, Redis or server memory) until the link expires (`SHARE_LINK_TTL_DAYS`, default 14) or you revoke it. Only the person who created a link can update or revoke it; reviewers can only answer, approve and comment. Review pages are `noindex` and never cached.
- API keys are read strictly on the server (`process.env`) and never sent to the browser.
- When an external AI provider is configured, request text is transmitted to that provider solely for analysis; otherwise, analysis runs locally on the server in Heuristic Fallback Mode.
- Password-reset and verification emails are sent through Resend when `RESEND_API_KEY` and `EMAIL_FROM` are set. Without a mail provider, reset links are printed to the server log in development only, never in production. `REQUIRE_EMAIL_VERIFICATION=true` makes new accounts confirm their email first (and stops sign-up from revealing which emails already have accounts).

---

## Docker & Docker Compose Setup

BriefReady includes a multi-stage production `Dockerfile`, a hot-reload `Dockerfile.dev`, and `docker-compose.yml` with Redis (rate limiting) and MongoDB (accounts, synced projects, review links).

### Start the complete stack (App + Redis + MongoDB)

```bash
cp .env.example .env
# Fill in the required secrets in .env:
#   RATE_LIMIT_HMAC_SECRET=$(openssl rand -hex 32)
#   BETTER_AUTH_SECRET=$(openssl rand -base64 32)
docker compose up --build
```

Compose refuses to start until both secrets are set. If a reverse proxy (nginx, Caddy, a load balancer) sits in front of the app, set `TRUSTED_PROXY_HOPS=1` so rate limits apply per client instead of to everyone at once.

### Useful Docker Compose Commands

```bash
# Start in detached mode
docker compose up -d --build

# Development mode with hot reload
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build

# View application, Redis or MongoDB logs
docker compose logs -f app
docker compose logs -f redis
docker compose logs -f mongo

# Check container status & health
docker compose ps

# Stop services
docker compose down

# Stop and remove volumes (warning: deletes the MongoDB data, i.e. accounts and projects)
docker compose down -v
```

### Health Check Endpoint

`GET /api/health` returns `ok`/`degraded` (HTTP 200/503). In production, the details (AI kill-switch state, Redis/MongoDB reachability, daily counters) are only included when the request sends `X-Health-Token: $HEALTH_TOKEN`; in development they are always shown.

### Build-time values

Canonical URLs, `robots.txt`, the sitemap and the `/privacy` and `/terms` pages are rendered during the build, so `NEXT_PUBLIC_APP_URL` and `CONTACT_EMAIL` must be set **before** building. With plain Docker pass them as build args:

```bash
docker build --build-arg NEXT_PUBLIC_APP_URL=https://yourdomain.com --build-arg CONTACT_EMAIL=you@yourdomain.com -t briefready .
```

---

## Deploy: Vercel frontend, Render backend

The same build runs on both hosts and picks its role from env vars:

| Host | Key env vars | Role |
|---|---|---|
| Vercel | `BACKEND_URL`, `PROXY_SHARED_SECRET`, `NEXT_PUBLIC_APP_URL`, `CONTACT_EMAIL` | Serves the pages; `src/proxy.ts` forwards every `/api/*` request to Render with the shared secret and the client IP |
| Render | `FRONTEND_URL`, `PROXY_SHARED_SECRET`, plus the database, AI, Google and Resend values | Answers `/api/*` only with the secret (except `/api/health`); page requests redirect to the frontend |

With neither `BACKEND_URL` nor `FRONTEND_URL` set, one server does everything, as in local development.

`render.yaml` is a Render Blueprint: one Docker web service (Starter plan, Singapore, health check `/api/health`) plus a Key Value instance for the shared rate limiter. `vercel.json` sets the Vercel region to `sin1` and turns off rewrite caching for `/api/*`.

1. Create a MongoDB Atlas cluster and allow Render's outbound IPs.
2. Render → **New → Blueprint** → this repository. Fill in the `sync: false` values; `NEXT_PUBLIC_APP_URL`, `BETTER_AUTH_URL` and `FRONTEND_URL` are all the **Vercel** URL. Render generates the secrets.
3. Vercel → import the same repository. Set `BACKEND_URL` to the Render service URL and copy `PROXY_SHARED_SECRET` from Render.
4. Create a production Google OAuth client with origin `https://<vercel-domain>` and redirect URI `https://<vercel-domain>/api/account/auth/callback/google`, and publish its consent screen (it needs the `/privacy` and `/terms` URLs).
5. Check the live site with the list in [docs/plans/deployment-render.md](docs/plans/deployment-render.md).

Sending through Gmail stays off in production (`GMAIL_SEND_ENABLED=false`) until Google verifies the restricted `gmail.send` scope; users copy the email instead.

---

## SecOps, Rate Limiting & Incident Response

- **Server-side rate limiting:** Configurable sliding-window limits for analysis (`RATE_LIMIT_PER_MINUTE=5`, `RATE_LIMIT_PER_HOUR=20`, `RATE_LIMIT_PER_DAY=50`), concurrency limits (`MAX_CONCURRENT_ANALYSES=2`) and a body size cap that always fits the 15,000-character limit in any script (`MAX_REQUEST_BYTES`, default about 92 KB). The assistant, rewrite, user-story generator, voice, share, review and email endpoints have their own per-client limits, and every AI call counts against `AI_DAILY_REQUEST_LIMIT` (failed calls are refunded).
- **Client IPs behind a proxy:** `X-Forwarded-For` is ignored unless `TRUSTED_PROXY_HOPS` says how many proxies you run. With the default (0), all clients share one bucket, which is safe but strict; set it to 1 behind a single reverse proxy.
- **Distributed Redis store:** Automatically used when `REDIS_URL` is configured (with in-memory fallback for local development only).
- **AI cost protection & kill switch:** `AI_DAILY_REQUEST_LIMIT=200`, `AI_MAX_OUTPUT_TOKENS=2500`, and `AI_ENABLED=true|false`.
- **Privacy:** Client IPs are HMAC-hashed (`RATE_LIMIT_HMAC_SECRET`); raw IPs and project text are never logged.
- **Incident Response:** See [docs/SECURITY_INCIDENT_RESPONSE.md](docs/SECURITY_INCIDENT_RESPONSE.md).

---

## Voice Assistant (`gemini-3.8-live`) & Gmail Integration

- **Voice Assistant:** Supports personalised assistant name, voice, language, communication style, and technical depth. Creates ephemeral tokens server-side via `POST /api/voice/session` (never exposing `GEMINI_API_KEY`) and falls back gracefully to browser Speech Recognition + `POST /api/voice/turn`. Voice updates sync directly into the shared Project Brief, Requirements, Questions, and Checklist.
- **Client Email & Gmail OAuth:** Includes 7 grounded email templates, recipient/CC/BCC validation, local draft saving, Google OAuth 2.0 (`gmail.send` narrowest scope, AES-256-GCM encrypted HTTP-only cookies), and a **Mandatory Send Confirmation Modal** with duplicate-send idempotency protection. Sending is on by default in development and off in production unless `GMAIL_SEND_ENABLED=true`, because the public can only use the `gmail.send` scope after Google's verification.

---

## Known Limitations & Future Improvements

- **Heuristic Fallback Mode** uses pattern and clause matching; nuanced domain-specific requirements are best analysed with an AI provider key configured.
- **Voice assistant** needs a Gemini key (there is no OpenAI path for live audio).
- **Content Security Policy** still allows inline scripts, because Next.js inlines its hydration data; moving to per-request nonces would make every page render dynamically.
- **Multi-turn client follow-ups:** Future versions could allow pasting the client's replies to automatically resolve "To be confirmed" items.
