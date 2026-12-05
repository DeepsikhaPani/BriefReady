import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { callGeminiJson } from "@/lib/analysis/gemini-client";

const AssistantChatSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  projectName: z.string().min(1).max(200),
  projectDescription: z.string().max(2000).default(""),
  requestText: z.string().max(15000).default(""),
  requirements: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        status: z.string(),
        category: z.string(),
        description: z.string(),
      })
    )
    .default([]),
  openQuestions: z
    .array(
      z.object({
        id: z.string(),
        question: z.string(),
        priority: z.string(),
        impactArea: z.string(),
      })
    )
    .default([]),
  contradictions: z
    .array(
      z.object({
        explanation: z.string(),
        suggestedQuestion: z.string(),
      })
    )
    .default([]),
  risks: z
    .array(
      z.object({
        title: z.string(),
        severity: z.string(),
      })
    )
    .default([]),
  checklistSummary: z
    .object({
      total: z.number(),
      completed: z.number(),
    })
    .default({ total: 0, completed: 0 }),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string(),
      })
    )
    .max(20)
    .default([]),
});

const AssistantResponseSchema = z.object({
  reply: z.string().min(1),
  detectedDecision: z.string().nullable().optional(),
  suggestedFollowUps: z.array(z.string()).max(4).optional().default([]),
});

function detectDecisionHeuristic(input: string): string | null {
  const match = input.match(
    /(?:we(?:'ve| have)? decided to|we will use|let(?:'s| us) use|confirmed that|approved|going with)\s+(.+)/i
  );
  return match ? match[1].trim().replace(/[.]+$/, "") : null;
}

function buildFallbackReply(
  data: z.infer<typeof AssistantChatSchema>
): {
  reply: string;
  detectedDecision: string | null;
  suggestedFollowUps: string[];
} {
  const lower = data.message.toLowerCase();
  const confirmed = data.requirements.filter((r) => r.status === "confirmed");
  const unclear = data.requirements.filter((r) => r.status !== "confirmed");
  const decision = detectDecisionHeuristic(data.message);

  if (decision) {
    return {
      reply: `I recognized a confirmed decision: "${decision}". Please approve below before I record it into your Project Brief and Audit History.`,
      detectedDecision: decision,
      suggestedFollowUps: [
        "Summarize my project",
        "Identify the next important decision",
      ],
    };
  }

  if (lower.includes("summarize") || lower.includes("summary")) {
    return {
      reply: `Project "${data.projectName}" has ${data.requirements.length} requirements (${confirmed.length} confirmed, ${unclear.length} unclear/missing), ${data.openQuestions.length} open clarification questions, ${data.contradictions.length} open contradictions, and ${data.checklistSummary.completed}/${data.checklistSummary.total} completed checklist tasks.`,
      detectedDecision: null,
      suggestedFollowUps: [
        "Identify unresolved requirements",
        "Explain technical risks",
      ],
    };
  }

  if (lower.includes("unresolved") || lower.includes("unclear") || lower.includes("missing")) {
    if (unclear.length === 0) {
      return {
        reply: "All extracted requirements are currently confirmed.",
        detectedDecision: null,
        suggestedFollowUps: ["Generate user stories", "Identify the next important decision"],
      };
    }
    return {
      reply: `Unresolved requirements (${unclear.length}):\n${unclear
        .slice(0, 6)
        .map((r) => `• ${r.id} ${r.title} (${r.status}): ${r.description}`)
        .join("\n")}`,
      detectedDecision: null,
      suggestedFollowUps: ["Find conflicting statements", "Identify the next important decision"],
    };
  }

  if (lower.includes("conflict") || lower.includes("contradict")) {
    if (data.contradictions.length === 0) {
      return {
        reply: "No open contradicting statements are currently flagged.",
        detectedDecision: null,
        suggestedFollowUps: ["Explain technical risks"],
      };
    }
    return {
      reply: `Open contradictions (${data.contradictions.length}):\n${data.contradictions
        .map((c) => `• ${c.explanation} Suggested question: "${c.suggestedQuestion}"`)
        .join("\n")}`,
      detectedDecision: null,
      suggestedFollowUps: ["Summarize my project"],
    };
  }

  if (lower.includes("risk")) {
    if (data.risks.length === 0) {
      return {
        reply: "No major project risks are currently flagged.",
        detectedDecision: null,
        suggestedFollowUps: ["Identify the next important decision"],
      };
    }
    return {
      reply: `Identified project risks (${data.risks.length}):\n${data.risks
        .map((r) => `• [${r.severity.toUpperCase()}] ${r.title}`)
        .join("\n")}`,
      detectedDecision: null,
      suggestedFollowUps: ["Summarize my project"],
    };
  }

  if (lower.includes("next") && lower.includes("decision")) {
    const highQ =
      data.openQuestions.find((q) => q.priority === "high") ??
      data.openQuestions[0];
    if (highQ) {
      return {
        reply: `Next highest-impact decision: "${highQ.question}" (Impact: ${highQ.impactArea}, Priority: ${highQ.priority}).`,
        detectedDecision: null,
        suggestedFollowUps: ["Identify unresolved requirements"],
      };
    }
    return {
      reply:
        "All high-priority clarification questions have been addressed. Next step: generate User Stories & Test Cases or send for client approval.",
      detectedDecision: null,
      suggestedFollowUps: ["Summarize my project"],
    };
  }

  return {
    reply: `Based on "${data.projectName}" (${confirmed.length} confirmed / ${data.requirements.length} total requirements, ${data.openQuestions.length} open questions): ask me to summarize scope, explain risks, identify unresolved items, or state a decision to record.`,
    detectedDecision: null,
    suggestedFollowUps: [
      "Summarize my project",
      "Identify unresolved requirements",
      "Explain technical risks",
    ],
  };
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = AssistantChatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid assistant request." },
      { status: 400 }
    );
  }

  const aiRaw = await callGeminiJson(
    `You are BriefReady Copilot, an expert requirements engineering assistant. Answer the user's question concisely using ONLY the provided project context (requirements, open questions, contradictions, risks, checklist, original client request). Never invent facts or claim unverified assumptions as confirmed. If the user states a concrete project decision (e.g., choosing a payment provider, tech stack, timeline, or scope rule), set "detectedDecision" to a concise summary of that decision; otherwise set "detectedDecision" to null. Return JSON with keys: reply (string), detectedDecision (string|null), suggestedFollowUps (array of up to 3 short follow-up prompts).`,
    JSON.stringify({
      projectName: parsed.data.projectName,
      projectDescription: parsed.data.projectDescription,
      requestText: parsed.data.requestText.slice(0, 4000),
      requirements: parsed.data.requirements.slice(0, 30),
      openQuestions: parsed.data.openQuestions.slice(0, 15),
      contradictions: parsed.data.contradictions,
      risks: parsed.data.risks,
      checklistSummary: parsed.data.checklistSummary,
      recentHistory: parsed.data.history.slice(-6),
      userMessage: parsed.data.message,
    }),
    1200
  );

  const aiParsed = AssistantResponseSchema.safeParse(aiRaw);
  if (aiParsed.success) {
    return NextResponse.json({
      ...aiParsed.data,
      mode: "ai",
    });
  }

  return NextResponse.json({
    ...buildFallbackReply(parsed.data),
    mode: "fallback",
  });
}
