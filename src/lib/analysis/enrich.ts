import {
  AmbiguityItem,
  AnalysisResult,
  AnalysisRisk,
  ClarificationQuestion,
  ImpliedNeed,
  KeyFact,
  NextAction,
  PriorityLevel,
  RequirementCategory,
  RequirementItem,
} from "@/types/analysis";
import { KEY_FACT_LABELS } from "./prompt";
import { VAGUE_PATTERNS } from "./vague-terms";

/**
 * Turns a validated analysis into something a freelancer can act on.
 *
 * Everything here is deterministic and conservative: it links, fills gaps and
 * orders work, but it never upgrades anything to "confirmed". It runs on AI
 * results (to check and complete them) and on rule-based results (to give them
 * the same shape).
 */

const PRIORITY_RANK: Record<PriorityLevel, number> = { high: 0, medium: 1, low: 2 };

const STOPWORDS = new Set([
  "about", "after", "also", "being", "could", "should", "would", "their", "there",
  "these", "those", "which", "where", "while", "with", "your", "you", "will", "that",
  "this", "what", "when", "have", "from", "into", "they", "them", "need", "needs",
  "want", "like", "make", "made", "able", "just", "more", "some", "other", "project",
  "website", "client", "please", "does", "specific", "exactly",
]);

function tokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 3 && !STOPWORDS.has(t))
  );
}

function overlap(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const t of a) if (b.has(t)) n++;
  return n;
}

/** The sentence of the request that contains `index`, trimmed: always a verbatim substring. */
function sentenceAt(request: string, index: number): string {
  const before = request.slice(0, index);
  const start = Math.max(before.lastIndexOf(". "), before.lastIndexOf("\n"), before.lastIndexOf("! "), before.lastIndexOf("? "));
  const from = start === -1 ? 0 : start + 1;
  const rest = request.slice(index);
  const endMatch = rest.search(/[.!?](\s|$)|\n/);
  const to = endMatch === -1 ? request.length : index + endMatch + 1;
  return request.slice(from, to).trim();
}

/* ------------------------------------------------------------------ */
/* 1. Vague-wording guard (runs before the brief is built)             */
/* ------------------------------------------------------------------ */

/**
 * A requirement whose own evidence leans on a subjective word cannot be
 * "confirmed": nobody could test it. Downgrade it and make sure the phrase is
 * listed as an ambiguity so a question gets asked.
 */
export function applyVagueGuard(
  requirements: RequirementItem[],
  ambiguities: AmbiguityItem[],
  originalRequest: string
): { requirements: RequirementItem[]; ambiguities: AmbiguityItem[] } {
  const nextAmbiguities = [...ambiguities];
  const hasAmbiguityFor = (word: string) =>
    nextAmbiguities.some((a) => a.phrase.toLowerCase().includes(word.toLowerCase()));

  const nextRequirements = requirements.map((req) => {
    if (req.status !== "confirmed" || !req.evidence) return req;
    const pattern = VAGUE_PATTERNS.find((p) => p.regex.test(req.evidence!));
    if (!pattern) return req;
    const match = req.evidence.match(pattern.regex)?.[0] ?? pattern.label;

    if (!hasAmbiguityFor(match)) {
      const at = originalRequest.toLowerCase().indexOf(match.toLowerCase());
      nextAmbiguities.push({
        id: `amb-guard-${nextAmbiguities.length + 1}`,
        phrase: at === -1 ? match : originalRequest.slice(at, at + match.length),
        phraseVerified: at !== -1,
        issue: pattern.issue,
        clarification: pattern.clarification,
        question: pattern.question,
        priority: pattern.priority,
      });
    }

    return {
      ...req,
      status: "unclear" as const,
      reason: `The client asked for this, but "${match}" is not defined well enough to build or test. ${pattern.clarification}`,
    };
  });

  return { requirements: nextRequirements, ambiguities: nextAmbiguities };
}

/* ------------------------------------------------------------------ */
/* 2. Question links and answer options                                */
/* ------------------------------------------------------------------ */

