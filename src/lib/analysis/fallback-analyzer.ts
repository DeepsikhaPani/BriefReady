import { AnalysisResult } from "@/types/analysis";
import { RawAIAnalysisResponse } from "@/lib/schemas/analysis";
import {
  findExactEvidenceSubstring,
  validateAndBuildAnalysisResult,
} from "./validator";
import { VAGUE_PATTERNS } from "./vague-terms";


const HYPOTHETICAL_RE =
  /\b(?:maybe|might|could\s+also|optionally|eventually|if\s+possible|nice\s+to\s+have|down\s+the\s+road|later\s+on|perhaps|possibly)\b/i;

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

const NEGATION_RE = /\b(?:no|not|don't|do not|doesn't|won't|without|never|isn't|aren't)\b/i;

/** Opening pleasantries that make poor titles ("Hi team,", "Hello Sam -"). */
const GREETING_RE = /^(?:hi|hello|hey|dear|good\s+(?:morning|afternoon|evening)|greetings)\b[^,.!?\n-]{0,40}[,.!?\n-]\s*/i;

/** A short, readable title from free text: greeting dropped, cut at a word boundary. */
export function titleFromText(text: string, max = 60): string {
  const cleaned = text.replace(GREETING_RE, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "Client Project Brief";
  if (cleaned.length <= max) return capitalize(cleaned.replace(/[.,;:!?]+$/, ""));
  const cut = cleaned.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${capitalize((lastSpace > 20 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:!?]+$/, ""))}…`;
}

type ProjectKind = "mobile app" | "web app" | "online store" | "website";

export function detectProjectKind(lower: string): ProjectKind {
  if (/\b(?:mobile\s+app|ios|android|app\s+store|play\s+store)\b/.test(lower)) return "mobile app";
  if (/\b(?:e-?commerce|online\s+store|shop(?:ify)?|webshop)\b/.test(lower)) return "online store";
  if (/\b(?:web\s+app(?:lication)?|saas|internal\s+tool|crm|erp)\b/.test(lower)) return "web app";
  // A website that has a portal or dashboard in it is still a website project.
  if (/\b(?:website|web\s+site|site|landing\s+page|homepage|wordpress)\b/.test(lower)) return "website";
  if (/\b(?:dashboard|portal|platform)\b/.test(lower)) return "web app";
  return "website";
}

/**
 * A clean project name from the message, such as "Northwind Logistics website redesign",
 * instead of the first sentence cut off mid-way. Returns null when the message names neither.
 */
export function deriveProjectTitle(text: string, kind: ProjectKind): string | null {
  const company = text.match(
    /\b(?:we(?:'|’)re|we\s+are|this\s+is|i(?:'|’)m\s+from|i\s+am\s+from|on\s+behalf\s+of)\s+((?:[A-Z][\w&'’-]*)(?:\s+(?:[A-Z][\w&'’-]*|&|of|and)){0,4})/
  )?.[1];
  const cleanCompany = company?.replace(/\s+(?:and|of|&)$/i, "").trim();
  const lower = text.toLowerCase();
  const noun = kind === "online store" ? "online store" : kind;
  const action = /\b(?:redesign|re-design|revamp|refresh|overhaul|rebuild|outdated)\b/.test(lower)
    ? `${noun} redesign`
    : /\b(?:new|build|create|launch)\b/.test(lower)
      ? `new ${noun}`
      : noun;
  if (cleanCompany) return `${cleanCompany} ${action}`;
  if (action !== noun) return capitalize(action);
  return null;
}

export function runFallbackAnalysis(
  requestText: string,
  fallbackReason?: string
): AnalysisResult {
  const sentences = splitSentences(requestText);
  const lower = requestText.toLowerCase();

  const requirements: RawAIAnalysisResponse["requirements"] = [];
  const ambiguities: RawAIAnalysisResponse["ambiguities"] = [];
  const missingInfo: RawAIAnalysisResponse["missing_information"] = [];
  const deliverables: RawAIAnalysisResponse["deliverables"] = [];
  const confirmedObjectives: string[] = [];
  const confirmedConstraints: string[] = [];
  const confirmedResponsibilities: string[] = [];
  const scopeNotes: string[] = [];

  let reqCounter = 1;
  const seenReqTitles = new Set<string>();

  const addRequirement = (
    item: Omit<RawAIAnalysisResponse["requirements"][number], "id">
  ) => {
    const key = item.title.toLowerCase();
    if (seenReqTitles.has(key)) return;
    seenReqTitles.add(key);
    requirements.push({ id: `req-${reqCounter++}`, ...item });
  };

  const kind = detectProjectKind(lower);
  const surface = kind === "mobile app" ? "app" : kind === "web app" ? "application" : kind === "online store" ? "store" : "website";

  /** The whole sentence a keyword sits in, verbatim, so a bare word is never the only proof. */
  const sentenceEvidence = (keyword: string): { evidence: string | null; sentence: string | undefined } => {
    const sentence = sentences.find((sn) => sn.toLowerCase().includes(keyword.toLowerCase()));
    const evidence = sentence
      ? findExactEvidenceSubstring(requestText, sentence.length > 300 ? sentence.slice(0, 300) : sentence)
      : findExactEvidenceSubstring(requestText, keyword);
    return { evidence, sentence };
  };
  const isTentative = (sentence: string | undefined) =>
    sentence ? HYPOTHETICAL_RE.test(sentence) || NEGATION_RE.test(sentence) : false;

  // 1. Detect project type & domain
  const projectTypeMatch = requestText.match(
    /\b(?:build|create|develop|design|need|want)\s+(?:a|an)\s+([^.!?]{3,60}?\b(?:website|web\s+app(?:lication)?|mobile\s+app|e-?commerce\s+store|dashboard|landing\s+page|portfolio|platform|portal|api))\b/i
  );
  let projectTitle = "Client Project Brief";
  if (projectTypeMatch) {
    const matchedPhrase = findExactEvidenceSubstring(
      requestText,
      projectTypeMatch[0]
    );
    const domainMatch = requestText.match(
      /\bfor\s+(?:our|a|an|the)\s+([a-z0-9\s-]{3,40}?)(?:[.!,]|$)/i
    );
    const domainLabel = domainMatch ? ` for ${domainMatch[1].trim()}` : "";
    const rawType = projectTypeMatch[1].replace(/\b(?:modern|simple|new)\b/gi, "").trim();
    projectTitle = `${capitalize(rawType || "Project")}${domainLabel}`;

    const isHypothetical = HYPOTHETICAL_RE.test(projectTypeMatch[0]);
    addRequirement({
      title: capitalize(rawType || "Project deliverable"),
      description: `Build a ${rawType || "digital product"}${domainLabel}.`,
      category: "Project type",
      status: isHypothetical ? "unclear" : "confirmed",
      evidence: matchedPhrase,
      reason: isHypothetical
        ? "Stated conditionally; confirm whether this is committed for v1."
        : "Explicitly requested as the core project deliverable.",
      priority: "high",
    });

    if (!isHypothetical && matchedPhrase) {
      confirmedObjectives.push(
        `Deliver a ${rawType || "project"}${domainLabel}.`
      );
      deliverables.push({
        id: `del-${deliverables.length + 1}`,
        title: capitalize(rawType || "Core Project"),
        description: `Complete ${rawType || "project"}${domainLabel}`,
        status: "confirmed",
        evidence: matchedPhrase,
        reason: "",
      });
    }
  } else {
    // Skip a bare greeting line ("Hi team,") when picking the sentence to title from.
    const firstSentence =
      sentences.find((sentence) => sentence.replace(GREETING_RE, "").trim().split(/\s+/).length >= 3) ??
      sentences[0] ??
      requestText.slice(0, 80);
    projectTitle = deriveProjectTitle(requestText, detectProjectKind(lower)) ?? titleFromText(firstSentence);
  }

  // 2. Detect explicit pages / screens
  const pageMatches = [
    ...requestText.matchAll(
      /\b(homepage|home\s+page|landing\s+page|menu\s+page|contact\s+page|about\s+(?:us\s+)?page|pricing\s+page|services\s+page|blog\s+page|checkout\s+page|dashboard|admin\s+panel|profile\s+page)\b/gi
    ),
  ];
  for (const m of pageMatches) {
    // "Internal dashboard" as the project type already covers a "dashboard" page.
    if (requirements.some((r) => r.category === "Project type" && r.title.toLowerCase().includes(m[1].toLowerCase()))) continue;
    const { evidence: exact, sentence } = sentenceEvidence(m[0]);
    const isHypothetical = isTentative(sentence);
    const label = capitalize(m[1].toLowerCase());

    addRequirement({
      title: label,
      description: `Include a ${m[1].toLowerCase()} in the ${surface}.`,
      category: "Pages or screens",
      status: isHypothetical ? "unclear" : "confirmed",
      evidence: exact,
      reason: isHypothetical
        ? "Mentioned as a possibility rather than a confirmed commitment."
        : "Explicitly listed as a required page or screen.",
      priority: "high",
    });

    if (!isHypothetical && exact) {
      deliverables.push({
        id: `del-${deliverables.length + 1}`,
        title: label,
        description: `Designed and implemented ${m[1].toLowerCase()}.`,
        status: "confirmed",
        evidence: exact,
        reason: "",
      });
    }
  }

  // 3. Detect explicit features & functionality
  const featurePatterns: Array<{
    regex: RegExp;
    title: string;
    description: string;
  }> = [
    {
      regex: /\b(?:contact\s+(?:us\s+)?(?:through\s+a\s+)?form|contact\s+form)\b/i,
      title: "Contact form",
      description: "Visitors can submit inquiries through a contact form.",
    },
    {
      regex: /\b(?:view\s+(?:our\s+)?products|product\s+(?:catalogue|catalog|showcase|listing))\b/i,
      title: "Product viewing functionality",
      description: "Customers can view products on the site.",
    },
    {
      regex: /\b(?:search|filter(?:ing)?)\b/i,
      title: "Search / filtering",
      description: "Users can search or filter content.",
    },
    {
      regex: /\b(?:booking|appointment|reservation)\b/i,
      title: "Booking / reservations",
      description: "Users can book appointments or reservations.",
    },
    {
      regex: /\b(?:login|sign\s*in|authentication|user\s+accounts?)\b/i,
      title: "User authentication",
      description: "Users can sign in or manage accounts.",
    },
    {
      regex: /\b(?:payment|checkout|stripe|paypal|online\s+ordering)\b/i,
      title: "Payments / online ordering",
      description: "Users can complete payments or orders online.",
    },
    {
      regex: /\b(?:analytics|reporting|charts?)\b/i,
      title: "Analytics / reporting",
      description: "System includes analytics or reporting capabilities.",
    },
  ];

  for (const fp of featurePatterns) {
    const match = requestText.match(fp.regex);
    if (match) {
      const { evidence: exact, sentence } = sentenceEvidence(match[0]);
      const isHypothetical = isTentative(sentence);

      addRequirement({
        title: fp.title,
        description: fp.description,
        category: "Features and functionality",
        status: isHypothetical ? "unclear" : "confirmed",
        evidence: exact,
        reason: isHypothetical
          ? "Mentioned conditionally or as a future/optional idea; confirm if required for launch."
          : "Explicitly requested functionality.",
        priority: "high",
      });

      if (!isHypothetical && exact) {
        deliverables.push({
          id: `del-${deliverables.length + 1}`,
          title: fp.title,
          description: fp.description,
          status: "confirmed",
          evidence: exact,
          reason: "",
        });
      }
    }
  }

  // 4. Detect client & developer responsibilities
  for (const sentence of sentences) {
    if (
      /\b(?:we\s+will\s+provide|client\s+will\s+(?:provide|supply)|we(?:'ll|\s+will)\s+supply|we\s+have\s+(?:the\s+)?(?:photos|photographs|content|copy|logo))\b/i.test(
        sentence
      )
    ) {
      const exact = findExactEvidenceSubstring(requestText, sentence);
      addRequirement({
        title: "Client-provided assets/content",
        description: sentence,
        category: "Client responsibilities",
        status: "confirmed",
        evidence: exact,
        reason: "Client explicitly committed to providing these assets.",
        priority: "medium",
      });
      confirmedResponsibilities.push(`Client: ${sentence}`);
    } else if (
      /\b(?:you\s+will|developer\s+will|agency\s+will)\b/i.test(sentence)
    ) {
      const exact = findExactEvidenceSubstring(requestText, sentence);
      addRequirement({
        title: "Developer responsibility",
        description: sentence,
        category: "Developer responsibilities",
        status: "confirmed",
        evidence: exact,
        reason: "Explicitly assigned to the developer/team.",
        priority: "medium",
      });
      confirmedResponsibilities.push(`Developer: ${sentence}`);
    }
  }

  // 5. Detect explicit deadlines vs vague urgency
  const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
  const DATE_PATTERNS = [
    // "by March 15", "before 15 March 2027", "deadline is 03/15", "launch on 2027-03-15", "by end of Q3"
    new RegExp(
      "\\b(?:by|before|deadline(?:\\s+is)?|launch(?:\\s+on|\\s+by)?|go[- ]live(?:\\s+(?:on|by))?|due(?:\\s+(?:on|by))?|ready\\s+by)\\s+(?:the\\s+)?(?:" +
        `${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}(?:\\s+\\d{4})?|${MONTH}\\s+\\d{4}|` +
        "\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|(?:end\\s+of\\s+)?q[1-4](?:\\s+\\d{4})?|" +
        `end\\s+of\\s+(?:${MONTH}|the\\s+(?:month|quarter|year))|\\d+\\s+(?:days?|weeks?|months?))`,
      "i"
    ),
    // "within 6 weeks", "in 3 months"
    /\b(?:within|in)\s+(?:the\s+next\s+)?\d+\s+(?:days?|weeks?|months?)\b/i,
    // "in Q3", "for Q2 2027"
    /\b(?:in|for|during)\s+q[1-4](?:\s+\d{4})?\b/i,
  ];
  const explicitDateMatch = DATE_PATTERNS.map((re) => requestText.match(re)).find(Boolean) ?? null;
  const confirmedTimeline = explicitDateMatch
    ? findExactEvidenceSubstring(requestText, explicitDateMatch[0])
    : null;

  if (confirmedTimeline) {
    addRequirement({
      title: "Target timeline",
      description: `Explicit timeline mentioned: ${confirmedTimeline}.`,
      category: "Deadline and milestones",
      status: "confirmed",
      evidence: confirmedTimeline,
      reason: "Explicit deadline or timeframe stated in the request.",
      priority: "high",
    });
  }

  // 6. Detect explicit budget. A figure hedged as "flexible", "around" or "TBD" is not a confirmed budget.
  const budgetMatch = requestText.match(
    /(?:[$£€₹]\s?\d[\d,]*(?:\.\d+)?\s?(?:k|m|lakh|lakhs|crore)?\b|\b\d[\d,]*(?:\.\d+)?\s?(?:usd|eur|gbp|inr|dollars|euros|pounds|rupees|lakh|lakhs|crore)\b)/i
  );
  const BUDGET_HEDGE_RE = /\b(?:flexible|negotiable|tbd|to\s+be\s+(?:decided|confirmed)|around|approx(?:imately)?|roughly|about|ballpark|open|depends|not\s+sure|maybe|or\s+so|ish)\b/i;
  const budgetWithoutFigure = !budgetMatch && /\bbudget\b/i.test(requestText);
  let budgetHedged = false;
  if (budgetMatch) {
    const { evidence: budgetSentenceEvidence, sentence: budgetSentence } = sentenceEvidence(budgetMatch[0]);
    const exact = findExactEvidenceSubstring(requestText, budgetMatch[0]);
    budgetHedged = budgetSentence ? BUDGET_HEDGE_RE.test(budgetSentence) : false;
    addRequirement({
      title: budgetHedged ? "Approximate budget" : "Stated budget",
      description: `Client mentioned budget figure: ${exact ?? budgetMatch[0]}${budgetHedged ? " (described as approximate or flexible)" : ""}.`,
      category: "Budget",
      status: budgetHedged ? "unclear" : "confirmed",
      evidence: budgetSentenceEvidence ?? exact,
      reason: budgetHedged
        ? "A figure was given but hedged; confirm the actual ceiling before estimating."
        : "Explicit budget figure provided.",
      priority: "high",
    });
    if (!budgetHedged) confirmedConstraints.push(`Budget constraint: ${exact ?? budgetMatch[0]}`);
  } else if (budgetWithoutFigure) {
    const { evidence, sentence } = sentenceEvidence("budget");
    addRequirement({
      title: "Budget not specified",
      description:
        sentence && BUDGET_HEDGE_RE.test(sentence)
          ? "The client called the budget flexible or open but gave no figure."
          : "The client mentioned a budget but gave no figure.",
      category: "Budget",
      status: "unclear",
      evidence,
      reason: "No amount was stated; a range is needed before estimating.",
      priority: "medium",
    });
  }

  // 7. Detect explicit technical constraints
  const techMatches = [
    ...requestText.matchAll(
      /\b(wordpress|shopify|webflow|wix|squarespace|next\.?js|react\s+native|react|flutter|mobile[- ]responsive|responsive\s+design|seo|wcag|gdpr|hipaa|soc\s?2|iso\s?27001|pci(?:[- ]dss)?|sap|salesforce|hubspot|okta|azure\s+ad|entra\s+id|snowflake|bigquery|power\s?bi|tableau|zendesk|jira|slack|microsoft\s+teams|sharepoint|aws|azure|google\s+cloud|gcp|firebase|postgres(?:ql)?|mysql|mongodb|stripe|razorpay|paypal|quickbooks|xero)\b/gi
    ),
  ];
  const seenTech = new Set<string>();
  for (const tm of techMatches) {
    const name = tm[1].replace(/\s+/g, " ");
    if (seenTech.has(name.toLowerCase())) continue;
    seenTech.add(name.toLowerCase());
    const { evidence: exact, sentence } = sentenceEvidence(tm[0]);
    const tentative = isTentative(sentence);
    addRequirement({
      title: `Named system or standard: ${name}`,
      description: tentative
        ? `${name} is mentioned, but not as a firm requirement; confirm how it's involved.`
        : `Work with ${name} as described by the client; confirm the exact integration or compliance scope.`,
      category: "Technical constraints",
      // Naming a system says it's involved, not what to build with it.
      status: tentative ? "unclear" : "confirmed",
      evidence: exact,
      reason: tentative
        ? "Mentioned conditionally or in a negative sentence."
        : "The client named this platform, system or standard.",
      priority: "medium",
    });
    if (!tentative) confirmedConstraints.push(`Uses or must comply with: ${name}`);
  }

  // 8. Detect vague expressions (Ambiguity & Scope Gap Analysis)
  const seenAmbiguities = new Set<string>();
  for (const pattern of VAGUE_PATTERNS) {
    const match = requestText.match(pattern.regex);
    if (match) {
      const exactPhrase =
        findExactEvidenceSubstring(requestText, match[0]) ?? match[0];
      const key = pattern.label.toLowerCase();
      if (seenAmbiguities.has(key)) continue;
      seenAmbiguities.add(key);

      ambiguities.push({
        id: `amb-${ambiguities.length + 1}`,
        phrase: exactPhrase,
        issue: pattern.issue,
        clarification: pattern.clarification,
        question: pattern.question,
        priority: pattern.priority,
      });

      scopeNotes.push(`"${exactPhrase}" — ${pattern.clarification}`);

      // Also record as an unclear requirement if it represents a design or timeline expectation
      if (
        pattern.label === "modern" ||
        pattern.label === "simple" ||
        pattern.label === "attractive"
      ) {
        addRequirement({
          title: `Design direction ("${exactPhrase}")`,
          description: `Client requested a "${exactPhrase}" design, which is subjective.`,
          category: "Design requirements",
          status: "unclear",
          evidence: exactPhrase,
          reason: pattern.issue,
          priority: pattern.priority,
        });
      } else if (pattern.label === "quickly / ASAP") {
        addRequirement({
          title: `Unspecified timeline ("${exactPhrase}")`,
          description: `Client wants delivery "${exactPhrase}" without a specific date.`,
          category: "Deadline and milestones",
          status: "unclear",
          evidence: exactPhrase,
          reason: pattern.issue,
          priority: "high",
        });
      }
    }
  }

  // 9. Identify Missing Information (never invent requirements!)
  if (!confirmedTimeline) {
    missingInfo.push({
      id: `missing-${missingInfo.length + 1}`,
      field: "Exact deadline & milestones",
      reason:
        "Without a concrete target date, the work can't be planned or checked for feasibility.",
      question:
        "What is your target launch date, and are there interim milestones (e.g., design approval) we should hit?",
      priority: "high",
    });
  }

  if (/\bmenu\s+page\b/i.test(lower)) {
    missingInfo.push({
      id: `missing-${missingInfo.length + 1}`,
      field: "Menu page structure & details",
      reason:
        "Menu complexity varies widely depending on whether prices, categories, dietary tags, or item descriptions are needed.",
      question:
        "Should the menu page display prices, product categories, descriptions, and dietary/allergen tags?",
      priority: "high",
    });
  }

  if (/\bcontact\s+(?:us\s+)?(?:through\s+a\s+)?form|contact\s+form\b/i.test(lower)) {
    missingInfo.push({
      id: `missing-${missingInfo.length + 1}`,
      field: "Contact form behaviour & notifications",
      reason:
        "Form submissions require a destination (email notifications, database storage, or spam protection) to be functional.",
      question:
        "Where should contact form submissions be sent, and do you need automated email notifications or spam protection?",
      priority: "medium",
    });
  }

  if (pageMatches.length === 0) {
    missingInfo.push({
      id: `missing-${missingInfo.length + 1}`,
      field: kind === "website" || kind === "online store" ? "Page count & site structure" : "Screens & main user flows",
      reason:
        "The number of unique pages or screens is a primary driver of design and development effort.",
      question:
        kind === "website" || kind === "online store"
          ? "How many pages are needed in total, and what should each one contain?"
          : `Which screens or main user flows should the ${surface} have in the first version?`,
      priority: "high",
    });
  }

  if (
    !/\b(?:host|hosting|domain|deploy|deployment|server|vercel|netlify|aws)\b/i.test(
      lower
    )
  ) {
    missingInfo.push({
      id: `missing-${missingInfo.length + 1}`,
      field: "Hosting & deployment responsibility",
      reason:
        "Unclear ownership of domain, hosting, and deployment can delay launch and create unexpected costs.",
      question:
        kind === "mobile app"
          ? "Who will own the App Store / Play Store accounts and the backend hosting: you, or should we set them up?"
          : "Do you already have a domain and hosting provider, or should we handle deployment and hosting setup?",
      priority: "medium",
    });
  }

  if (
    !/\b(?:copy|text\s+content|written\s+content|we\s+will\s+provide\s+(?:all\s+)?content)\b/i.test(
      lower
    )
  ) {
    missingInfo.push({
      id: `missing-${missingInfo.length + 1}`,
      field: "Written copy & remaining content",
      reason:
        "Copywriting delays are one of the most common causes of project overruns if ownership is not agreed upfront.",
      question:
        `Who will write and supply the ${surface} text (headings, descriptions, help text and legal pages)?`,
      priority: "high",
    });
  }

  missingInfo.push({
    id: `missing-${missingInfo.length + 1}`,
    field: "Acceptance criteria",
    reason:
      "Without agreed acceptance criteria, both parties may have different definitions of 'done' at handoff.",
    question:
      "What specific criteria or sign-off checks will you use to confirm the project is ready for launch?",
    priority: "medium",
  });

  if (!budgetMatch || budgetHedged) {
    missingInfo.push({
      id: `missing-${missingInfo.length + 1}`,
      field: "Budget range",
      reason:
        "Knowing the target budget helps align technical choices and scope priorities before estimating.",
      question: budgetMatch
        ? "You mentioned a budget figure. Is that a firm ceiling, or a starting point we can adjust with scope?"
        : "Do you have an approximate budget range in mind for this initial version?",
      priority: budgetWithoutFigure ? "medium" : "low",
    });
  }

  // Ensure at least one requirement exists even on very short/vague prompts
  if (requirements.length === 0) {
    const exact = findExactEvidenceSubstring(requestText, sentences[0] ?? requestText);
    addRequirement({
      title: "Unscoped project request",
      description:
        "The request expresses a general intent but lacks specific pages, features, or constraints.",
      category: "Project overview",
      status: "unclear",
      evidence: exact,
      reason:
        "Too high-level to confirm concrete deliverables without follow-up clarification.",
      priority: "high",
    });
  }

  // Placeholder; rewritten below from the validated counts so the numbers always match the result.
  const projectSummary = `Client request: ${projectTitle}.`;

  const raw: RawAIAnalysisResponse = {
    project_title: projectTitle,
    project_summary: projectSummary,
    requirements,
    ambiguities,
    missing_information: missingInfo,
    deliverables,
    clarification_questions: [],
    confirmed_objectives: confirmedObjectives,
    confirmed_constraints: confirmedConstraints,
    confirmed_timeline: confirmedTimeline,
    confirmed_responsibilities: confirmedResponsibilities,
    acceptance_criteria: null,
    open_decisions: missingInfo.map((m) => `${m.field}: ${m.question}`),
    scope_clarification_notes: scopeNotes,
    // Filled in deterministically by the enrichment step in the validator.
    key_facts: [],
    implied_needs: [],
    risks: [],
    next_actions: [],
  };

  const result = validateAndBuildAnalysisResult(raw, requestText, {
    analysisMode: "fallback",
    providerLabel: "Heuristic Fallback Analyzer (Offline Mode)",
    fallbackReason,
  });
  const { confirmedCount, unclearCount } = result.summary;
  const openQuestions = result.clarificationQuestions.length;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const summaryText =
    confirmedCount > 0
      ? `${projectTitle}: ${plural(confirmedCount, "confirmed requirement")}, ${plural(unclearCount, "item")} to clarify, and ${plural(openQuestions, "open question")} for the client.`
      : `${projectTitle}: the request is still general, with no confirmed requirements yet. ${plural(openQuestions, "question")} should be answered before scoping.`;
  return {
    ...result,
    projectSummary: summaryText,
    brief: {
      ...result.brief,
      projectOverview: { ...result.brief.projectOverview, value: summaryText, originalValue: summaryText },
    },
  };
}
