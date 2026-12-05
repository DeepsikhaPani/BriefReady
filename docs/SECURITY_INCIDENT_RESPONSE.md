# BriefReady Security Incident Response Plan

## Step 1: Identify
Determine whether the incident involves:
- **API abuse / cost spike:** Unusual 429s, AI budget exhaustion, or spike in `/api/analyze` or `/api/voice/*`.
- **Credential exposure:** `GEMINI_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_CLIENT_SECRET`, `RATE_LIMIT_HMAC_SECRET`, or `TOKEN_ENCRYPTION_SECRET`.
- **Confidential data exposure:** Unexpected logging of client project text or tokens.
- **Application vulnerability / deployment misconfiguration:** CSP bypass, XSS, or exposed Redis port.

## Step 2: Contain
Take the smallest effective action immediately:
1. **Disable paid AI calls without taking the site offline:** Set `AI_ENABLED=false` in the hosting environment or `.env` and restart. BriefReady automatically serves Heuristic Fallback Mode.
2. **Tighten rate limits:** Lower `RATE_LIMIT_PER_MINUTE`, `RATE_LIMIT_PER_HOUR`, `AI_DAILY_REQUEST_LIMIT`, or `MAX_CONCURRENT_ANALYSES`.
3. **Rotate compromised credentials:** Revoke and regenerate any exposed AI API key, Google OAuth secret, `RATE_LIMIT_HMAC_SECRET`, or `TOKEN_ENCRYPTION_SECRET`.
4. **Roll back:** Revert to the last known good deployment or container image.

## Step 3: Investigate
- Review structured JSON operational logs (`requestId`, `endpoint`, `status`, `durationMs`, `mode`, `rateLimitResult`, `errorCategory`) and `/api/health` metrics.
- Review AI provider billing/usage dashboards and Git commit history.
- Do **not** collect or log confidential client project text during routine investigation.

## Step 4: Recover
- Apply the fix, verify `npm run lint`, `npm test`, and `npm run build`, deploy the patched version, and confirm `/api/health` returns `200 OK` and rate limits behave as expected.

## Step 5: Document
Record:
- Incident type & approximate timestamp
- Impact & root cause
- Corrective action taken & verification results
- Preventive improvement