function linkQuestion(
  q: ClarificationQuestion,
  requirements: RequirementItem[],
  ambiguities: AmbiguityItem[]
): string[] {
  const known = new Set(requirements.map((r) => r.id));
  const given = (q.relatedRequirementIds ?? []).filter((id) => known.has(id));
  if (given.length > 0) return given;

  // An ambiguity question belongs to the requirements quoting that phrase.
  const amb = ambiguities.find(
    (a) => a.question.trim().toLowerCase() === q.question.trim().toLowerCase()
  );
  if (amb) {
    const phrase = amb.phrase.toLowerCase();
    const quoting = requirements.filter((r) => r.evidence?.toLowerCase().includes(phrase));
    if (quoting.length > 0) return quoting.map((r) => r.id);
  }

  // Otherwise the requirements that share the most meaningful words with it.
  const qTokens = tokens(`${q.question} ${q.impactArea}`);
  const scored = requirements
    .map((r) => ({ id: r.id, score: overlap(qTokens, tokens(`${r.title} ${r.description} ${r.evidence ?? ""}`)) }))
    .filter((s) => s.score >= 2)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, 2).map((s) => s.id);
}

/** Quick-pick answers per topic. Each topic lists the words that point to it, most specific first. */
const ANSWER_TOPICS: Array<{ match: RegExp; options: string[] }> = [
  // Acceptance / sign-off questions mention dates too, so they must win over the timeline topic.
  {
    match: /\b(acceptance|sign[- ]?off|approve|approval|done|definition of done|success criteria|test(ed|ing)?|uat)\b/g,
    options: ["A checklist we agree on up front", "Our team tests and signs off", "Measured targets (e.g. speed, uptime)"],
  },
  { match: /\b(budget|costs?|spend|price range|pricing)\b/g, options: ["Under $3,000", "$3,000–$10,000", "$10,000+", "Need a quote first"] },
  { match: /\b(pay|payments?|checkout|card|billing)\b/g, options: ["Online card payments", "Pay on pickup or delivery", "Both", "Not needed yet"] },
  { match: /\b(app stores?|play store|google play|mdm|distribut\w*|testflight)\b/g, options: ["Public App Store and Google Play", "Private or enterprise distribution (MDM)", "Not sure yet"] },
  { match: /\b(host\w*|domain|server|deploy\w*|cloud|region)\b/g, options: ["We have hosting and a domain", "Please set it all up", "Not sure yet"] },
  { match: /\b(log ?in|accounts?|sign ?up|auth\w*|register|sso|roles?|permissions?)\b/g, options: ["No accounts needed", "Customer accounts", "Admin login only", "Single sign-on with our identity provider"] },
  { match: /\b(copy|text|content|photos?|images?|logo|write|wording|assets?)\b/g, options: ["We will provide it", "Please create it", "A mix of both"] },
  { match: /\b(style|look|design|modern|reference|inspiration|brand|colou?rs?|examples?)\b/g, options: ["I'll send 2–3 reference sites", "We have brand guidelines", "Open to your suggestions"] },
  { match: /\b(update|maintain|maintenance|manage|edit|support)\b/g, options: ["We'll update it ourselves", "Ongoing support from you", "Rarely changes"] },
  { match: /\b(mobile|phone|ios|android|device|responsive|tablet)\b/g, options: ["Mobile and desktop", "Mostly mobile", "Desktop first"] },
  { match: /\b(languages?|translat\w*|locali[sz]\w*)\b/g, options: ["One language", "Two or more languages"] },
  { match: /\b(integrat\w*|api|sync|connect|import|export|sap|salesforce|okta|snowflake|crm|erp)\b/g, options: ["Read-only access is enough", "Two-way sync needed", "Manual export/import for now"] },
  { match: /\b(deadline|launch|go[- ]live|live|date|timeline|timeframe|ready by|q[1-4])\b/g, options: ["Within 4 weeks", "1–2 months", "2–3 months", "No fixed date"] },
];

/**
 * Typical answers, offered as quick picks. They are suggestions, never decisions.
 * Picks the topic with the most matching words, so "When will you send the photos?" gets
 * content options, not dates.
 */
export function suggestAnswerOptions(question: string): string[] {
  const q = question.toLowerCase();
  let best: { score: number; options: string[] } = { score: 0, options: [] };
  for (const topic of ANSWER_TOPICS) {
    const score = q.match(topic.match)?.length ?? 0;
    if (score > best.score) best = { score, options: topic.options };
  }
  return best.options;
}

/** Whether model-provided options plausibly answer the question (e.g. dates for a date question). */
function optionsFitQuestion(question: string, options: string[]): boolean {
  const looksLikeDates = options.filter((o) => /\b(week|month|day|q[1-4]|20\d\d|date)\b/i.test(o)).length >= Math.ceil(options.length / 2);
  if (!looksLikeDates) return true;
  return /\b(when|deadline|launch|live|date|timeline|timeframe|ready|how long|duration|q[1-4]|by)\b/i.test(question);
}

