import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getRateLimiterStore } from "@/lib/security/rate-limiter";
import { getSecOpsConfig } from "@/lib/security/config";
import { isDatabaseEnabled, pingDatabase } from "@/lib/db/client";

/** Details (store type, counters) are for operators: shown in development, or with HEALTH_TOKEN. */
function canSeeDetails(request: NextRequest): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const expected = process.env.HEALTH_TOKEN?.trim();
  const given = request.headers.get("x-health-token")?.trim();
  if (!expected || !given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  const store = getRateLimiterStore();
  const cfg = getSecOpsConfig();
  const reachable = await store.ping();
  const dbEnabled = isDatabaseEnabled();
  const dbReachable = dbEnabled ? await pingDatabase() : null;

  const healthy = reachable && dbReachable !== false;
  const status = healthy ? "ok" : "degraded";
  const headers = { "Cache-Control": "no-store" };

  if (!canSeeDetails(request)) {
    return NextResponse.json(
      { status, service: "briefready", timestamp: new Date().toISOString() },
      { status: healthy ? 200 : 503, headers }
    );
  }

  const metrics = await store.getMetrics();
  return NextResponse.json(
    {
      status,
      service: "briefready",
      timestamp: new Date().toISOString(),
      aiEnabled: cfg.aiEnabled,
      rateLimiter: {
        storeType: store.storeType,
        reachable,
      },
      database: { enabled: dbEnabled, reachable: dbReachable },
      metrics: {
        aiRequestsToday: metrics.aiRequestsToday,
        aiDailyLimit: metrics.aiDailyLimit,
        fallbackRequestsToday: metrics.fallbackRequestsToday,
        rejectedRequestsToday: metrics.rejectedRequestsToday,
      },
    },
    { status: healthy ? 200 : 503, headers }
  );
}
