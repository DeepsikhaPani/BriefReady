import "server-only";
import { NextResponse } from "next/server";
import { getClientIpHash, getRateLimiterStore, type RateLimitScope } from "./rate-limiter";

export interface GuardOptions {
  scope: RateLimitScope;
  /** Reject bodies larger than this many bytes (checked on Content-Length and on the bytes read). */
  maxBytes: number;
  /** Require a JSON content type. Default true. */
  json?: boolean;
}

export type GuardResult =
  | { ok: true; body: unknown; release: () => Promise<void> }
  | { ok: false; response: NextResponse };

function reject(status: number, code: string, error: string, headers?: Record<string, string>): GuardResult {
  return { ok: false, response: NextResponse.json({ error, code }, { status, headers }) };
}

/**
 * Cross-site check for endpoints that are only called by our own pages. Browsers always send
 * Origin on cross-site POST/PATCH/DELETE, so a present-but-foreign Origin is refused.
 */
export function isForeignOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const allowed = new Set<string>([new URL(request.url).origin]);
  for (const configured of [process.env.BETTER_AUTH_URL, process.env.NEXT_PUBLIC_APP_URL]) {
    if (!configured) continue;
    try {
      allowed.add(new URL(configured).origin);
    } catch {
      // ignore malformed settings
    }
  }
  return !allowed.has(origin);
}

/**
 * Shared front door for unauthenticated JSON endpoints: same-origin check, content type,
 * body size, JSON parse and a per-client rate limit for the endpoint's scope.
 * Call `release()` in a finally block when the result is ok.
 */
export async function guardJsonRequest(request: Request, options: GuardOptions): Promise<GuardResult> {
  if (isForeignOrigin(request)) return reject(403, "FORBIDDEN_ORIGIN", "Request blocked.");

  if (options.json !== false) {
    const type = request.headers.get("content-type") ?? "";
    if (!type.toLowerCase().includes("application/json")) {
      return reject(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json.");
    }
  }

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > options.maxBytes) {
    return reject(413, "PAYLOAD_TOO_LARGE", "The request is too large.");
  }
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return reject(400, "INVALID_BODY", "Unable to read request body.");
  }
  if (Buffer.byteLength(raw, "utf8") > options.maxBytes) {
    return reject(413, "PAYLOAD_TOO_LARGE", "The request is too large.");
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return reject(400, "INVALID_JSON", "Invalid JSON body.");
  }

  const store = getRateLimiterStore();
  const ipHash = getClientIpHash(request);
  const rl = await store.checkAndAcquire(ipHash, options.scope);
  if (!rl.allowed) {
    await store.recordMetric("rejected");
    return reject(
      rl.reason === "store_error" ? 503 : 429,
      rl.reason === "store_error" ? "RATE_LIMIT_UNAVAILABLE" : "RATE_LIMIT_EXCEEDED",
      rl.message ?? "Too many requests. Please try again shortly.",
      { "Retry-After": String(rl.retryAfterSeconds) }
    );
  }
  return { ok: true, body, release: () => store.releaseConcurrency(ipHash, options.scope) };
}