/**
 * Not everything can be urgent. Keep at most `maxHigh` questions at high priority (the first
 * ones, which come from blocking gaps), and move the rest to medium.
 */
export function balanceQuestionPriorities(questions: ClarificationQuestion[], maxHigh = 3): ClarificationQuestion[] {
  let highs = 0;
  return questions.map((q) => {
    if (q.priority !== "high") return q;
    highs++;
    return highs > maxHigh ? { ...q, priority: "medium" as const } : q;
  });
}

/* ------------------------------------------------------------------ */
/* 3. Key facts                                                        */
/* ------------------------------------------------------------------ */

const FACT_CATEGORIES: Partial<Record<(typeof KEY_FACT_LABELS)[number], RequirementCategory[]>> = {
  "Project type": ["Project type", "Project overview"],
  "Pages or screens": ["Pages or screens"],
  Timeline: ["Deadline and milestones"],
  Budget: ["Budget"],
  "Content and assets": ["Content and assets", "Client responsibilities"],
  "Business goal": ["Project overview"],
};

const FACT_PATTERNS: Partial<Record<(typeof KEY_FACT_LABELS)[number], RegExp>> = {
  "Target users": /\b(customers?|users?|visitors|members|students|patients|clients|buyers|guests|staff|employees)\b/i,
  "Platforms and devices": /\b(mobile|ios|android|iphone|tablet|desktop|web\s?app|website|responsive|app)\b/i,
  "Integrations and payments": /\b(pay(?:ment)?s?|stripe|paypal|razorpay|apple pay|checkout|api|integrat\w*|crm|calendar|booking|shopify|mailchimp)\b/i,
  "Hosting and domain": /\b(host(?:ing)?|domain|server|aws|vercel|deploy\w*)\b/i,
  Budget: /(?:[$€£₹]\s?\d|\bbudget\b|\b\d+\s?k\b)/i,
  Timeline: /\b(deadline|launch|by\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|next|the end)|weeks?|months?|asap|quickly|soon|urgent)\b/i,
  "Content and assets": /\b(photos?|images?|logo|copy|content|text|videos?)\b/i,
};

function verifyFactEvidence(request: string, evidence: string | null | undefined): string | null {
  if (!evidence) return null;
  const i = request.toLowerCase().indexOf(evidence.trim().toLowerCase());
  return i === -1 ? null : request.slice(i, i + evidence.trim().length);
}

function deriveKeyFacts(result: AnalysisResult): KeyFact[] {
  const request = result.originalRequest;
  return KEY_FACT_LABELS.map((label, i) => {
    const id = `fact-${i + 1}`;
    if (label === "Timeline" && result.brief.confirmedTimeline.isConfirmed) {
      return { id, label, value: result.brief.confirmedTimeline.value, status: "stated" as const, evidence: null, evidenceVerified: false };
    }
    const cats = FACT_CATEGORIES[label] ?? [];
    const reqs = result.requirements.filter((r) => cats.includes(r.category));
    const confirmed = reqs.find((r) => r.status === "confirmed");
    if (confirmed) {
      return { id, label, value: confirmed.description, status: "stated" as const, evidence: confirmed.evidence, evidenceVerified: confirmed.evidenceVerified };
    }
    if (reqs[0]) {
      return { id, label, value: reqs[0].description, status: "unclear" as const, evidence: reqs[0].evidence, evidenceVerified: reqs[0].evidenceVerified };
    }
    const pattern = FACT_PATTERNS[label];
    const m = pattern ? pattern.exec(request) : null;
    if (m) {
      const sentence = sentenceAt(request, m.index);
      return { id, label, value: null, status: "unclear" as const, evidence: sentence, evidenceVerified: true };
    }
    return { id, label, value: null, status: "not_stated" as const, evidence: null, evidenceVerified: false };
  });
}

function checkKeyFacts(result: AnalysisResult): KeyFact[] {
  const given = result.keyFacts ?? [];
  if (given.length === 0) return deriveKeyFacts(result);
  const derived = deriveKeyFacts(result);
  return KEY_FACT_LABELS.map((label, i) => {
    const fact = given.find((f) => f.label.toLowerCase() === label.toLowerCase());
    if (!fact) return derived[i];
    const evidence = verifyFactEvidence(result.originalRequest, fact.evidence);
    // "Stated" needs a quote we can find in the request.
    const status = fact.status === "stated" && !evidence ? "unclear" : fact.status;
    return {
      id: `fact-${i + 1}`,
      label,
      value: status === "not_stated" ? null : fact.value,
      status,
      evidence,
      evidenceVerified: evidence !== null,
    };
  });
}

