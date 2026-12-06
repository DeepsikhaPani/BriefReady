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
}

export function getSecOpsConfig(): SecOpsConfig {
  return {
    rateLimitEnabled: process.env.RATE_LIMIT_ENABLED?.toLowerCase() !== "false",
    rateLimitPerMinute: parsePositiveInt(process.env.RATE_LIMIT_PER_MINUTE, 5),
    rateLimitPerHour: parsePositiveInt(process.env.RATE_LIMIT_PER_HOUR, 20),
    rateLimitPerDay: parsePositiveInt(process.env.RATE_LIMIT_PER_DAY, 50),
    maxRequestBytes: parsePositiveInt(process.env.MAX_REQUEST_BYTES, 20480),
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
    hmacSecret:
      process.env.RATE_LIMIT_HMAC_SECRET?.trim() ||
      "briefready-dev-ephemeral-hmac-secret",
  };
}
