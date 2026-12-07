import {
  AnalysisResult,
  ConfirmedDeliverableItem,
  RequirementCategory,
  RequirementItem,
} from "@/types/analysis";
import {
  AdvancedChecklistTask,
  AssumptionItem,
  CompletenessBreakdown,
  ContradictionItem,
  DependencyEdge,
  DuplicateGroup,
  EnhancedRequirementMeta,
  EpistemicLabel,
  MoSCoWPriority,
  QuestionStateRecord,
  RequirementClassification,
  RiskItem,
} from "@/types/project";

const CATEGORY_TO_CLASSIFICATION: Record<
  RequirementCategory,
  RequirementClassification
> = {
  "Project overview": "Business Requirements",
  "Project type": "Business Requirements",
  "Pages or screens": "User Requirements",
  "Features and functionality": "Functional Requirements",
  "Design requirements": "Design Requirements",
  "Technical constraints": "Technical Constraints",
  Deliverables: "Business Requirements",
  "Deadline and milestones": "Business Requirements",
  "Content and assets": "Design Requirements",
  "Client responsibilities": "Business Requirements",
  "Developer responsibilities": "Technical Constraints",
  Budget: "Business Requirements",
  "Acceptance criteria": "Non-Functional Requirements",
  "Other explicit constraints": "Non-Functional Requirements",
};

function inferClassification(req: RequirementItem): RequirementClassification {
  const lower = `${req.title} ${req.description}`.toLowerCase();
  if (
    /\b(auth|login|password|encrypt|privacy|gdpr|rbac|permission|security|ssl|oauth|2fa)\b/.test(
      lower
    )
  ) {
    return "Security Requirements";
  }
  if (
    /\b(performance|fast|speed|latency|uptime|accessibility|wcag|seo|scalable|responsive|sla)\b/.test(
      lower
    )
  ) {
    return "Non-Functional Requirements";
  }
  return CATEGORY_TO_CLASSIFICATION[req.category] ?? "Functional Requirements";
}

function suggestMoSCoW(req: RequirementItem): MoSCoWPriority {
  if (req.priority === "high" && req.status === "confirmed") return "must_have";
  if (req.priority === "high") return "should_have";
  if (req.priority === "medium") return "should_have";
  return "could_have";
}

function inferEpistemicLabel(req: RequirementItem): EpistemicLabel {
  if (req.status === "confirmed" && req.evidenceVerified) {
    return "explicitly_stated";
  }
  if (req.status === "unclear") {
    return "ai_interpretation";
  }
  return "unconfirmed_assumption";
}

export function buildInitialRequirementMeta(
  requirements: RequirementItem[],
  existing: Record<string, EnhancedRequirementMeta> = {}
): Record<string, EnhancedRequirementMeta> {
  const next: Record<string, EnhancedRequirementMeta> = { ...existing };
  for (const req of requirements) {
    if (!next[req.id]) {
      next[req.id] = {
        requirementId: req.id,
        classification: inferClassification(req),
        moscow: suggestMoSCoW(req),
        moscowConfirmedByUser: false,
        epistemicLabel: inferEpistemicLabel(req),
        notes: "",
        originalStatement: req.evidence ?? undefined,
      };
    } else {
      // Keep user overrides, only refresh epistemic label if evidence/status changed
      next[req.id] = {
        ...next[req.id],
        epistemicLabel:
          req.status === "confirmed" && req.evidenceVerified
            ? "explicitly_stated"
            : next[req.id].epistemicLabel,
        originalStatement: req.evidence ?? next[req.id].originalStatement,
      };
    }
  }
  return next;
}

