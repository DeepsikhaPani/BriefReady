import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  DEFAULT_ASSISTANT_PREFERENCES,
  processVoiceTurnContext,
} from "@/lib/voice/context-updater";
import {
  getClientIpHash,
  getRateLimiterStore,
} from "@/lib/security/rate-limiter";
import { AnalysisResult } from "@/types/analysis";
import { guardJsonRequest } from "@/lib/security/guard";

const VoiceTurnSchema = z.object({
  utterance: z.string().trim().min(2).max(5000),
  currentAnalysis: z.any().nullable().optional(),
  preferences: z
    .object({
      assistantName: z.string().min(1).max(60),
      preferredVoice: z.enum(["Aoede", "Charon", "Fenrir", "Kore", "Puck"]),
      preferredLanguage: z.string().min(1).max(40),
      multilingualMode: z.boolean(),
      communicationStyle: z.enum([
        "professional",
        "friendly",
        "concise",
        "detailed",
      ]),
      technicalDepth: z.enum(["beginner-friendly", "technical"]),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  const guard = await guardJsonRequest(request, { scope: "voice", maxBytes: 256 * 1024 });
  if (!guard.ok) return guard.response;
  try {
    const parsed = VoiceTurnSchema.safeParse(guard.body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid voice turn input.", code: "INVALID_INPUT" },
        { status: 400 }
      );
    }

    // Starting a project from voice runs a full analysis, which is charged like /api/analyze.
    if (!parsed.data.currentAnalysis) {
      const store = getRateLimiterStore();
      const ipHash = getClientIpHash(request);
      const rl = await store.checkAndAcquire(ipHash, "analyze");
      if (!rl.allowed) {
        return NextResponse.json(
          { error: rl.message ?? "Too many requests.", code: "RATE_LIMIT_EXCEEDED", retryAfter: rl.retryAfterSeconds },
          { status: rl.reason === "store_error" ? 503 : 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
        );
      }
      try {
        return NextResponse.json(await runTurn(parsed.data), { status: 200 });
      } finally {
        await store.releaseConcurrency(ipHash, "analyze");
      }
    }
    return NextResponse.json(await runTurn(parsed.data), { status: 200 });
  } catch {
    return NextResponse.json({ error: "Failed to process voice turn.", code: "INTERNAL_ERROR" }, { status: 500 });
  } finally {
    await guard.release();
  }
}

function runTurn(data: z.infer<typeof VoiceTurnSchema>) {
  return processVoiceTurnContext(
    data.utterance,
    (data.currentAnalysis as AnalysisResult | null) ?? null,
    data.preferences ?? DEFAULT_ASSISTANT_PREFERENCES
  );
}
