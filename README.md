# BriefReady

**AI-Powered Project Brief Analysis & Requirements Clarification Platform**

BriefReady helps freelancers, developers, designers, and small agencies transform vague client requests into structured, evidence-linked project briefs, prioritised clarification questions, and actionable deliverables checklists—without inventing requirements or presenting assumptions as facts.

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
   - Generates a structured 11-section project brief grounded strictly in confirmed information.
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
  - Google Gemini REST API (`GEMINI_API_KEY`, default `gemini-2.5-flash`)
  - OpenAI-compatible Chat Completions API (`OPENAI_API_KEY`, default `gpt-4o-mini`)
  - **Automatic Heuristic Fallback Mode:** Works out-of-the-box with no API key configured and automatically activates if the AI provider is unavailable, rate-limited, or returns malformed JSON.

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

5. **Production build:**
   ```bash
   npm run build
   npm start
   ```

---

## Technical Architecture

```text
src/
├── app/
│   ├── api/analyze/route.ts       # Server-side POST endpoint (Zod validation, no key exposure)
│   ├── globals.css                # Tailwind v4 theme & base styles
│   ├── layout.tsx                 # Root metadata & typography
│   └── page.tsx                   # Main application state & split-screen workspace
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

## Privacy & Security

- No account creation or database storage is required.
- Submitted requests are not persisted on the server or exposed in URLs.
- API keys are read strictly on the server (`process.env`) and never sent to the browser.
- When an external AI provider is configured, request text is transmitted to that provider solely for analysis; otherwise, analysis runs locally on the server in Heuristic Fallback Mode.

---

## Docker & Docker Compose Setup

BriefReady includes a multi-stage production `Dockerfile`, a hot-reload `Dockerfile.dev`, and `docker-compose.yml` with Redis for distributed rate limiting.

### Start the complete stack (App + Redis)

```bash
cp .env.example .env
docker compose up --build
```

### Useful Docker Compose Commands

```bash
# Start in detached mode
docker compose up -d --build

# Development mode with hot reload
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build

# View application or Redis logs
docker compose logs -f app
docker compose logs -f redis

# Check container status & health
docker compose ps

# Stop services
docker compose down

# Stop and remove temporary volumes (warning: removes any temporary volume data)
docker compose down -v
```

### Health Check Endpoint

`GET /api/health` returns service availability, AI kill-switch state (`AI_ENABLED`), Redis reachability, and daily operational counters without exposing secrets or project content.

---

## SecOps, Rate Limiting & Incident Response

- **Server-side rate limiting:** Configurable sliding-window limits (`RATE_LIMIT_PER_MINUTE=5`, `RATE_LIMIT_PER_HOUR=20`, `RATE_LIMIT_PER_DAY=50`), concurrency limits (`MAX_CONCURRENT_ANALYSES=2`), and body size cap (`MAX_REQUEST_BYTES=20480`).
- **Distributed Redis store:** Automatically used when `REDIS_URL` is configured (with in-memory fallback for local development only).
- **AI cost protection & kill switch:** `AI_DAILY_REQUEST_LIMIT=200`, `AI_MAX_OUTPUT_TOKENS=2500`, and `AI_ENABLED=true|false`.
- **Privacy:** Client IPs are HMAC-hashed (`RATE_LIMIT_HMAC_SECRET`); raw IPs and project text are never logged.
- **Incident Response:** See [docs/SECURITY_INCIDENT_RESPONSE.md](docs/SECURITY_INCIDENT_RESPONSE.md).

---

## Voice Assistant (`gemini-3.8-live`) & Gmail Integration

- **Voice Assistant:** Supports personalised assistant name, voice, language, communication style, and technical depth. Creates ephemeral tokens server-side via `POST /api/voice/session` (never exposing `GEMINI_API_KEY`) and falls back gracefully to browser Speech Recognition + `POST /api/voice/turn`. Voice updates sync directly into the shared Project Brief, Requirements, Questions, and Checklist.
- **Client Email & Gmail OAuth:** Includes 7 grounded email templates, recipient/CC/BCC validation, local draft saving, Google OAuth 2.0 (`gmail.send` narrowest scope, AES-256-GCM encrypted HTTP-only cookies), and a **Mandatory Send Confirmation Modal** with duplicate-send idempotency protection.

---

## Known Limitations & Future Improvements

- **Heuristic Fallback Mode** uses pattern and clause matching; nuanced domain-specific requirements are best analysed with an AI provider key configured.
- **Session-only state:** Refreshing the browser clears the current analysis unless exported as Markdown/Text. Future versions could add optional encrypted local drafts or shareable read-only brief snapshots.
- **Multi-turn client follow-ups:** Future versions could allow pasting the client's replies to automatically resolve "To be confirmed" items.