export function computeCompletenessBreakdown(
  analysis: AnalysisResult | null,
  questionStates: Record<string, QuestionStateRecord> = {},
  contradictions: ContradictionItem[] = []
): CompletenessBreakdown {
  if (!analysis) {
    return {
      overallPercentage: 0,
      confirmedCount: 0,
      unclearCount: 0,
      missingCount: 0,
      unresolvedQuestionsCount: 0,
      openContradictionsCount: 0,
      withAcceptanceCriteriaCount: 0,
      methodologyNote:
        "Calculated transparently from confirmed requirement coverage, resolved questions, absence of open contradictions, and acceptance criteria presence.",
      factors: [],
    };
  }

  const reqs = analysis.requirements;
  const totalReqs = Math.max(reqs.length, 1);
  const confirmedCount = reqs.filter((r) => r.status === "confirmed").length;
  const unclearCount = reqs.filter((r) => r.status === "unclear").length;
  const missingCount = reqs.filter((r) => r.status === "missing").length;

  const totalQuestions = analysis.clarificationQuestions.length;
  const resolvedQuestions = analysis.clarificationQuestions.filter((q) => {
    const st = questionStates[q.id]?.status;
    return st === "answered" || st === "not_applicable";
  }).length;
  const unresolvedQuestionsCount = totalQuestions - resolvedQuestions;

  const openContradictionsCount = contradictions.filter(
    (c) => c.resolutionStatus === "open"
  ).length;

  const hasAcceptanceCriteria =
    analysis.brief.acceptanceCriteria.isConfirmed &&
    analysis.brief.acceptanceCriteria.value.trim().length > 0 &&
    analysis.brief.acceptanceCriteria.value.trim().toLowerCase() !==
      "to be confirmed";

  const hasTimeline = analysis.brief.confirmedTimeline.isConfirmed;
  const hasBudget = reqs.some(
    (r) => r.category === "Budget" && r.status === "confirmed"
  );

  // 1. Requirement confirmation coverage (45 pts)
  const reqScore = Math.round((confirmedCount / totalReqs) * 45);

  // 2. Clarification resolution (25 pts)
  const questionScore =
    totalQuestions === 0
      ? 25
      : Math.round((resolvedQuestions / totalQuestions) * 25);

  // 3. Conflict-free specification (15 pts)
  const conflictPenalty = Math.min(15, openContradictionsCount * 5);
  const conflictScore = 15 - conflictPenalty;

  // 4. Measurable acceptance criteria & core constraints (15 pts)
  const criteriaScore =
    (hasAcceptanceCriteria ? 7 : 0) +
    (hasTimeline ? 4 : 0) +
    (hasBudget ? 4 : 0);

  const overallPercentage = Math.max(
    0,
    Math.min(100, reqScore + questionScore + conflictScore + criteriaScore)
  );

  return {
    overallPercentage,
    confirmedCount,
    unclearCount,
    missingCount,
    unresolvedQuestionsCount,
    openContradictionsCount,
    withAcceptanceCriteriaCount: hasAcceptanceCriteria ? confirmedCount : 0,
    methodologyNote:
      "Weighted rubric: 45% confirmed requirement ratio, 25% resolved clarification questions, 15% conflict-free consistency, 15% verified acceptance criteria, timeline & budget.",
    factors: [
      {
        label: "Confirmed Requirements",
        score: reqScore,
        maxScore: 45,
        detail: `${confirmedCount} of ${reqs.length} requirements have verified evidence and confirmed status.`,
      },
      {
        label: "Clarification Resolution",
        score: questionScore,
        maxScore: 25,
        detail:
          totalQuestions === 0
            ? "No open clarification questions."
            : `${resolvedQuestions} of ${totalQuestions} clarification questions resolved.`,
      },
      {
        label: "Consistency (No Open Conflicts)",
        score: conflictScore,
        maxScore: 15,
        detail:
          openContradictionsCount === 0
            ? "No unresolved contradictions detected."
            : `${openContradictionsCount} open contradiction(s) need client resolution (-5 pts each).`,
      },
      {
        label: "Acceptance Criteria & Constraints",
        score: criteriaScore,
        maxScore: 15,
        detail: `Acceptance criteria: ${hasAcceptanceCriteria ? "Confirmed" : "Missing"} · Timeline: ${hasTimeline ? "Confirmed" : "Missing"} · Budget: ${hasBudget ? "Confirmed" : "Missing"}`,
      },
    ],
  };
}

interface ConflictRule {
  id: string;
  patternA: RegExp;
  patternB: RegExp;
  explanation: string;
  potentialImpact: string;
  suggestedQuestion: string;
}

