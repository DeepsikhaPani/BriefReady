import { withEvidenceOffsets } from "./evidence-spans";
import {
  AmbiguityItem,
  AnalysisMode,
  AnalysisResult,
  BriefListItem,
  ClarificationQuestion,
  ConfirmedDeliverableItem,
  EditableProjectBrief,
  MissingInfoItem,
  PriorityLevel,
  REQUIREMENT_CATEGORIES,
  RequirementCategory,
  RequirementItem,
  UnclearDeliverableItem,
} from "@/types/analysis";
import {
  RawAIAnalysisResponse,
  RawAIAnalysisResponseSchema,
} from "@/lib/schemas/analysis";
import { applyVagueGuard, enrichAnalysis } from "./enrich";

const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const QUOTE_FOLDS: Record<string, string> = {
  "\u2018": "'", "\u2019": "'", "\u201a": "'", "\u201b": "'", "\u2032": "'",
  "\u201c": '"', "\u201d": '"', "\u201e": '"', "\u2033": '"',
  "\u2013": "-", "\u2014": "-", "\u2212": "-", "\u2026": "...",
};

/**
 * Lower-cases, folds smart quotes/dashes and collapses whitespace (incl. NBSP), keeping a map
 * back to the original offsets so the returned quote is always the client's exact text.
 */
function normalizeWithMap(text: string): { text: string; map: number[] } {
  let out = "";
  const map: number[] = [];
  let lastWasSpace = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      if (!lastWasSpace && out.length > 0) {
        out += " ";
        map.push(i);
      }
      lastWasSpace = true;
      continue;
    }
    lastWasSpace = false;
    const folded = (QUOTE_FOLDS[ch] ?? ch).toLowerCase();
    for (const c of folded) {
      out += c;
      map.push(i);
    }
  }
  if (out.endsWith(" ")) {
    out = out.slice(0, -1);
    map.pop();
  }
  return { text: out, map };
}

/**
 * Finds `candidate` in `originalRequest` and returns the exact slice of the original text
 * (original casing, quotes and spacing), or `null`. Tolerates differences in letter case,
 * smart quotes and whitespace only. Never fabricates or alters text.
 */
export function findExactEvidenceSubstring(
  originalRequest: string,
  candidate?: string | null
): string | null {
  if (!candidate) return null;
  const trimmed = candidate.trim().replace(/^["'\u201c\u2018]+|["'\u201d\u2019]+$/g, "").trim();
  if (trimmed.length < 2) return null;

  const exactIndex = originalRequest.indexOf(trimmed);
  if (exactIndex !== -1) {
    return originalRequest.slice(exactIndex, exactIndex + trimmed.length);
  }

  const source = normalizeWithMap(originalRequest);
  const needle = normalizeWithMap(trimmed).text;
  if (!needle) return null;
  const at = source.text.indexOf(needle);
  if (at === -1) return null;
  const from = source.map[at];
  const to = source.map[at + needle.length - 1] + 1;
  return originalRequest.slice(from, to);
}

const SUPPORT_STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "our", "your", "you", "are", "was", "will", "need",
  "needs", "want", "should", "must", "have", "has", "can", "able", "also", "from", "into", "they",
  "them", "its", "all", "any", "but", "not", "who", "what", "when", "where", "which", "would",
]);

function supportTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}$%]+/u)
      .filter((t) => t.length > 2 && !SUPPORT_STOPWORDS.has(t))
      .map((t) => t.replace(/(ing|ed|es|s)$/, ""))
  );
}

/**
 * A verified quote proves the words exist, not that they back the claim. A quote counts as
 * support when it has at least two words and shares a meaningful word with the requirement,
 * or is a long passage (8+ words) on its own. A one-word quote only counts when it is a figure
 * that also appears in the claim ("$5,000"). Non-Latin quotes, where overlap with an English
 * title can't be measured, only need to be more than a word or two.
 */
export function evidenceSupportsClaim(evidence: string | null, claim: string): boolean {
  if (!evidence) return false;
  const quote = evidence.trim();
  const words = quote.split(/\s+/).filter(Boolean);
  if (words.length < 2 || quote.length < 6) {
    return /\d/.test(quote) && overlapCount(quote, claim) > 0;
  }
  if (!/[a-z]/i.test(quote)) return quote.length >= 6;
  if (words.length >= 8) return true;
  return overlapCount(quote, claim) > 0;
}

function overlapCount(a: string, b: string): number {
  const ta = supportTokens(a);
  const tb = supportTokens(b);
  let n = 0;
  for (const t of ta) if (tb.has(t)) n++;
  return n;
}

