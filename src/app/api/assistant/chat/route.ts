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
  keyFacts: z
    .array(z.object({ label: z.string(), value: z.string().nullable(), status: z.string() }))
    .max(20)
    .default([]),
  nextActions: z.array(z.string().max(200)).max(10).default([]),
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

const SECTIONS = ["summary", "request", "requirements", "questions", "deliver"] as const;

/** Changes the assistant can propose. The workspace shows each one and only applies it if the user approves. */
const AssistantActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("answer_question"), questionId: z.string(), answer: z.string().min(1).max(1000) }),
  z.object({ type: z.literal("record_decision"), text: z.string().min(1).max(500) }),
  z.object({
    type: z.literal("add_requirement"),
    title: z.string().min(1).max(120),
    description: z.string().max(600).default(""),
  }),
  z.object({ type: z.literal("open_section"), section: z.enum(SECTIONS) }),
  z.object({
    type: z.literal("set_request"),
    text: z.string().min(1).max(15000),
    mode: z.enum(["replace", "append"]).default("append"),
  }),
  z.object({ type: z.literal("analyze_request") }),
]);

type AssistantAction = z.infer<typeof AssistantActionSchema>;

const AssistantResponseSchema = z.object({
  reply: z.string().min(1),
  detectedDecision: z.string().nullable().optional(),
  suggestedFollowUps: z.array(z.string()).max(4).optional().default([]),
  actions: z
    .array(z.unknown())
    .optional()
    .default([])
    .transform((list) =>
      list.flatMap((a) => {
        const parsed = AssistantActionSchema.safeParse(a);
        return parsed.success ? [parsed.data] : [];
      })
    ),
});

const SECTION_WORDS: Array<[RegExp, (typeof SECTIONS)[number]]> = [
  [/(question|questions|ask the client)/i, "questions"],
  [/(requirement|requirements|scope)/i, "requirements"],
  [/(export|share|brief|checklist|deliver)/i, "deliver"],
  [/(request|message|original)/i, "request"],
  [/(summary|overview|next steps?)/i, "summary"],
];

function detectSectionHeuristic(input: string): (typeof SECTIONS)[number] | null {
  if (!/(open|go to|show( me)?|take me to|navigate)/i.test(input)) return null;
  return SECTION_WORDS.find(([re]) => re.test(input))?.[1] ?? null;
}

function detectDecisionHeuristic(input: string): string | null {
  const match = input.match(
    /(?:we(?:'ve| have)? decided to|we will use|let(?:'s| us) use|confirmed that|approved|going with)\s+(.+)/i
  );
  return match ? match[1].trim().replace(/[.]+$/, "") : null;
}

const ANALYZE_COMMAND_RE =
  /(?!.*\bhow\s+does\b)(?:\b(?:analyze|analyse)\b(?:\s+(?:my|the|this))?(?:\s+(?:request|review|brief|prompt|requirements?|website|project|it|now))?|\b(?:run|start|trigger)\s+(?:the\s+)?analysis\b)/i;

const NEW_PROJECT_INTENT_RE =
  /\b(?:i\s+need|i\s+want|build|create|make|develop|design)\s+(?:a|an)\s+(?:modern\s+|simple\s+|new\s+)?(?:[a-z]+\s+){0,3}(?:website|web\s*app|e-?commerce|portfolio|landing\s+page|app|platform|portal|store|shop)\b/i;

const REQUIREMENT_INTENT_RE =
  /\b(?:i\s+need|i\s+want|build|create|make|develop|design|need\s+a|want\s+a|it\s+should\s+have|customers?\s+should|users?\s+should|also\s+need|website|web\s*app|e-?commerce|portfolio|landing\s+page|dashboard|admin\s+panel|booking|reservations?|menu|online\s+ordering|login|authentication|checkout|payment)\b/i;