const CONFLICT_RULES: ConflictRule[] = [
  {
    id: "offline-vs-online",
    patternA: /\b(offline|without internet|no internet|local-only)\b/i,
    patternB: /\b(real-time sync|live cloud|online-only|stripe|razorpay|cloud api|webhook)\b/i,
    explanation:
      "The request asks for offline capability while also requiring online-only cloud or payment integrations.",
    potentialImpact:
      "Requires defining an offline-first queue/sync architecture or scoping which features work offline.",
    suggestedQuestion:
      "Which specific workflows must function offline, and how should conflicts be handled when reconnecting?",
  },
  {
    id: "unlimited-vs-budget",
    patternA: /\b(unlimited storage|unlimited users|unlimited scale|infinite)\b/i,
    patternB: /\b(fixed budget|low budget|minimal cost|under \$|free tier|limited budget)\b/i,
    explanation:
      "Unlimited resource expectations conflict with a constrained or fixed budget.",
    potentialImpact:
      "Infrastructure and storage costs may exceed the client's budget ceiling without usage caps.",
    suggestedQuestion:
      "What expected user volume and storage limits should we design for within the target budget?",
  },
  {
    id: "privacy-vs-public",
    patternA: /\b(complete privacy|strictly private|confidential|zero public|gdpr|hipaa)\b/i,
    patternB: /\b(public access|publicly visible|no login required|open to everyone|public directory)\b/i,
    explanation:
      "Strict privacy/confidentiality requirements appear alongside public or unauthenticated access.",
    potentialImpact:
      "Risk of exposing protected data if access boundaries between public and private views are not defined.",
    suggestedQuestion:
      "Which data fields should be publicly accessible versus restricted to authenticated users?",
  },
  {
    id: "fast-timeline-vs-complex-scope",
    patternA: /\b(next week|few days|asap|urgent|1 week|2 weeks)\b/i,
    patternB: /\b(mobile app|admin dashboard|payment|multi-tenant|ai|analytics|marketplace)\b/i,
    explanation:
      "An aggressive delivery timeline is paired with a multi-module feature scope.",
    potentialImpact:
      "High risk of missed deadlines or compromised quality unless an MVP phase is agreed.",
    suggestedQuestion:
      "Should we split delivery into a Phase 1 MVP for the target date and a Phase 2 for secondary modules?",
  },
];

export function detectContradictions(
  analysis: AnalysisResult,
  existing: ContradictionItem[] = []
): ContradictionItem[] {
  const existingById = new Map(existing.map((c) => [c.id, c]));
  const text = analysis.originalRequest;
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const detected: ContradictionItem[] = [];

  for (const rule of CONFLICT_RULES) {
    const matchA = sentences.find((s) => rule.patternA.test(s));
    const matchB = sentences.find((s) => rule.patternB.test(s));
    if (matchA && matchB) {
      const id = `conflict-${rule.id}`;
      const prev = existingById.get(id);
      const relatedIds = analysis.requirements
        .filter(
          (r) =>
            rule.patternA.test(`${r.title} ${r.description}`) ||
            rule.patternB.test(`${r.title} ${r.description}`)
        )
        .map((r) => r.id);

      detected.push({
        id,
        statementA: matchA,
        statementB: matchB,
        relatedRequirementIds: relatedIds,
        explanation: rule.explanation,
        potentialImpact: rule.potentialImpact,
        suggestedQuestion: rule.suggestedQuestion,
        resolutionStatus: prev?.resolutionStatus ?? "open",
        resolutionNote: prev?.resolutionNote,
      });
    }
  }

  // Preserve any custom/AI-added contradictions not in the heuristic list
  for (const item of existing) {
    if (!detected.some((d) => d.id === item.id)) {
      detected.push(item);
    }
  }

  return detected;
}

function tokenize(text: string): Set<string> {
  const stopWords = new Set([
    "the",
    "a",
    "an",
    "and",
    "or",
    "for",
    "to",
    "of",
    "in",
    "on",
    "with",
    "should",
    "must",
    "need",
    "user",
    "system",
  ]);
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w))
  );
}

export function detectDuplicates(
  requirements: RequirementItem[],
  existing: DuplicateGroup[] = []
): DuplicateGroup[] {
  const existingByKey = new Map(
    existing.map((g) => [[...g.requirementIds].sort().join("|"), g])
  );
  const groups: DuplicateGroup[] = [];

  for (let i = 0; i < requirements.length; i++) {
    for (let j = i + 1; j < requirements.length; j++) {
      const a = requirements[i];
      const b = requirements[j];
      const tokensA = tokenize(`${a.title} ${a.description}`);
      const tokensB = tokenize(`${b.title} ${b.description}`);
      if (tokensA.size === 0 || tokensB.size === 0) continue;

      let intersection = 0;
      for (const t of tokensA) {
        if (tokensB.has(t)) intersection++;
      }
      const union = new Set([...tokensA, ...tokensB]).size;
      const similarity = union === 0 ? 0 : intersection / union;

      if (similarity >= 0.45) {
        const ids = [a.id, b.id].sort();
        const key = ids.join("|");
        const prev = existingByKey.get(key);
        groups.push({
          id: prev?.id ?? `dup-${ids.join("-")}`,
          requirementIds: ids,
          similarityReason: `High keyword overlap (${Math.round(similarity * 100)}%) between "${a.title}" and "${b.title}".`,
          status: prev?.status ?? "pending",
        });
      }
    }
  }

  return groups;
}