/* ------------------------------------------------------------------ */
/* 4. Risks and implied needs (rule-based fallbacks)                   */
/* ------------------------------------------------------------------ */

function deriveRisks(result: AnalysisResult, facts: KeyFact[]): AnalysisRisk[] {
  const risks: AnalysisRisk[] = [];
  const fact = (label: string) => facts.find((f) => f.label === label);

  if (fact("Timeline")?.status !== "stated") {
    risks.push({
      id: "risk-1",
      title: "No agreed delivery date",
      detail: "Without a date, the client's idea of \"soon\" and your schedule can drift apart.",
      severity: "high",
      mitigation: "Agree a launch date and two or three review milestones before starting.",
      evidence: fact("Timeline")?.evidence ?? null,
    });
  }
  if (fact("Budget")?.status !== "stated") {
    risks.push({
      id: "risk-2",
      title: "Budget not discussed",
      detail: "Scope can be quoted far above or below what the client expects to spend.",
      severity: "medium",
      mitigation: "Ask for a budget band, then quote a core scope with optional extras.",
      evidence: null,
    });
  }
  const designUnclear = result.requirements.some(
    (r) => r.category === "Design requirements" && r.status !== "confirmed"
  );
  if (designUnclear) {
    risks.push({
      id: "risk-3",
      title: "Subjective design expectations",
      detail: "Words like \"modern\" or \"attractive\" often lead to extra design rounds.",
      severity: "medium",
      mitigation: "Agree on reference sites and a fixed number of design revisions.",
      evidence: result.requirements.find((r) => r.category === "Design requirements")?.evidence ?? null,
    });
  }
  if (fact("Content and assets")?.status !== "stated") {
    risks.push({
      id: "risk-4",
      title: "Unclear who supplies content",
      detail: "Waiting on text and images is a common cause of launch delays.",
      severity: "medium",
      mitigation: "Agree who provides each piece of content and by when.",
      evidence: null,
    });
  }
  return risks.slice(0, 4);
}

const IMPLIED_RULES: Array<{ when: RegExp; unless: RegExp; need: Omit<ImpliedNeed, "id"> }> = [
  {
    when: /\b(website|site|web\s?page|landing page|online store|shop)\b/i,
    unless: /\b(responsive|mobile[- ]friendly|mobile)\b/i,
    need: {
      title: "Works well on phones",
      why: "Most visitors to small-business sites arrive on a phone.",
      question: "Should the site be designed to work well on phones as well as computers?",
    },
  },
  {
    when: /\b(website|site|online store|shop|app)\b/i,
    unless: /\b(host(?:ing)?|domain)\b/i,
    need: {
      title: "Hosting and a domain name",
      why: "The project needs somewhere to live and an address; someone has to own and pay for both.",
      question: "Do you already have a domain name and hosting, or should we set them up for you?",
    },
  },
  {
    when: /\b(form|contact|sign ?up|newsletter|account|order|book)\w*/i,
    unless: /\b(privacy|gdpr|cookie)\b/i,
    need: {
      title: "Privacy policy",
      why: "Collecting names or emails through a form usually requires a privacy notice.",
      question: "Do you have a privacy policy, or should one be included for the contact form?",
    },
  },
  {
    when: /\b(menu|products?|prices?|catalog(?:ue)?|events?|blog|news)\b/i,
    unless: /\b(cms|admin|update|edit|manage)\w*/i,
    need: {
      title: "A way to update content",
      why: "Menus, products and prices change; without an editor every change becomes a paid request.",
      question: "Will you want to update the menu, products or prices yourself after launch?",
    },
  },
  {
    when: /\b(website|site|online store|shop)\b/i,
    unless: /\b(seo|google|search)\b/i,
    need: {
      title: "Basic search visibility",
      why: "Local businesses usually want to be found on Google and Maps.",
      question: "Is showing up in Google search for your area important to you?",
    },
  },
];

function deriveImpliedNeeds(request: string): ImpliedNeed[] {
  return IMPLIED_RULES.filter((r) => r.when.test(request) && !r.unless.test(request))
    .slice(0, 4)
    .map((r, i) => ({ id: `need-${i + 1}`, ...r.need }));
}

/* ------------------------------------------------------------------ */
/* 5. Next actions                                                     */
/* ------------------------------------------------------------------ */

