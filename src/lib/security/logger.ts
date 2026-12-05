export interface SecOpsLogEvent {
  requestId: string;
  endpoint: string;
  status: number;
  durationMs: number;
  mode?: "ai" | "fallback" | "rejected";
  rateLimitResult?: "allowed" | "rate_limited" | "concurrency_limited" | "store_error";
  errorCategory?: string;
}

/**
 * Logs operational metadata only.
 * NEVER logs project request text, generated briefs, API keys, or raw client IPs.
 */
export function logSecOpsEvent(event: SecOpsLogEvent): void {
  const payload = {
    ts: new Date().toISOString(),
    service: "briefready",
    ...event,
  };
  if (event.status >= 500) {
    console.error(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }
}
