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
  const store = getRateLimiterStore();
  const ipHash = getClientIpHash(request);

  const rl = await store.checkAndAcquire(ipHash);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: rl.message ?? "Too many requests.",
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
    const body = await request.json();
    const parsed = VoiceTurnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid voice turn input." },
        { status: 400 }
      );
    }

    const result = await processVoiceTurnContext(
      parsed.data.utterance,
      (parsed.data.currentAnalysis as AnalysisResult | null) ?? null,
      parsed.data.preferences ?? DEFAULT_ASSISTANT_PREFERENCES
    );

    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to process voice turn." },
      { status: 500 }
    );
  } finally {
    await store.releaseConcurrency(ipHash);
  }
}
