import { NextRequest, NextResponse } from "next/server";
import { getSecOpsConfig } from "@/lib/security/config";
import {
  getClientIpHash,
  getRateLimiterStore,
} from "@/lib/security/rate-limiter";

export async function POST(request: NextRequest) {
  const cfg = getSecOpsConfig();
  const store = getRateLimiterStore();
  const ipHash = getClientIpHash(request);

  const rl = await store.checkAndAcquire(ipHash);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: rl.message ?? "Too many voice session requests.",
          retryAfter: rl.retryAfterSeconds,
        },
      },
      {
        status: rl.reason === "store_error" ? 503 : 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  try {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const liveModel =
      process.env.GEMINI_LIVE_MODEL?.trim() || "gemini-3.8-live";

    if (!cfg.aiEnabled || !geminiKey) {
      return NextResponse.json({
        mode: "simulated",
        model: liveModel,
        reason: !cfg.aiEnabled
          ? "AI analysis is disabled (AI_ENABLED=false). Using local speech/text mode."
          : "No GEMINI_API_KEY configured. Using browser speech + server requirement extraction.",
      });
    }

    // Attempt to mint a short-lived ephemeral token so the permanent API key stays server-side
    const expireTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const tokenRes = await fetch(
      `https://generativelanguage.googleapis.com/v1alpha/auth_tokens?key=${encodeURIComponent(
        geminiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uses: 1,
          expireTime,
        }),
      }
    );

    if (!tokenRes.ok) {
      return NextResponse.json({
        mode: "simulated",
        model: liveModel,
        reason:
          "Live ephemeral token endpoint unavailable; using browser speech + server requirement extraction.",
      });
    }

    const tokenData = await tokenRes.json();
    return NextResponse.json({
      mode: "live",
      model: liveModel,
      ephemeralToken: tokenData.name,
      wsUrl: `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(
        tokenData.name
      )}`,
    });
  } catch {
    return NextResponse.json({
      mode: "simulated",
      model: process.env.GEMINI_LIVE_MODEL?.trim() || "gemini-3.8-live",
      reason:
        "Could not initialize live voice token; using browser speech + server requirement extraction.",
    });
  } finally {
    await store.releaseConcurrency(ipHash);
  }
}
