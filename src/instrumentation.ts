/**
 * Runs once when the server starts. In production, refuse to start with missing or
 * placeholder secrets instead of silently signing cookies / hashing IPs with a guessable key.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { missingProductionSecrets } = await import("@/lib/security/secrets");
  const missing = missingProductionSecrets();
  if (missing.length > 0) {
    const message = `[BriefReady] Refusing to start: set ${missing.join(", ")} to random values (openssl rand -base64 32).`;
    console.error(message);
    throw new Error(message);
  }
  // A split-deployment frontend only forwards /api, so it has no rate limiter to configure.
  if (!process.env.BACKEND_URL?.trim() && (process.env.TRUSTED_PROXY_HOPS ?? process.env.TRUSTED_PROXY ?? "").trim() === "") {
    console.warn(
      "[BriefReady] TRUSTED_PROXY_HOPS is not set: forwarding headers are ignored and all visitors share one rate-limit bucket. Set it to the number of reverse proxies in front of the app."
    );
  }
}
