import { AnalysisResult } from "@/types/analysis";
import { RawAIAnalysisResponse } from "@/lib/schemas/analysis";
import {
  findExactEvidenceSubstring,
  validateAndBuildAnalysisResult,
} from "./validator";

interface VaguePattern {
  regex: RegExp;
  label: string;
  issue: string;
  clarification: string;
  question: string;
  priority: "high" | "medium" | "low";
}

const VAGUE_PATTERNS: VaguePattern[] = [
  {
    regex: /\bmodern\b/i,
    label: "modern",
    issue: '"Modern" is subjective and does not define a specific visual direction or layout style.',
    clarification: "Define the preferred visual style (e.g., minimalist, editorial, bold, corporate) and share 2-3 reference sites.",
    question: 'What does a "modern" design look like to you? Could you share 2-3 reference websites whose style you like?',
    priority: "medium",
  },
  {
    regex: /\bsimple(?:\s+and\s+attractive)?\b/i,
    label: "simple",
    issue: '"Simple" does not specify layout density, number of sections, or feature boundaries.',
    clarification: "Clarify which elements are essential vs. out of scope, and what visual look feels attractive to the client.",
    question: 'When you say "simple" (or "simple and attractive"), are there specific layouts or visual references you have in mind?',
    priority: "medium",
  },
  {
    regex: /\battractive\b/i,
    label: "attractive",
    issue: '"Attractive" is subjective and depends on brand identity, typography, and colour preferences.',
    clarification: "Confirm brand colours, fonts, logo availability, and visual tone.",
    question: "Do you have existing brand guidelines, colours, or a logo that should guide the visual design?",
    priority: "medium",
  },
  {
    regex: /\bquickly\b|\basap\b|\bsoon\b|\burgent(?:ly)?\b|\bfast\s+turnaround\b/i,
    label: "quickly / ASAP",
    issue: 'Urgency wording ("quickly" / "ASAP") does not establish a concrete target launch date or milestone schedule.',
    clarification: "Confirm the exact target launch date and whether there is a hard external deadline.",
    question: "What is your exact target launch date or deadline, and is it tied to a specific event?",
    priority: "high",
  },
  {
    regex: /\buser[- ]friendly\b|\bintuitive\b|\beasy\s+to\s+use\b/i,
    label: "user-friendly",
    issue: '"User-friendly" does not specify target user personas, accessibility needs, or key user flows.',
    clarification: "Identify the primary audience and any accessibility or usability requirements.",
    question: "Who are the primary users, and are there specific usability or accessibility standards we should follow?",
    priority: "low",
  },
  {
    regex: /\bprofessional\b|\bclean\b|\bnice\b/i,
    label: "professional",
    issue: "Subjective quality adjectives do not define concrete design deliverables or brand tone.",
    clarification: "Clarify brand tone and reference examples.",
    question: "Could you share examples of competitor or inspiration sites that match the tone you want?",
    priority: "low",
  },
  {
    regex: /\bfast\b|\bhigh\s+performance\b/i,
    label: "fast",
    issue: '"Fast" does not specify measurable performance targets (e.g., load time or Core Web Vitals).',
    clarification: "Clarify whether specific performance benchmarks or hosting constraints apply.",
    question: "Are there specific page-speed targets or hosting environments we need to plan for?",
    priority: "low",
  },
  {
    regex: /\b(?:highly\s+)?secure\b|\bsecurity\b/i,
    label: "secure",
    issue: '"Secure" does not specify compliance standards, authentication requirements, or data protection rules.',
    clarification: "Clarify what sensitive data is handled and whether compliance (GDPR, PCI, etc.) is required.",
    question: "What kind of user data will the system handle, and are there specific security or compliance requirements?",
    priority: "high",
  },
  {
    regex: /\badvanced\b/i,
    label: "advanced",
    issue: '"Advanced" is open-ended and can dramatically expand scope and development effort.',
    clarification: "List the exact metrics, filters, or capabilities required.",
    question: 'Which specific capabilities do you expect under "advanced" so we can scope them accurately?',
    priority: "high",
  },
  {
    regex: /\bcomplete\b|\bfully\s+functional\b|\bend[- ]to[- ]end\b/i,
    label: "complete / fully functional",
    issue: '"Complete" or "fully functional" implies an undefined set of features unless every workflow is listed.',
    clarification: "Define the exact workflows included in v1 vs. future phases.",
    question: 'Which exact workflows must be working for the initial launch to consider it "complete"?',
    priority: "high",
  },
  {
    regex: /\bscalable\b|\brobust\b/i,
    label: "scalable / robust",
    issue: '"Scalable" does not specify expected traffic volume, concurrent users, or growth targets.',
    clarification: "Confirm expected traffic and growth expectations.",
    question: "What traffic volume or user count do you expect at launch and over the first year?",
    priority: "medium",
  },
];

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
    const firstSentence = sentences[0] ?? requestText.slice(0, 80);
    projectTitle =
      firstSentence.length > 55
        ? `${firstSentence.slice(0, 52).trim()}...`
        : firstSentence;
  }

  // 2. Detect explicit pages / screens
  const pageMatches = [
    ...requestText.matchAll(
      /\b(homepage|home\s+page|landing\s+page|menu\s+page|contact\s+page|about\s+(?:us\s+)?page|pricing\s+page|services\s+page|blog\s+page|checkout\s+page|dashboard|admin\s+panel|profile\s+page)\b/gi
    ),
  ];
  for (const m of pageMatches) {
    const exact = findExactEvidenceSubstring(requestText, m[0]);
    const sentence = sentences.find((s) =>
      s.toLowerCase().includes(m[0].toLowerCase())
    );
    const isHypothetical = sentence ? HYPOTHETICAL_RE.test(sentence) : false;
    const label = capitalize(m[1].toLowerCase());

    addRequirement({
      title: label,
      description: `Include a ${m[1].toLowerCase()} in the application.`,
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
      const exact = findExactEvidenceSubstring(requestText, match[0]);
      const sentence = sentences.find((s) => fp.regex.test(s));
      const isHypothetical = sentence ? HYPOTHETICAL_RE.test(sentence) : false;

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
  const explicitDateMatch = requestText.match(
    /\b(?:by|before|deadline(?:\s+is)?|launch(?:\s+on)?)\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d+\s+(?:days?|weeks?|months?))\b/i
  );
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

  // 6. Detect explicit budget
  const budgetMatch = requestText.match(
    /(?:[$£€]\s?\d[\d,]*(?:\.\d{2})?|\b\d[\d,]*\s?(?:usd|eur|gbp|dollars)\b)/i
  );
  if (budgetMatch) {
    const exact = findExactEvidenceSubstring(requestText, budgetMatch[0]);
    addRequirement({
      title: "Stated budget",
      description: `Client mentioned budget figure: ${exact ?? budgetMatch[0]}.`,
      category: "Budget",
      status: "confirmed",
      evidence: exact,
      reason: "Explicit budget figure provided.",
      priority: "high",
    });
    confirmedConstraints.push(`Budget constraint: ${exact ?? budgetMatch[0]}`);
  }

  // 7. Detect explicit technical constraints
  const techMatches = [
    ...requestText.matchAll(
      /\b(wordpress|shopify|webflow|next\.?js|react|mobile[- ]responsive|responsive\s+design|seo|wcag|gdpr)\b/gi
    ),
  ];
  for (const tm of techMatches) {
    const exact = findExactEvidenceSubstring(requestText, tm[0]);
    addRequirement({
      title: `Technical requirement: ${tm[1]}`,
      description: `Client explicitly mentioned ${tm[1]}.`,
      category: "Technical constraints",
      status: "confirmed",
      evidence: exact,
      reason: "Explicitly specified technical platform or constraint.",
      priority: "medium",
    });
    confirmedConstraints.push(`Technical: ${tm[1]}`);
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
        "Without a concrete target date, it is impossible to plan sprint capacity or confirm feasibility.",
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
      field: "Page count & site structure",
      reason:
        "The number of unique pages or screens is a primary driver of design and development effort.",
      question:
        "How many pages or screens are needed in total, and what should each one contain?",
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
        "Do you already have a domain and hosting provider, or should we handle deployment and hosting setup?",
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
        "Who will write and supply the website text copy (headings, descriptions, about text, and legal pages)?",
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

  if (!budgetMatch) {
    missingInfo.push({
      id: `missing-${missingInfo.length + 1}`,
      field: "Budget range",
      reason:
        "Knowing the target budget helps align technical choices and scope priorities before estimating.",
      question:
        "Do you have an approximate budget range in mind for this initial version?",
      priority: "low",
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

  const confirmedReqCount = requirements.filter(
    (r) => r.status === "confirmed"
  ).length;

  const projectSummary =
    confirmedReqCount > 0
      ? `Client requested ${projectTitle.toLowerCase()} with ${confirmedReqCount} confirmed requirement(s), ${ambiguities.length} ambiguous expression(s), and ${missingInfo.length} open decision(s) requiring clarification.`
      : `Vague initial request ("${projectTitle}") with no concrete confirmed deliverables yet; ${missingInfo.length} critical decision(s) must be clarified before scoping.`;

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
  };

  return validateAndBuildAnalysisResult(raw, requestText, {
    analysisMode: "fallback",
    providerLabel: "Heuristic Fallback Analyzer (Offline Mode)",
    fallbackReason,
  });
}