const CATEGORY_ALIASES: Record<string, RequirementCategory> = {
  "project overview": "Project overview",
  overview: "Project overview",
  "project type": "Project type",
  type: "Project type",
  "pages or screens": "Pages or screens",
  pages: "Pages or screens",
  screens: "Pages or screens",
  "features and functionality": "Features and functionality",
  features: "Features and functionality",
  functionality: "Features and functionality",
  "design requirements": "Design requirements",
  design: "Design requirements",
  "technical constraints": "Technical constraints",
  technical: "Technical constraints",
  deliverables: "Deliverables",
  "deadline and milestones": "Deadline and milestones",
  deadline: "Deadline and milestones",
  timeline: "Deadline and milestones",
  milestones: "Deadline and milestones",
  "content and assets": "Content and assets",
  content: "Content and assets",
  assets: "Content and assets",
  "client responsibilities": "Client responsibilities",
  "developer responsibilities": "Developer responsibilities",
  budget: "Budget",
  "acceptance criteria": "Acceptance criteria",
  "other explicit constraints": "Other explicit constraints",
};

export function normalizeCategory(rawCategory: string): RequirementCategory {
  const normalized = rawCategory.trim().toLowerCase();
  if (CATEGORY_ALIASES[normalized]) {
    return CATEGORY_ALIASES[normalized];
  }
  const exact = REQUIREMENT_CATEGORIES.find(
    (c) => c.toLowerCase() === normalized
  );
  return exact ?? "Other explicit constraints";
}

function toBriefListItems(
  items: string[],
  prefix: string
): BriefListItem[] {
  const seen = new Set<string>();
  const result: BriefListItem[] = [];

  items.forEach((raw, idx) => {
    const text = raw.trim();
    if (!text) return;
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push({
      id: `${prefix}-${idx + 1}`,
      text,
      source: "extracted",
      originalText: text,
    });
  });

  return result;
}

function isToBeConfirmed(value?: string | null): boolean {
  if (!value) return true;
  const trimmed = value.trim().toLowerCase();
  return (
    trimmed.length === 0 ||
    trimmed === "to be confirmed" ||
    trimmed === "tbc" ||
    trimmed === "not specified" ||
    trimmed === "none" ||
    trimmed === "n/a"
  );
}

export interface BuildAnalysisMeta {
  analysisMode: AnalysisMode;
  providerLabel: string;
  fallbackReason?: string;
}