function deriveNextActions(result: AnalysisResult, facts: KeyFact[]): NextAction[] {
  const actions: NextAction[] = [];
  const questions = result.clarificationQuestions;
  const high = questions.filter((q) => q.priority === "high");
  const rest = questions.filter((q) => q.priority !== "high");

  if (high.length > 0) {
    actions.push({
      id: "act-1",
      title: `Send the ${high.length} most important ${high.length === 1 ? "question" : "questions"} to the client`,
      detail: "These block an accurate quote or schedule. Send them before estimating.",
      kind: "ask_client",
      priority: "high",
      questionIds: high.map((q) => q.id),
    });
  }

  const designAmbiguity = result.ambiguities.some((a) =>
    /\b(modern|simple|attractive|clean|nice|professional|look|style|design)\b/i.test(`${a.phrase} ${a.issue}`)
  );
  if (designAmbiguity) {
    actions.push({
      id: "act-2",
      title: "Ask for 2–3 reference sites the client likes",
      detail: "Turns words like \"modern\" into something you can design and the client can approve.",
      kind: "prepare",
      priority: "medium",
      questionIds: questions
        .filter((q) => /\b(style|look|design|modern|reference|brand|attractive)\b/i.test(q.question))
        .map((q) => q.id),
    });
  }

  const pages = facts.find((f) => f.label === "Pages or screens");
  if (pages && pages.status !== "not_stated") {
    actions.push({
      id: "act-3",
      title: "Draft a sitemap with the pages and what goes on each",
      detail: "A one-page outline lets the client spot missing pages before you quote.",
      kind: "prepare",
      priority: "medium",
      questionIds: [],
    });
  }

  if (facts.find((f) => f.label === "Timeline")?.status !== "stated" || facts.find((f) => f.label === "Budget")?.status !== "stated") {
    actions.push({
      id: "act-4",
      title: "Decide how you'll price it: fixed quote or phases",
      detail: "With timeline or budget still open, a phased quote limits your risk.",
      kind: "decide",
      priority: "medium",
      questionIds: [],
    });
  }

  if (rest.length > 0) {
    actions.push({
      id: "act-5",
      title: `Follow up on the other ${rest.length} ${rest.length === 1 ? "question" : "questions"}`,
      detail: "Useful for the final scope; they can go in the same email or a second round.",
      kind: "ask_client",
      priority: "low",
      questionIds: rest.map((q) => q.id),
    });
  }

  actions.push({
    id: "act-6",
    title: "Share the brief with the client for sign-off",
    detail: "Once the answers are in, a signed-off brief protects both sides from scope creep.",
    kind: "plan",
    priority: "low",
    questionIds: [],
  });

  return actions;
}

function checkNextActions(result: AnalysisResult, facts: KeyFact[]): NextAction[] {
  const given = result.nextActions ?? [];
  if (given.length === 0) return deriveNextActions(result, facts);
  const known = new Set(result.clarificationQuestions.map((q) => q.id));
  return given
    .map((a, i) => ({ ...a, id: a.id || `act-${i + 1}`, questionIds: a.questionIds.filter((id) => known.has(id)) }))
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])
    .slice(0, 6);
}

/* ------------------------------------------------------------------ */

const QUESTION_STOPWORDS = new Set([
  "what", "which", "when", "where", "who", "how", "why", "your", "you", "the", "for", "this", "that",
  "will", "would", "should", "could", "does", "have", "with", "and", "are", "any", "there", "need",
  "want", "like", "project", "website", "site", "please", "about", "into", "from", "them", "they",
  "can", "our", "its", "it's", "set", "up", "do", "is", "a", "an", "of", "to", "or", "in", "on", "be",
  "many", "much", "new", "main", "unique", "include", "including", "specific", "exact", "exactly", "all",
  "total", "currently", "plan", "planning", "expect", "expected", "mind", "have", "has", "there",
]);

/** Topics a client should only ever be asked about once. */
const SINGLE_TOPICS = [
  /\b(budget|cost|spend)\b/i,
  /\b(hosting|domain name)\b/i,
  /\b(payments?|stripe|paypal)\b/i,
  /\b(launch date|launch target|target launch|go[- ]live|deadline|target date|launch by|live by|q[1-4])\b/i,
  /\b(reference sites?|design examples?|inspiration|sites? you like|examples? of (?:sites|designs|apps))\b/i,
  /\b(?:ai|artificial intelligence|machine learning)\s+(?:features?|capabilit\w*|functionality)\b/i,
];

