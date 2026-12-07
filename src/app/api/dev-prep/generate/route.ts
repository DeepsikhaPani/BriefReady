import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateJson } from "@/lib/analysis/gemini-client";
import { buildDeterministicTestCases, buildDeterministicUserStories } from "@/lib/analysis/dev-prep";
import { AIDevPrepSchema, DEV_PREP_SYSTEM_PROMPT } from "@/lib/analysis/dev-prep-ai";
import { guardJsonRequest } from "@/lib/security/guard";
import { RequirementItem } from "@/types/analysis";

const ReqInputSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(300),
  description: z.string().min(1).max(2000),
  category: z.string().min(1).max(120),
  status: z.enum(["confirmed", "unclear", "missing"]),
  priority: z.enum(["high", "medium", "low"]),
  evidence: z.string().max(2000).nullable().optional(),
});

const DevPrepRequestSchema = z.object({
  projectTitle: z.string().min(1).max(300),
  requirements: z.array(ReqInputSchema).min(1).max(60),
});

export async function POST(request: NextRequest) {
  const guard = await guardJsonRequest(request, { scope: "ai_tool", maxBytes: 160 * 1024 });
  if (!guard.ok) return guard.response;
  try {
    const parsed = DevPrepRequestSchema.safeParse(guard.body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request.", code: "INVALID_INPUT" }, { status: 400 });
    }

    const reqs = parsed.data.requirements as RequirementItem[];
    const confirmed = reqs.filter((r) => r.status === "confirmed");
    const targetReqs = confirmed.length > 0 ? confirmed : reqs.slice(0, 8);
    const knownIds = new Set(targetReqs.map((r) => r.id));

    const ai = await generateJson({
      systemPrompt: DEV_PREP_SYSTEM_PROMPT,
      userPrompt: JSON.stringify({
        projectTitle: parsed.data.projectTitle,
        requirements: targetReqs.map((r) => ({ id: r.id, title: r.title, description: r.description, category: r.category, priority: r.priority })),
      }),
      maxOutputTokens: 4096,
      timeoutMs: 30_000,
    });

    const aiParsed = ai.ok ? AIDevPrepSchema.safeParse(ai.data) : null;
    if (ai.ok && aiParsed?.success) {
      const userStories = aiParsed.data.userStories
        .filter((s) => knownIds.has(s.relatedRequirementId))
        .map((s, idx) => ({
          id: `US-${String(idx + 1).padStart(3, "0")}`,
          relatedRequirementId: s.relatedRequirementId,
          role: s.role,
          functionality: s.functionality,
          benefit: s.benefit,
          formattedStory: `As a ${s.role}, I want ${s.functionality}, so that ${s.benefit}.`,
          acceptanceCriteria: s.acceptanceCriteria,
          source: "ai_generated" as const,
          verified: false,
        }));

      const testCases = aiParsed.data.testCases
        .filter((tc) => knownIds.has(tc.relatedRequirementId))
        .map((tc, idx) => ({
          id: `TC-${String(idx + 1).padStart(3, "0")}`,
          relatedRequirementId: tc.relatedRequirementId,
          scenario: tc.scenario,
          preconditions: tc.preconditions,
          steps: tc.steps,
          expectedResult: tc.expectedResult,
          priority: tc.priority,
          source: "ai_generated" as const,
          verified: false,
        }));

      if (userStories.length > 0) {
        return NextResponse.json({ userStories, testCases, mode: "ai", model: ai.model });
      }
    }

    return NextResponse.json({
      userStories: buildDeterministicUserStories(reqs),
      testCases: buildDeterministicTestCases(reqs),
      mode: "fallback",
      fallbackReason: !ai.ok ? ai.reason : "The AI reply did not match the expected format.",
    });
  } finally {
    await guard.release();
  }
}
