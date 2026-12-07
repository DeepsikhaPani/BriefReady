import { NextRequest, NextResponse } from "next/server";
import { getSecOpsConfig } from "@/lib/security/config";
import { getGeminiLiveModel } from "@/lib/analysis/gemini-client";
import { isForeignOrigin } from "@/lib/security/guard";
import {
  getClientIpHash,
  getRateLimiterStore,
} from "@/lib/security/rate-limiter";

export async function POST(request: NextRequest) {
  const cfg = getSecOpsConfig();
  const store = getRateLimiterStore();
  const ipHash = getClientIpHash(request);

  if (isForeignOrigin(request)) {
    return NextResponse.json({ error: "Request blocked.", code: "FORBIDDEN_ORIGIN" }, { status: 403 });
  }
  const rl = await store.checkAndAcquire(ipHash, "voice");
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: rl.message ?? "Too many voice session requests.",
        code: "RATE_LIMIT_EXCEEDED",
        retryAfter: rl.retryAfterSeconds,
      },
      {
        status: rl.reason === "store_error" ? 503 : 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  try {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const liveModel = getGeminiLiveModel();

    if (!cfg.aiEnabled || !geminiKey) {
      return NextResponse.json({
        mode: "simulated",
        model: liveModel,
        reason: !cfg.aiEnabled
          ? "AI analysis is disabled (AI_ENABLED=false). Using local speech/text mode."
          : "No GEMINI_API_KEY configured. Using browser speech + server requirement extraction.",
      });
    }

    // The live session uses the shared daily AI budget like every other AI call.
    const budget = await store.tryConsumeAiBudget();
    if (!budget.allowed) {
      return NextResponse.json({
        mode: "simulated",
        model: liveModel,
        reason: "Today's AI request budget is used up. Using browser speech + server requirement extraction.",
      });
    }

    // Mint a short-lived, single-use ephemeral token locked to our model, so the permanent
    // key stays server-side and the token can't be reused for other models or prompts.
    const now = Date.now();
    const tokenRes = await fetch("https://generativelanguage.googleapis.com/v1alpha/auth_tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
      body: JSON.stringify({
        uses: 1,
        expireTime: new Date(now + 15 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(now + 60 * 1000).toISOString(),
        bidiGenerateContentSetup: { model: `models/${liveModel}` },
      }),
    });

    if (!tokenRes.ok) {
      await store.refundAiBudget();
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
      model: getGeminiLiveModel(),
      reason:
        "Could not initialize live voice token; using browser speech + server requirement extraction.",
    });
  } finally {
    await store.releaseConcurrency(ipHash, "voice");
  }
}