export function detectAssumptions(
  analysis: AnalysisResult,
  existing: AssumptionItem[] = []
): AssumptionItem[] {
  const existingById = new Map(existing.map((a) => [a.id, a]));
  const items: AssumptionItem[] = [];

  for (const req of analysis.requirements) {
    if (!req.evidenceVerified || req.status !== "confirmed") {
      const id = `assumption-${req.id}`;
      const prev = existingById.get(id);
      items.push({
        id,
        statement: `${req.title}: ${req.description}`,
        classification:
          req.status === "unclear"
            ? "ai_interpretation"
            : "unconfirmed_assumption",
        relatedRequirementId: req.id,
        rationale:
          req.reason ||
          "Not backed by an exact confirmed client quotation; requires client confirmation.",
        confirmed: prev?.confirmed ?? false,
      });
    }
  }

  return items;
}

export function detectDependencies(
  requirements: RequirementItem[]
): DependencyEdge[] {
  const edges: DependencyEdge[] = [];
  const findByPattern = (re: RegExp) =>
    requirements.filter((r) => re.test(`${r.title} ${r.description}`));

  const authReqs = findByPattern(/\b(auth|login|account|sign in|signup|role)\b/i);
  const protectedReqs = findByPattern(
    /\b(dashboard|admin|profile|order|checkout|payment|booking|saved)\b/i
  );

  for (const dep of protectedReqs) {
    for (const base of authReqs) {
      if (dep.id !== base.id) {
        edges.push({
          id: `dep-${dep.id}-${base.id}`,
          fromRequirementId: dep.id,
          toRequirementId: base.id,
          relationship: `"${dep.title}" depends on "${base.title}" for user identity/access.`,
        });
      }
    }
  }

  const paymentReqs = findByPattern(/\b(payment|stripe|razorpay|checkout|billing)\b/i);
  const orderReqs = findByPattern(/\b(order|cart|invoice|subscription|booking)\b/i);
  for (const order of orderReqs) {
    for (const pay of paymentReqs) {
      if (order.id !== pay.id) {
        edges.push({
          id: `dep-${order.id}-${pay.id}`,
          fromRequirementId: order.id,
          toRequirementId: pay.id,
          relationship: `"${order.title}" integrates with "${pay.title}".`,
        });
      }
    }
  }

  return edges.slice(0, 12);
}

export function detectRisks(
  analysis: AnalysisResult,
  contradictions: ContradictionItem[]
): RiskItem[] {
  const risks: RiskItem[] = [];

  if (
    !analysis.brief.confirmedTimeline.isConfirmed ||
    analysis.brief.confirmedTimeline.value.toLowerCase().includes("to be confirmed")
  ) {
    risks.push({
      id: "risk-timeline",
      title: "Unconfirmed delivery timeline",
      category: "unclear_timelines",
      severity: "high",
      explanation:
        "No concrete target launch date or milestone schedule is confirmed in the client request.",
      affectedRequirementIds: [],
      recommendedClarification:
        "Confirm target launch date, MVP milestones, and review windows.",
      status: "open",
    });
  }

  const hasBudget = analysis.requirements.some(
    (r) => r.category === "Budget" && r.status === "confirmed"
  );
  if (!hasBudget) {
    risks.push({
      id: "risk-budget",
      title: "Unconfirmed budget constraints",
      category: "unconfirmed_budget",
      severity: "high",
      explanation:
        "Budget range or commercial constraints are not explicitly confirmed.",
      affectedRequirementIds: [],
      recommendedClarification:
        "Clarify target budget ceiling and third-party service cost expectations.",
      status: "open",
    });
  }

  const openConflicts = contradictions.filter(
    (c) => c.resolutionStatus === "open"
  );
  if (openConflicts.length > 0) {
    risks.push({
      id: "risk-conflicts",
      title: `${openConflicts.length} unresolved requirement conflict(s)`,
      category: "conflicting_decisions",
      severity: "critical",
      explanation: openConflicts.map((c) => c.explanation).join(" "),
      affectedRequirementIds: openConflicts.flatMap(
        (c) => c.relatedRequirementIds
      ),
      recommendedClarification:
        "Resolve conflicting statements with the client before architecture sign-off.",
      status: "open",
    });
  }

  if (!analysis.brief.acceptanceCriteria.isConfirmed) {
    risks.push({
      id: "risk-acceptance",
      title: "Missing measurable acceptance criteria",
      category: "missing_requirements",
      severity: "medium",
      explanation:
        "Without measurable acceptance criteria, sign-off and QA completion criteria remain subjective.",
      affectedRequirementIds: [],
      recommendedClarification:
        "Define measurable acceptance criteria for core user flows and performance targets.",
      status: "open",
    });
  }

  const techUnclear = analysis.requirements.filter(
    (r) => r.category === "Technical constraints" && r.status !== "confirmed"
  );
  if (techUnclear.length > 0) {
    risks.push({
      id: "risk-tech",
      title: "Unclear technical constraints or integrations",
      category: "unclear_technical_constraints",
      severity: "medium",
      explanation: `${techUnclear.length} technical requirement(s) lack confirmed specifications.`,
      affectedRequirementIds: techUnclear.map((r) => r.id),
      recommendedClarification:
        "Confirm hosting, stack, and third-party API/integration requirements.",
      status: "open",
    });
  }

  return risks;
}