function buildFallbackReply(
  data: z.infer<typeof AssistantChatSchema>
): {
  reply: string;
  detectedDecision: string | null;
  suggestedFollowUps: string[];
  actions?: AssistantAction[];
} {
  const lower = data.message.toLowerCase();
  const confirmed = data.requirements.filter((r) => r.status === "confirmed");
  const unclear = data.requirements.filter((r) => r.status !== "confirmed");
  const decision = detectDecisionHeuristic(data.message);
  const section = detectSectionHeuristic(data.message);
  const wantsAnalyze = ANALYZE_COMMAND_RE.test(data.message);
  const hasExistingRequest = data.requestText.trim().length > 0;

  if (wantsAnalyze) {
    const cleaned = data.message
      .replace(ANALYZE_COMMAND_RE, "")
      .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "")
      .trim();
    const actions: AssistantAction[] = [];
    if (cleaned.length >= 12 && REQUIREMENT_INTENT_RE.test(cleaned)) {
      actions.push({
        type: "set_request",
        text: cleaned,
        mode: hasExistingRequest ? "append" : "replace",
      });
    }
    actions.push({ type: "analyze_request" });
    const canAnalyze = hasExistingRequest || actions.some((a) => a.type === "set_request");
    return {
      reply: canAnalyze
        ? "Starting the analysis on your request now. I will take you to the Summary page once it finishes."
        : "Please tell me what kind of website or app you need first, and then I can analyze it.",
      detectedDecision: null,
      suggestedFollowUps: canAnalyze ? [] : ["I need a website for my business"],
      actions: canAnalyze ? actions : [],
    };
  }

  if (
    REQUIREMENT_INTENT_RE.test(data.message) &&
    !lower.includes("how does briefready") &&
    !lower.includes("what should i") &&
    !lower.includes("summarize") &&
    !lower.includes("risk")
  ) {
    const isNewProject = NEW_PROJECT_INTENT_RE.test(data.message);
    const mode = hasExistingRequest && !isNewProject ? "append" : "replace";
    return {
      reply:
        mode === "append"
          ? "I added those details to your request on the Request page. You can add more requirements or say \"Analyze my request\" when ready."
          : "I captured your project description on the Request page. You can add more details or say \"Analyze my request\" when ready.",
      detectedDecision: null,
      suggestedFollowUps: [
        "Analyze my request",
        "I also need an admin dashboard",
      ],
      actions: [{ type: "set_request", text: data.message, mode }],
    };
  }

  if (section) {
    return {
      reply: `Opening ${section === "deliver" ? "Brief & export" : section}.`,
      detectedDecision: null,
      suggestedFollowUps: ["What should I do next?"],
      actions: [{ type: "open_section", section }],
    };
  }

  if (decision) {
    return {
      reply: `That sounds like a decision: "${decision}". Approve it below and I'll add it to the brief.`,
      detectedDecision: decision,
      actions: [{ type: "record_decision", text: decision }],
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

  if (lower.includes("next") && data.nextActions.length > 0) {
    return {
      reply: `Here's what to do next:\n${data.nextActions
        .slice(0, 3)
        .map((a, i) => `${i + 1}. ${a}`)
        .join("\n")}`,
      detectedDecision: null,
      suggestedFollowUps: ["Open questions", "What is still missing?"],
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
    `You are the BriefReady assistant. You help a freelancer turn a client request into a scoped, agreed project. Your replies may be read aloud, so write in plain spoken sentences: short, no markdown headings, no tables; a short numbered list is fine when listing steps.
Use ONLY the provided project context (client request, requirements, open questions with ids, key facts, risks, next actions, checklist). Never invent facts or present assumptions as confirmed.

Turn what the user says into actions when it fits. Navigation, request updates, and analysis triggers run immediately; requirement/decision/question edits wait for user approval.
- If the user describes a brand-new website/app they want built (e.g. "I need a website for my restaurant", "Build an e-commerce website for clothing"), add {"type":"set_request","text":<their exact stated requirement(s) preserving all details without inventing anything>,"mode":"replace"} so it replaces any old sample or previous unrelated project.
- If the user adds more features/details to the current request (e.g. "It should have online ordering", "Customers should be able to book tables", "I also need an admin dashboard"), add {"type":"set_request","text":<ONLY the newly added details from this message>,"mode":<if requestText is non-empty, "append", else "replace">}.
- If the user asks to analyze/analyse the request (including voice phrasings like "Analyze my request", "Analyse my review", "Analyze and say the requirements", "Run analysis"), you MUST include {"type":"analyze_request"} in actions (after set_request if this same message also added requirements). Never say you are analyzing unless {"type":"analyze_request"} is in actions. If requestText is empty and no requirements were given, do NOT add analyze_request—ask them to describe the project first.
- If the user reports a client answer (e.g. "the client said launch is 1 March"), add {"type":"answer_question","questionId":<id of the matching open question>,"answer":<the answer in plain words>}. Check every open question: one message can answer several, so add one answer_question per question it answers (a budget figure answers the budget question, a payment provider answers the payment question).
- Prefer answer_question over record_decision whenever an open question covers the point; use record_decision only for decisions no open question covers.
- If the user states a project decision (payment provider, stack, scope rule, pricing), add {"type":"record_decision","text":<one-sentence decision>} and also set "detectedDecision" to that text.
- If the user asks to add new scope to an already-analyzed brief, add {"type":"add_requirement","title":<short title>,"description":<one sentence>}.
- If the user asks to see a part of the workspace, add {"type":"open_section","section":"summary"|"request"|"requirements"|"questions"|"deliver"}.
Otherwise return an empty actions array. Never propose an action the user did not ask for or report.

Return JSON with keys: reply (string, under 90 words), detectedDecision (string|null), suggestedFollowUps (up to 3 short prompts the user might say next), actions (array).`,
    JSON.stringify({
      projectName: parsed.data.projectName,
      projectDescription: parsed.data.projectDescription,
      requestText: parsed.data.requestText.slice(0, 4000),
      requirements: parsed.data.requirements.slice(0, 30),
      openQuestions: parsed.data.openQuestions.slice(0, 15),
      keyFacts: parsed.data.keyFacts,
      nextActions: parsed.data.nextActions,
      contradictions: parsed.data.contradictions,
      risks: parsed.data.risks,
      checklistSummary: parsed.data.checklistSummary,
      recentHistory: parsed.data.history.slice(-6),
      userMessage: parsed.data.message,
    }),
    1500
  );

  const aiParsed = AssistantResponseSchema.safeParse(aiRaw);
  if (aiParsed.success) {
    const isNewProject = NEW_PROJECT_INTENT_RE.test(parsed.data.message);
    const actions = aiParsed.data.actions.map((a) =>
      a.type === "set_request" && isNewProject ? { ...a, mode: "replace" as const } : a
    );
    const hasRequestContent =
      parsed.data.requestText.trim().length > 0 ||
      actions.some((a) => a.type === "set_request");
    if (
      ANALYZE_COMMAND_RE.test(parsed.data.message) &&
      hasRequestContent &&
      !actions.some((a) => a.type === "analyze_request")
    ) {
      actions.push({ type: "analyze_request" });
    }
    return NextResponse.json({
      ...aiParsed.data,
      actions,
      mode: "ai",
    });
  }

  return NextResponse.json({
    ...buildFallbackReply(parsed.data),
    mode: "fallback",
  });
}
