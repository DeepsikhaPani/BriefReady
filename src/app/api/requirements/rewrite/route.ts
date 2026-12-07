import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateJson } from "@/lib/analysis/gemini-client";
import { guardJsonRequest } from "@/lib/security/guard";
import { deterministicRewrite, RewriteResponseSchema, REWRITE_SYSTEM_PROMPT } from "@/lib/analysis/rewrite";

const RewriteSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(2000),
  originalStatement: z.string().max(2000).optional(),
  category: z.string().max(120).optional(),
});

export async function POST(request: NextRequest) {
  const guard = await guardJsonRequest(request, { scope: "ai_tool", maxBytes: 16 * 1024 });
  if (!guard.ok) return guard.response;
  try {
    const parsed = RewriteSchema.safeParse(guard.body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input.", code: "INVALID_INPUT" }, { status: 400 });
    }

    const { title, description, originalStatement, category } = parsed.data;
    const ai = await generateJson({
      systemPrompt: REWRITE_SYSTEM_PROMPT,
      userPrompt: JSON.stringify({ title, description, originalStatement, category }),
      maxOutputTokens: 1200,
      timeoutMs: 20_000,
    });

    if (ai.ok) {
      const aiParsed = RewriteResponseSchema.safeParse(ai.data);
      if (aiParsed.success) {
        return NextResponse.json({ ...aiParsed.data, mode: "ai", model: ai.model });
      }
    }

    return NextResponse.json({
      ...deterministicRewrite(title, description),
      mode: "fallback",
      fallbackReason: ai.ok ? "The AI reply did not match the expected format." : ai.reason,
    });
  } finally {
    await guard.release();
  }
}