/** Two-letter terms that carry meaning in a question. */
const SHORT_TERMS = new Set(["ai", "ui", "ux", "qa", "ml", "hr", "id"]);

/** Folds simple word forms together so "features"/"feature" and "integrating"/"integration" match. */
function stem(word: string): string {
  return word.replace(/(ations?|ing|ed|es|s)$/, "") || word;
}

function questionTokenList(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => (t.length > 2 || SHORT_TERMS.has(t)) && !QUESTION_STOPWORDS.has(t))
    .map(stem);
}

function questionTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => (t.length > 2 || SHORT_TERMS.has(t)) && !QUESTION_STOPWORDS.has(t))
      .map(stem)
  );
}

export function isSameQuestion(a: string, b: string): boolean {
  if (SINGLE_TOPICS.some((re) => re.test(a) && re.test(b))) return true;
  const ta = questionTokens(a);
  const tb = questionTokens(b);
  if (ta.size === 0 || tb.size === 0) return false;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  if (shared / (ta.size + tb.size - shared) >= 0.5) return true;
  // A short question fully contained in a longer one ("Which AI features?" vs "Which AI features
  // should the app have at launch?") is the same question.
  if (Math.min(ta.size, tb.size) >= 2 && shared / Math.min(ta.size, tb.size) >= 0.8) return true;
  // Same opening subject ("How should data conflicts be resolved…" / "…be handled…") and a good
  // share of the rest: the same question worded twice.
  const la = questionTokenList(a);
  const lb = questionTokenList(b);
  return la.length >= 2 && lb.length >= 2 && la[0] === lb[0] && la[1] === lb[1] && shared / Math.min(ta.size, tb.size) >= 0.5;
}

/**
 * The model sometimes asks the same thing twice (once from an ambiguity, once from missing info).
 * Keep the first, at the higher priority, and point any next step at the one that stays.
 */
export function dedupeQuestions(result: AnalysisResult): AnalysisResult {
  const kept: ClarificationQuestion[] = [];
  const remap = new Map<string, string>();
  for (const q of result.clarificationQuestions) {
    const twin = kept.find((k) => isSameQuestion(k.question, q.question));
    if (!twin) {
      kept.push({ ...q });
      continue;
    }
    remap.set(q.id, twin.id);
    if (PRIORITY_RANK[q.priority] < PRIORITY_RANK[twin.priority]) twin.priority = q.priority;
    twin.relatedRequirementIds = [...new Set([...(twin.relatedRequirementIds ?? []), ...(q.relatedRequirementIds ?? [])])];
  }
  if (remap.size === 0) return result;
  return {
    ...result,
    clarificationQuestions: kept,
    summary: {
      ...result.summary,
      highPriorityQuestionsCount: kept.filter((q) => q.priority === "high").length,
    },
    nextActions: result.nextActions?.map((a) => ({
      ...a,
      questionIds: [...new Set(a.questionIds.map((id) => remap.get(id) ?? id))],
    })),
  };
}

export function enrichAnalysis(input: AnalysisResult): AnalysisResult {
  const result = dedupeQuestions(input);
  const clarificationQuestions = balanceQuestionPriorities(result.clarificationQuestions).map((q) => {
    const answerOptions =
      q.answerOptions && q.answerOptions.length >= 2 && optionsFitQuestion(q.question, q.answerOptions)
        ? q.answerOptions.slice(0, 4)
        : suggestAnswerOptions(q.question);
    return {
      ...q,
      relatedRequirementIds: linkQuestion(q, result.requirements, result.ambiguities),
      answerOptions,
    };
  });

  const withQuestions = {
    ...result,
    clarificationQuestions,
    summary: {
      ...result.summary,
      highPriorityQuestionsCount: clarificationQuestions.filter((q) => q.priority === "high").length,
    },
  };
  const keyFacts = checkKeyFacts(withQuestions);
  const risks =
    result.risks && result.risks.length > 0
      ? result.risks.map((r, i) => ({
          ...r,
          id: r.id || `risk-${i + 1}`,
          evidence: verifyFactEvidence(result.originalRequest, r.evidence),
        }))
      : deriveRisks(withQuestions, keyFacts);
  const impliedNeeds =
    result.impliedNeeds && result.impliedNeeds.length > 0
      ? result.impliedNeeds
      : deriveImpliedNeeds(result.originalRequest);

  return {
    ...withQuestions,
    keyFacts,
    risks,
    impliedNeeds,
    nextActions: checkNextActions(withQuestions, keyFacts),
  };
}
