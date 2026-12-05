import crypto from "crypto";
import Redis from "ioredis";
import { NextRequest } from "next/server";
import { getSecOpsConfig } from "./config";

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterSeconds: number;
  reason?: "rate_limited" | "concurrency_limited" | "store_error";
  message?: string;
}

export interface SecOpsMetricsSnapshot {
  aiRequestsToday: number;
  aiDailyLimit: number;
  fallbackRequestsToday: number;
  rejectedRequestsToday: number;
  storeType: "redis" | "in-memory";
}

export interface RateLimiterStore {
  readonly storeType: "redis" | "in-memory";
  checkAndAcquire(ipHash: string): Promise<RateLimitCheckResult>;
  releaseConcurrency(ipHash: string): Promise<void>;
  tryConsumeAiBudget(): Promise<{ allowed: boolean; remaining: number }>;
  recordMetric(kind: "fallback" | "rejected"): Promise<void>;
  getMetrics(): Promise<SecOpsMetricsSnapshot>;
  ping(): Promise<boolean>;
}

/**
 * Derives a privacy-preserving HMAC-SHA256 identifier from the client IP.
 * Never logs or stores the raw IP address.
 */
export function getClientIpHash(request: NextRequest): string {
  const { hmacSecret } = getSecOpsConfig();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const rawIp = realIp || forwarded || "anonymous-fallback-ip";
  return crypto
    .createHmac("sha256", hmacSecret)
    .update(rawIp)
    .digest("hex")
    .slice(0, 32);
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Local development in-memory sliding-window rate limiter.
 * NOT production-grade for multi-instance or serverless deployments.
 */
export class InMemoryRateLimiterStore implements RateLimiterStore {
  readonly storeType = "in-memory" as const;
  private windows = new Map<string, number[]>();
  private concurrency = new Map<string, number>();
  private aiRequests = new Map<string, number>();
  private fallbackRequests = new Map<string, number>();
  private rejectedRequests = new Map<string, number>();

  async checkAndAcquire(ipHash: string): Promise<RateLimitCheckResult> {
    const cfg = getSecOpsConfig();
    if (!cfg.rateLimitEnabled) {
      return { allowed: true, retryAfterSeconds: 0 };
    }
    const now = Date.now();
    const dayAgo = now - 86_400_000;
    const hourAgo = now - 3_600_000;
    const minAgo = now - 60_000;

    const activeConc = this.concurrency.get(ipHash) ?? 0;
    if (activeConc >= cfg.maxConcurrentAnalyses) {
      return {
        allowed: false,
        retryAfterSeconds: 5,
        reason: "concurrency_limited",
        message:
          "Too many concurrent analyses from your session. Please wait for the current analysis to finish.",
      };
    }

    const timestamps = (this.windows.get(ipHash) ?? []).filter(
      (ts) => ts > dayAgo
    );

    const minCount = timestamps.filter((ts) => ts > minAgo).length;
    if (minCount >= cfg.rateLimitPerMinute) {
      const oldestInMin = timestamps.find((ts) => ts > minAgo) ?? now;
      const retryAfter = Math.max(
        1,
        Math.ceil((oldestInMin + 60_000 - now) / 1000)
      );
      return {
        allowed: false,
        retryAfterSeconds: retryAfter,
        reason: "rate_limited",
        message: "Too many analysis requests. Please try again shortly.",
      };
    }

    const hourCount = timestamps.filter((ts) => ts > hourAgo).length;
    if (hourCount >= cfg.rateLimitPerHour) {
      return {
        allowed: false,
        retryAfterSeconds: 60,
        reason: "rate_limited",
        message: "Hourly analysis limit reached. Please try again later.",
      };
    }

    if (timestamps.length >= cfg.rateLimitPerDay) {
      return {
        allowed: false,
        retryAfterSeconds: 300,
        reason: "rate_limited",
        message: "Daily analysis limit reached. Please try again tomorrow.",
      };
    }

    timestamps.push(now);
    this.windows.set(ipHash, timestamps);
    this.concurrency.set(ipHash, activeConc + 1);

    return { allowed: true, retryAfterSeconds: 0 };
  }

  async releaseConcurrency(ipHash: string): Promise<void> {
    const active = this.concurrency.get(ipHash) ?? 0;
    if (active <= 1) {
      this.concurrency.delete(ipHash);
    } else {
      this.concurrency.set(ipHash, active - 1);
    }
  }

  async tryConsumeAiBudget(): Promise<{ allowed: boolean; remaining: number }> {
    const cfg = getSecOpsConfig();
    const today = getTodayKey();
    const used = this.aiRequests.get(today) ?? 0;
    if (used >= cfg.aiDailyRequestLimit) {
      return { allowed: false, remaining: 0 };
    }
    this.aiRequests.set(today, used + 1);
    return { allowed: true, remaining: cfg.aiDailyRequestLimit - (used + 1) };
  }

  async recordMetric(kind: "fallback" | "rejected"): Promise<void> {
    const today = getTodayKey();
    const map =
      kind === "fallback" ? this.fallbackRequests : this.rejectedRequests;
    map.set(today, (map.get(today) ?? 0) + 1);
  }

  async getMetrics(): Promise<SecOpsMetricsSnapshot> {
    const cfg = getSecOpsConfig();
    const today = getTodayKey();
    return {
      aiRequestsToday: this.aiRequests.get(today) ?? 0,
      aiDailyLimit: cfg.aiDailyRequestLimit,
      fallbackRequestsToday: this.fallbackRequests.get(today) ?? 0,
      rejectedRequestsToday: this.rejectedRequests.get(today) ?? 0,
      storeType: this.storeType,
    };
  }

  async ping(): Promise<boolean> {
    return true;
  }
}

/**
 * Distributed Redis sliding-window rate limiter for production & Docker Compose.
 */
export class RedisRateLimiterStore implements RateLimiterStore {
  readonly storeType = "redis" as const;
  private client: Redis;

  constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      maxRetriesPerRequest: 2,
      connectTimeout: 3000,
      lazyConnect: true,
    });
  }

  private async ensureConnected(): Promise<void> {
    if (this.client.status === "wait") {
      await this.client.connect();
    }
  }

  async checkAndAcquire(ipHash: string): Promise<RateLimitCheckResult> {
    const cfg = getSecOpsConfig();
    if (!cfg.rateLimitEnabled) {
      return { allowed: true, retryAfterSeconds: 0 };
    }
    const now = Date.now();
    const member = `${now}-${crypto.randomUUID()}`;
    const winKey = `br:rl:win:${ipHash}`;
    const concKey = `br:rl:conc:${ipHash}`;

    try {
      await this.ensureConnected();

      const activeConc = Number.parseInt(
        (await this.client.get(concKey)) ?? "0",
        10
      );
      if (activeConc >= cfg.maxConcurrentAnalyses) {
        return {
          allowed: false,
          retryAfterSeconds: 5,
          reason: "concurrency_limited",
          message:
            "Too many concurrent analyses from your session. Please wait for the current analysis to finish.",
        };
      }

      const pipeline = this.client.pipeline();
      pipeline.zremrangebyscore(winKey, 0, now - 86_400_000);
      pipeline.zcount(winKey, now - 60_000, now);
      pipeline.zcount(winKey, now - 3_600_000, now);
      pipeline.zcount(winKey, now - 86_400_000, now);
      const results = await pipeline.exec();

      const minCount = Number(results?.[1]?.[1] ?? 0);
      const hourCount = Number(results?.[2]?.[1] ?? 0);
      const dayCount = Number(results?.[3]?.[1] ?? 0);

      if (minCount >= cfg.rateLimitPerMinute) {
        return {
          allowed: false,
          retryAfterSeconds: 30,
          reason: "rate_limited",
          message: "Too many analysis requests. Please try again shortly.",
        };
      }
      if (hourCount >= cfg.rateLimitPerHour) {
        return {
          allowed: false,
          retryAfterSeconds: 60,
          reason: "rate_limited",
          message: "Hourly analysis limit reached. Please try again later.",
        };
      }
      if (dayCount >= cfg.rateLimitPerDay) {
        return {
          allowed: false,
          retryAfterSeconds: 300,
          reason: "rate_limited",
          message: "Daily analysis limit reached. Please try again tomorrow.",
        };
      }

      const writePipe = this.client.pipeline();
      writePipe.zadd(winKey, now, member);
      writePipe.expire(winKey, 86400);
      writePipe.incr(concKey);
      writePipe.expire(concKey, 60);
      await writePipe.exec();

      return { allowed: true, retryAfterSeconds: 0 };
    } catch {
      return {
        allowed: false,
        retryAfterSeconds: 15,
        reason: "store_error",
        message:
          "Rate-limiting service is temporarily unavailable. Please try again shortly.",
      };
    }
  }

  async releaseConcurrency(ipHash: string): Promise<void> {
    const concKey = `br:rl:conc:${ipHash}`;
    try {
      await this.ensureConnected();
      const val = await this.client.decr(concKey);
      if (val <= 0) {
        await this.client.del(concKey);
      }
    } catch {
      // Best-effort release; key has a 60s safety TTL
    }
  }

  async tryConsumeAiBudget(): Promise<{ allowed: boolean; remaining: number }> {
    const cfg = getSecOpsConfig();
    const key = `br:ai:budget:${getTodayKey()}`;
    try {
      await this.ensureConnected();
      const count = await this.client.incr(key);
      if (count === 1) {
        await this.client.expire(key, 90000);
      }
      if (count > cfg.aiDailyRequestLimit) {
        return { allowed: false, remaining: 0 };
      }
      return {
        allowed: true,
        remaining: Math.max(0, cfg.aiDailyRequestLimit - count),
      };
    } catch {
      // Conservative failure: do not allow unlimited paid AI calls if Redis is down
      return { allowed: false, remaining: 0 };
    }
  }

  async recordMetric(kind: "fallback" | "rejected"): Promise<void> {
    const key = `br:metrics:${kind}:${getTodayKey()}`;
    try {
      await this.ensureConnected();
      const count = await this.client.incr(key);
      if (count === 1) {
        await this.client.expire(key, 90000);
      }
    } catch {
      // Non-critical metric
    }
  }

  async getMetrics(): Promise<SecOpsMetricsSnapshot> {
    const cfg = getSecOpsConfig();
    const today = getTodayKey();
    try {
      await this.ensureConnected();
      const [ai, fb, rej] = await this.client.mget(
        `br:ai:budget:${today}`,
        `br:metrics:fallback:${today}`,
        `br:metrics:rejected:${today}`
      );
      return {
        aiRequestsToday: Number.parseInt(ai ?? "0", 10),
        aiDailyLimit: cfg.aiDailyRequestLimit,
        fallbackRequestsToday: Number.parseInt(fb ?? "0", 10),
        rejectedRequestsToday: Number.parseInt(rej ?? "0", 10),
        storeType: this.storeType,
      };
    } catch {
      return {
        aiRequestsToday: 0,
        aiDailyLimit: cfg.aiDailyRequestLimit,
        fallbackRequestsToday: 0,
        rejectedRequestsToday: 0,
        storeType: this.storeType,
      };
    }
  }

  async ping(): Promise<boolean> {
    try {
      await this.ensureConnected();
      const res = await this.client.ping();
      return res === "PONG";
    } catch {
      return false;
    }
  }
}

let cachedStore: RateLimiterStore | null = null;
let cachedRedisUrl: string | undefined;

export function getRateLimiterStore(): RateLimiterStore {
  const { redisUrl } = getSecOpsConfig();
  if (!cachedStore || cachedRedisUrl !== redisUrl) {
    cachedRedisUrl = redisUrl;
    cachedStore = redisUrl
      ? new RedisRateLimiterStore(redisUrl)
      : new InMemoryRateLimiterStore();
  }
  return cachedStore;
}
