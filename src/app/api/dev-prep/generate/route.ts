import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { callGeminiJson } from "@/lib/analysis/gemini-client";
import {
  buildDeterministicTestCases,
  buildDeterministicUserStories,
} from "@/lib/analysis/dev-prep";
import { RequirementItem } from "@/types/analysis";

const ReqInputSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  status: z.enum(["confirmed", "unclear", "missing"]),
  priority: z.enum(["high", "medium", "low"]),
  evidence: z.string().nullable().optional(),
});

const DevPrepRequestSchema = z.object({
  projectTitle: z.string().min(1),
  requirements: z.array(ReqInputSchema).min(1).max(60),
});

const AIDevPrepSchema = z.object({
  userStories: z.array(
    z.object({
      relatedRequirementId: z.string().min(1),
      role: z.string().min(1),
      functionality: z.string().min(1),
      benefit: z.string().min(1),
      acceptanceCriteria: z.array(z.string().min(1)).min(1),
    })
  ),
  testCases: z.array(
    z.object({
      relatedRequirementId: z.string().min(1),
      scenario: z.string().min(1),
      preconditions: z.array(z.string().min(1)).min(1),
      steps: z.array(z.string().min(1)).min(1),
      expectedResult: z.string().min(1),
      priority: z.enum(["high", "medium", "low"]).default("medium"),
    })
  ),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = DevPrepRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const reqs = parsed.data.requirements as RequirementItem[];
  const confirmed = reqs.filter((r) => r.status === "confirmed");
  const targetReqs = confirmed.length > 0 ? confirmed : reqs.slice(0, 8);

  const aiRaw = await callGeminiJson(
    `You are a senior product manager and QA lead. Convert the provided approved/confirmed requirements into User Stories ("As a [role], I want [functionality], so that [benefit]") with acceptance criteria, and Test Cases with preconditions, steps, expectedResult, and priority ("high"|"medium"|"low"). Only reference the provided requirement IDs. Return JSON with keys: userStories, testCases.`,
    JSON.stringify({
      projectTitle: parsed.data.projectTitle,
      requirements: targetReqs,
    }),
    2200
  );

  const aiParsed = AIDevPrepSchema.safeParse(aiRaw);
  if (aiParsed.success) {
    const userStories = aiParsed.data.userStories.map((s, idx) => ({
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

    const testCases = aiParsed.data.testCases.map((tc, idx) => ({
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

    return NextResponse.json({ userStories, testCases, mode: "ai" });
  }

  return NextResponse.json({
    userStories: buildDeterministicUserStories(reqs),
    testCases: buildDeterministicTestCases(reqs),
    mode: "fallback",
  });
}
