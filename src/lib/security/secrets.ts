import crypto from "crypto";

/** Values shipped in .env.example / docker-compose that must never be used for real. */
const PLACEHOLDER = /^(change-me|changeme|replace-me|your-|example|secret$|test$)/i;

const ephemeral = new Map<string, string>();
const warned = new Set<string>();

export function isPlaceholderSecret(value: string | undefined): boolean {
  const v = value?.trim();
  return !v || PLACEHOLDER.test(v);
}

/**
 * Reads a server secret. In production a missing or placeholder value is an error
 * (the server refuses to use a guessable key). In development a random per-process
 * value is used instead, with a one-time warning, so nothing hardcoded is ever a key.
 */
export function getServerSecret(name: string, minLength = 16): string {
  const value = process.env[name]?.trim();
  if (value && !isPlaceholderSecret(value) && value.length >= minLength) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      `${name} is missing, too short (min ${minLength}) or still a placeholder. Set it to a random value, e.g. \`openssl rand -base64 32\`.`
    );
  }
  if (!ephemeral.has(name)) {
    ephemeral.set(name, crypto.randomBytes(32).toString("hex"));
  }
  if (!warned.has(name)) {
    warned.add(name);
    console.warn(`[BriefReady] ${name} is not set; using a random value for this process (development only).`);
  }
  return ephemeral.get(name) as string;
}

/** Secrets that must be valid before a production server starts. */
export function missingProductionSecrets(env: NodeJS.ProcessEnv = process.env): string[] {
  const missing: string[] = [];
  const check = (name: string, min = 16) => {
    const v = env[name]?.trim();
    if (!v || isPlaceholderSecret(v) || v.length < min) missing.push(name);
  };
  // A frontend-only server (split deployment) forwards /api and holds no other secrets.
  if (env.BACKEND_URL?.trim()) {
    check("PROXY_SHARED_SECRET", 32);
    return missing;
  }
  if (env.FRONTEND_URL?.trim()) check("PROXY_SHARED_SECRET", 32);
  check("RATE_LIMIT_HMAC_SECRET");
  if (env.GOOGLE_CLIENT_ID?.trim()) check("TOKEN_ENCRYPTION_SECRET");
  if (env.MONGODB_URI?.trim()) check("BETTER_AUTH_SECRET", 32);
  return missing;
}
