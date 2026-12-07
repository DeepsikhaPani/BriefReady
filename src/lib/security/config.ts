import { DEFAULT_MAX_REQUEST_BYTES } from "@/lib/schemas/analysis";
import { getServerSecret } from "./secrets";

function parsePositiveInt(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const parsed = Number.parseInt(val, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export interface SecOpsConfig {
  rateLimitEnabled: boolean;
  rateLimitPerMinute: number;
  rateLimitPerHour: number;
  rateLimitPerDay: number;
  maxRequestBytes: number;
  maxConcurrentAnalyses: number;
  aiDailyRequestLimit: number;
  aiMaxOutputTokens: number;
  /** The full analysis returns far more JSON than a chat reply, so it gets its own, larger budget. */
  aiAnalysisMaxOutputTokens: number;
  aiEnabled: boolean;
  redisUrl: string | undefined;
  hmacSecret: string;
  /** How many trusted reverse proxies sit in front of the app (0 = trust no forwarding headers). */
  trustedProxyHops: number;
}

export function getSecOpsConfig(): SecOpsConfig {
  return {
    rateLimitEnabled: process.env.RATE_LIMIT_ENABLED?.toLowerCase() !== "false",
    rateLimitPerMinute: parsePositiveInt(process.env.RATE_LIMIT_PER_MINUTE, 5),
    rateLimitPerHour: parsePositiveInt(process.env.RATE_LIMIT_PER_HOUR, 20),
    rateLimitPerDay: parsePositiveInt(process.env.RATE_LIMIT_PER_DAY, 50),
    maxRequestBytes: Math.max(parsePositiveInt(process.env.MAX_REQUEST_BYTES, DEFAULT_MAX_REQUEST_BYTES), DEFAULT_MAX_REQUEST_BYTES),
    maxConcurrentAnalyses: parsePositiveInt(
      process.env.MAX_CONCURRENT_ANALYSES,
      2
    ),
    aiDailyRequestLimit: parsePositiveInt(
      process.env.AI_DAILY_REQUEST_LIMIT,
      200
    ),
    aiMaxOutputTokens: parsePositiveInt(
      process.env.AI_MAX_OUTPUT_TOKENS,
      2500
    ),
    aiAnalysisMaxOutputTokens: parsePositiveInt(
      process.env.AI_ANALYSIS_MAX_OUTPUT_TOKENS,
      8192
    ),
    aiEnabled: process.env.AI_ENABLED?.toLowerCase() !== "false",
    redisUrl: process.env.REDIS_URL?.trim() || undefined,
    get hmacSecret() {
      return getServerSecret("RATE_LIMIT_HMAC_SECRET");
    },
    trustedProxyHops: parseTrustedProxyHops(process.env.TRUSTED_PROXY_HOPS ?? process.env.TRUSTED_PROXY),
  };
}

/** TRUSTED_PROXY_HOPS=1 (or TRUSTED_PROXY=true, meaning one hop). Anything else means none. */
export function parseTrustedProxyHops(value: string | undefined): number {
  const v = value?.trim().toLowerCase();
  if (!v || v === "false" || v === "0" || v === "no") return 0;
  if (v === "true" || v === "yes") return 1;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 10) : 0;
}