export function deliverablesToChecklistTasks(
  deliverables: ConfirmedDeliverableItem[]
): AdvancedChecklistTask[] {
  return deliverables.map((d, idx) => ({
    id: d.id,
    title: d.title,
    description: d.description,
    priority: "medium",
    status: d.completed ? "completed" : "todo",
    category: "Deliverables",
    notes: d.notes,
    completed: d.completed,
    source: d.source === "user" ? "manual" : "extracted",
    evidence: d.evidence,
    evidenceVerified: d.evidenceVerified,
    order: idx,
  }));
}

function lowerFirstWord(text: string): string {
  // Keep acronyms and product names as written ("SSO", "WordPress").
  return /^[A-Z][a-z]/.test(text) && !/^[A-Z][a-z]+[A-Z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

/** A task title that says what to do, not "Implement: <requirement>". */
export function taskTitleForRequirement(req: Pick<RequirementItem, "title" | "category" | "status">): string {
  const title = req.title.trim();
  if (req.status !== "confirmed") return `Clarify with the client: ${lowerFirstWord(title)}`;
  const named = title.match(/^(?:Named system or standard|Technical requirement):\s*(.+)$/i)?.[1];
  if (named) return `Confirm access and scope for ${named}`;
  switch (req.category) {
    case "Pages or screens":
      return `Design and build the ${lowerFirstWord(title)}`;
    case "Features and functionality":
      return `Build ${lowerFirstWord(title)}`;
    case "Design requirements":
      return `Design: ${lowerFirstWord(title)}`;
    case "Technical constraints":
      return `Set up and verify: ${lowerFirstWord(title)}`;
    case "Deadline and milestones":
      return `Plan the schedule around: ${lowerFirstWord(title)}`;
    case "Budget":
      return `Keep the estimate within: ${lowerFirstWord(title)}`;
    case "Content and assets":
    case "Client responsibilities":
      return `Collect from the client: ${lowerFirstWord(title)}`;
    case "Project type":
    case "Project overview":
      return `Set up the project: ${lowerFirstWord(title)}`;
    default:
      return `Deliver: ${lowerFirstWord(title)}`;
  }
}

/**
 * Checklist tasks from the requirements: confirmed ones become build tasks, unclear ones become
 * "clarify with the client" tasks so nothing ambiguous is silently built or silently dropped.
 */
export function generateAITasksFromConfirmedRequirements(
  requirements: RequirementItem[],
  existingTasks: AdvancedChecklistTask[]
): AdvancedChecklistTask[] {
  const existingReqIds = new Set(
    existingTasks.map((t) => t.relatedRequirementId).filter(Boolean)
  );
  const existingTitles = new Set(
    existingTasks.map((t) => t.title.toLowerCase())
  );

  const generated: AdvancedChecklistTask[] = [];
  let orderOffset = existingTasks.length;

  for (const req of requirements) {
    if (req.status !== "confirmed" && req.status !== "unclear") continue;
    if (existingReqIds.has(req.id)) continue;
    const candidateTitle = taskTitleForRequirement(req);
    if (existingTitles.has(candidateTitle.toLowerCase())) continue;
    const clarify = req.status === "unclear";

    generated.push({
      id: `ai-task-${req.id}`,
      title: candidateTitle,
      description: clarify ? req.reason || req.description : req.description,
      relatedRequirementId: req.id,
      priority: req.priority,
      status: "todo",
      category: clarify ? "Clarification" : req.category,
      notes: clarify
        ? `Not confirmed yet. Ask the client before building "${req.title}".`
        : `From the confirmed requirement "${req.title}".`,
      completed: false,
      source: "ai_generated",
      evidence: req.evidence,
      evidenceVerified: req.evidenceVerified,
      order: orderOffset++,
    });
  }

  return generated;
}