export function validateAndBuildAnalysisResult(
  rawInput: unknown,
  originalRequest: string,
  meta: BuildAnalysisMeta
): AnalysisResult {
  const parsed: RawAIAnalysisResponse =
    RawAIAnalysisResponseSchema.parse(rawInput);

  // 1. Validate requirements & verify every evidence quotation
  const extractedRequirements: RequirementItem[] = parsed.requirements.map(
    (req, index) => {
      const matchedEvidence = findExactEvidenceSubstring(
        originalRequest,
        req.evidence
      );
      const evidenceVerified = matchedEvidence !== null;

      let status = req.status;
      let reason = req.reason?.trim() ?? "";

      // Never allow a requirement to remain "confirmed" without verified evidence
      if (status === "confirmed" && !evidenceVerified) {
        status = "unclear";
        const note =
          "No exact supporting quotation was found in the original request; reclassified as unclear pending verification.";
        reason = reason ? `${reason} (${note})` : note;
      } else if (
        status === "confirmed" &&
        !evidenceSupportsClaim(matchedEvidence, `${req.title} ${req.description}`)
      ) {
        // The quote exists but is too thin to back the requirement on its own ("we", "it").
        status = "unclear";
        const note = "The quoted text is too short or unrelated to confirm this on its own; check it with the client.";
        reason = reason ? `${reason} (${note})` : note;
      }

      if (status === "unclear" && !reason) {
        reason =
          "Mentioned in the request, but scope or implementation details need clarification.";
      }

      return {
        id: req.id?.trim() || `req-${index + 1}`,
        title: req.title.trim(),
        description: req.description.trim(),
        category: normalizeCategory(req.category),
        status,
        evidence: matchedEvidence,
        evidenceVerified,
        reason,
        priority: req.priority,
      };
    }
  );
  const locatedRequirements = withEvidenceOffsets(originalRequest, extractedRequirements);

  // 2. Validate ambiguities & verify phrase substrings
  const extractedAmbiguities: AmbiguityItem[] = parsed.ambiguities.map((amb, index) => {
    const matchedPhrase = findExactEvidenceSubstring(
      originalRequest,
      amb.phrase
    );
    return {
      id: amb.id?.trim() || `amb-${index + 1}`,
      phrase: matchedPhrase ?? amb.phrase.trim(),
      phraseVerified: matchedPhrase !== null,
      issue: amb.issue.trim(),
      clarification: amb.clarification.trim(),
      question:
        amb.question?.trim() ||
        `Could you clarify what you mean by "${amb.phrase.trim()}"?`,
      priority: amb.priority,
    };
  });

  // 2b. A requirement that rests on a vague word ("modern", "quickly") is not confirmed.
  const { requirements, ambiguities } = applyVagueGuard(
    locatedRequirements,
    extractedAmbiguities,
    originalRequest
  );

  // 3. Validate missing information
  const missingInformation: MissingInfoItem[] = parsed.missing_information.map(
    (item, index) => ({
      id: item.id?.trim() || `missing-${index + 1}`,
      field: item.field.trim(),
      reason: item.reason.trim(),
      question: item.question.trim(),
      priority: item.priority,
    })
  );

  // 4. Validate deliverables: only evidence-verified deliverables stay in confirmed
  const confirmedDeliverables: ConfirmedDeliverableItem[] = [];
  const unclearDeliverables: UnclearDeliverableItem[] = [];

  parsed.deliverables.forEach((del, index) => {
    const matchedEvidence = findExactEvidenceSubstring(
      originalRequest,
      del.evidence
    );
    const evidenceVerified = matchedEvidence !== null;

    if (
      del.status === "confirmed" &&
      evidenceVerified &&
      evidenceSupportsClaim(matchedEvidence, `${del.title} ${del.description}`)
    ) {
      confirmedDeliverables.push({
        id: del.id?.trim() || `del-${index + 1}`,
        title: del.title.trim(),
        description: del.description.trim(),
        completed: false,
        notes: "",
        evidence: matchedEvidence,
        evidenceVerified: true,
        source: "extracted",
      });
    } else {
      unclearDeliverables.push({
        id: del.id?.trim() || `del-unclear-${index + 1}`,
        title: del.title.trim(),
        description: del.description.trim(),
        reason:
          del.reason?.trim() ||
          (!evidenceVerified
            ? "No exact supporting quotation found in the request; confirm before committing."
            : "Deliverable scope requires clarification before committing."),
        evidence: matchedEvidence,
        evidenceVerified,
      });
    }
  });

  // 5. Build & deduplicate prioritised clarification questions
  const questionMap = new Map<string, ClarificationQuestion>();
  const addQuestion = (q: ClarificationQuestion) => {
    const key = q.question.trim().toLowerCase();
    if (!key || questionMap.has(key)) return;
    questionMap.set(key, q);
  };

  parsed.clarification_questions.forEach((q, idx) => {
    addQuestion({
      id: q.id?.trim() || `q-${idx + 1}`,
      question: q.question.trim(),
      priority: q.priority,
      impactArea: q.impactArea.trim() || "Project Scope",
      whyItMatters: q.whyItMatters.trim(),
      sourceType: q.sourceType,
      relatedRequirementIds: q.related_requirement_ids,
      answerOptions: q.answer_options.map((o) => o.trim()).filter(Boolean),
    });
  });

  missingInformation.forEach((m, idx) => {
    addQuestion({
      id: `q-missing-${idx + 1}`,
      question: m.question,
      priority: m.priority,
      impactArea: m.field,
      whyItMatters: m.reason,
      sourceType: "missing",
    });
  });

  ambiguities.forEach((a, idx) => {
    addQuestion({
      id: `q-amb-${idx + 1}`,
      question: a.question,
      priority: a.priority,
      impactArea: "Scope & Clarity",
      whyItMatters: a.issue,
      sourceType: "ambiguity",
    });
  });

  const clarificationQuestions = Array.from(questionMap.values()).sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
  );

  // 6. Build Consistency-Aware Editable Project Brief (confirmed info only)
  const confirmedReqs = requirements.filter((r) => r.status === "confirmed");

  const derivedObjectives =
    parsed.confirmed_objectives.length > 0
      ? parsed.confirmed_objectives
      : confirmedReqs
          .filter(
            (r) =>
              r.category === "Project overview" || r.category === "Project type"
          )
          .map((r) => r.description);

  const derivedDeliverables = confirmedDeliverables.map(
    (d) => `${d.title}: ${d.description}`
  );

  const derivedFeatures = confirmedReqs
    .filter(
      (r) =>
        r.category === "Features and functionality" ||
        r.category === "Pages or screens"
    )
    .map((r) => `${r.title}: ${r.description}`);

  const derivedConstraints =
    parsed.confirmed_constraints.length > 0
      ? parsed.confirmed_constraints
      : confirmedReqs
          .filter(
            (r) =>
              r.category === "Technical constraints" ||
              r.category === "Budget" ||
              r.category === "Other explicit constraints"
          )
          .map((r) => `${r.title}: ${r.description}`);

  const derivedResponsibilities =
    parsed.confirmed_responsibilities.length > 0
      ? parsed.confirmed_responsibilities
      : confirmedReqs
          .filter(
            (r) =>
              r.category === "Client responsibilities" ||
              r.category === "Developer responsibilities" ||
              r.category === "Content and assets"
          )
          .map((r) => `${r.title}: ${r.description}`);

  const derivedOpenDecisions =
    parsed.open_decisions.length > 0
      ? parsed.open_decisions
      : missingInformation.map((m) => `${m.field}: ${m.question}`);

  const derivedScopeNotes =
    parsed.scope_clarification_notes.length > 0
      ? parsed.scope_clarification_notes
      : ambiguities.map((a) => `"${a.phrase}" — ${a.clarification}`);

  const timelineConfirmed = !isToBeConfirmed(parsed.confirmed_timeline);
  const timelineVal = timelineConfirmed
    ? parsed.confirmed_timeline!.trim()
    : "To be confirmed";

  const acceptanceConfirmed = !isToBeConfirmed(parsed.acceptance_criteria);
  const acceptanceVal = acceptanceConfirmed
    ? parsed.acceptance_criteria!.trim()
    : "To be confirmed";

  const brief: EditableProjectBrief = {
    projectTitle: {
      value: parsed.project_title.trim(),
      isConfirmed: true,
      source: "extracted",
      originalValue: parsed.project_title.trim(),
    },
    projectOverview: {
      value: parsed.project_summary.trim(),
      isConfirmed: true,
      source: "extracted",
      originalValue: parsed.project_summary.trim(),
    },
    confirmedObjectives: toBriefListItems(derivedObjectives, "obj"),
    confirmedDeliverables: toBriefListItems(derivedDeliverables, "bdel"),
    confirmedFeatures: toBriefListItems(derivedFeatures, "feat"),
    confirmedConstraints: toBriefListItems(derivedConstraints, "const"),
    confirmedTimeline: {
      value: timelineVal,
      isConfirmed: timelineConfirmed,
      source: timelineConfirmed ? "extracted" : "to_be_confirmed",
      originalValue: timelineVal,
    },
    confirmedResponsibilities: toBriefListItems(
      derivedResponsibilities,
      "resp"
    ),
    acceptanceCriteria: {
      value: acceptanceVal,
      isConfirmed: acceptanceConfirmed,
      source: acceptanceConfirmed ? "extracted" : "to_be_confirmed",
      originalValue: acceptanceVal,
    },
    openDecisions: toBriefListItems(derivedOpenDecisions, "open"),
    scopeClarificationNotes: toBriefListItems(derivedScopeNotes, "note"),
  };

  // 7. Compute summary stats
  const confirmedCount = requirements.filter(
    (r) => r.status === "confirmed"
  ).length;
  const unclearCount = requirements.filter(
    (r) => r.status === "unclear"
  ).length;
  const missingCount = missingInformation.length;
  const highPriorityQuestionsCount = clarificationQuestions.filter(
    (q) => q.priority === "high"
  ).length;

  return enrichAnalysis({
    analysisMode: meta.analysisMode,
    providerLabel: meta.providerLabel,
    fallbackReason: meta.fallbackReason,
    analyzedAt: new Date().toISOString(),
    originalRequest,
    projectTitle: parsed.project_title.trim(),
    projectSummary: parsed.project_summary.trim(),
    summary: {
      totalRequirements: requirements.length,
      confirmedCount,
      unclearCount,
      missingCount,
      ambiguitiesCount: ambiguities.length,
      highPriorityQuestionsCount,
    },
    requirements,
    ambiguities,
    missingInformation,
    clarificationQuestions,
    deliverables: {
      confirmed: confirmedDeliverables,
      needsClarification: unclearDeliverables,
    },
    brief,
    keyFacts: parsed.key_facts.map((f, i) => ({
      id: `fact-${i + 1}`,
      label: f.label.trim(),
      value: f.value?.trim() || null,
      status: f.status,
      evidence: f.evidence ?? null,
      evidenceVerified: false,
    })),
    impliedNeeds: parsed.implied_needs.map((n, i) => ({
      id: `need-${i + 1}`,
      title: n.title.trim(),
      why: n.why.trim(),
      question: n.question.trim(),
    })),
    risks: parsed.risks.map((r, i) => ({
      id: `risk-${i + 1}`,
      title: r.title.trim(),
      detail: r.detail.trim(),
      severity: r.severity,
      mitigation: r.mitigation.trim(),
      evidence: r.evidence ?? null,
    })),
    nextActions: parsed.next_actions.map((a, i) => ({
      id: `act-${i + 1}`,
      title: a.title.trim(),
      detail: a.detail.trim(),
      kind: a.kind,
      priority: a.priority,
      questionIds: a.question_ids,
    })),
  });
}
