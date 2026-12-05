import { NextResponse } from "next/server";
import { getRateLimiterStore } from "@/lib/security/rate-limiter";
import { getSecOpsConfig } from "@/lib/security/config";

export async function GET() {
  const store = getRateLimiterStore();
  const cfg = getSecOpsConfig();
  const reachable = await store.ping();
  const metrics = await store.getMetrics();

  const status = reachable ? "ok" : "degraded";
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
      metrics: {
        aiRequestsToday: metrics.aiRequestsToday,
        aiDailyLimit: metrics.aiDailyLimit,
        fallbackRequestsToday: metrics.fallbackRequestsToday,
        rejectedRequestsToday: metrics.rejectedRequestsToday,
      },
    },
    { status: reachable ? 200 : 503 }
  );
}
