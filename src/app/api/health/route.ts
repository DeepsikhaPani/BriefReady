import { NextResponse } from "next/server";
import { getRateLimiterStore } from "@/lib/security/rate-limiter";
import { getSecOpsConfig } from "@/lib/security/config";
import { isDatabaseEnabled, pingDatabase } from "@/lib/db/client";

export async function GET() {
  const store = getRateLimiterStore();
  const cfg = getSecOpsConfig();
  const reachable = await store.ping();
  const metrics = await store.getMetrics();
  const dbEnabled = isDatabaseEnabled();
  const dbReachable = dbEnabled ? await pingDatabase() : null;

  const healthy = reachable && dbReachable !== false;
  const status = healthy ? "ok" : "degraded";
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
    { status: healthy ? 200 : 503 }
  );
}
