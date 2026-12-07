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
        questions: [pattern.question],
        examples: [pattern.clarification],
        riskIfUnresolved:
          "Unaligned expectations may cause rework or scope disputes during review.",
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
  const pushMissing = (
    item: Omit<RawAIAnalysisResponse["missing_information"][number], "id">
  ) => {
    missingInfo.push({
      id: `missing-${missingInfo.length + 1}`,
      ...item,
    });
  };

  if (!confirmedTimeline) {
    pushMissing({
      field: "Exact deadline & milestones",
      evidence: null,
      whyUnclear: "No target launch date or milestone schedule is stated in the request.",
      reason:
        "Without a concrete target date, it is impossible to plan sprint capacity or confirm feasibility.",
      impact: "Prevents accurate scheduling and resource allocation.",
      question:
        "What is your target launch date, and are there interim milestones (e.g., design approval) we should hit?",
      questions: [
        "What is your target launch date?",
        "Are there interim milestones (e.g., design approval or beta testing) we should hit?",
      ],
      examples: ["Launch within 6 weeks", "Phased MVP in 4 weeks, full release in 8 weeks"],
      riskIfUnresolved: "Unrealistic delivery expectations or missed business deadlines.",
      priority: "high",
    });
  }

  if (/\bmenu\s+page\b/i.test(lower)) {
    pushMissing({
      field: "Menu page structure & details",
      evidence: findExactEvidenceSubstring(requestText, "menu page"),
      whyUnclear: "Menu layout, item metadata, and update workflow are not specified.",
      reason:
        "Menu complexity varies widely depending on whether prices, categories, dietary tags, or item descriptions are needed.",
      impact: "Changes frontend layout and CMS data modeling.",
      question:
        "Should the menu page display prices, product categories, descriptions, and dietary/allergen tags?",
      questions: [
        "Should the menu page display prices, categories, descriptions, and dietary/allergen tags?",
        "Will you need to update menu items yourself through an admin interface?",
      ],
      examples: ["Categorized list with prices and dietary icons", "Static PDF or simple text menu"],
      riskIfUnresolved: "Rework to menu templates and data structure after initial build.",
      priority: "high",
    });
  }

  if (/\bcontact\s+(?:us\s+)?(?:through\s+a\s+)?form|contact\s+form\b/i.test(lower)) {
    pushMissing({
      field: "Contact form behaviour & notifications",
      evidence: findExactEvidenceSubstring(requestText, "contact form"),
      whyUnclear: "Form fields, submission destination, and spam protection are unspecified.",
      reason:
        "Form submissions require a destination (email notifications, database storage, or spam protection) to be functional.",
      impact: "Affects backend email integration and admin storage requirements.",
      question:
        "Where should contact form submissions be sent, and do you need automated email notifications or spam protection?",
      questions: [
        "What fields should the contact form collect?",
        "Where should submissions be sent, and do you need auto-reply emails or spam protection?",
      ],
      examples: ["Name, email, message sent to info@company.com with reCAPTCHA", "Stored in admin dashboard + email alert"],
      riskIfUnresolved: "Missed customer inquiries or spam flooding after launch.",
      priority: "medium",
    });
  }

  if (/\b(?:dashboard|analytics|reports?)\b/i.test(lower)) {
    pushMissing({
      field: "Dashboard metrics, data sources & roles",
      evidence:
        findExactEvidenceSubstring(requestText, "dashboard") ??
        findExactEvidenceSubstring(requestText, "analytics"),
      whyUnclear: "Specific charts, KPIs, date filters, and role-based views are not defined.",
      reason:
        "Dashboard complexity depends heavily on data aggregations, real-time vs cached updates, and export needs.",
      impact: "Significantly impacts database queries, charting libraries, and backend APIs.",
      question:
        "Which specific metrics, charts, and filters should appear on the dashboard, and who can view them?",
      questions: [
        "What key metrics or charts must be displayed on the dashboard?",
        "Do users need CSV/PDF export or custom date-range filtering?",
      ],
      examples: ["Daily/monthly summary cards with 2 charts and CSV export", "Real-time multi-tenant analytics"],
      riskIfUnresolved: "Building wrong visualizations or missing critical reporting workflows.",
      priority: "high",
    });
  }

  if (/\b(?:auth(?:entication)?|login|sign\s*in|user\s+accounts?)\b/i.test(lower)) {
    pushMissing({
      field: "Authentication & user role permissions",
      evidence:
        findExactEvidenceSubstring(requestText, "authentication") ??
        findExactEvidenceSubstring(requestText, "login"),
      whyUnclear: "Login methods, password recovery, and user role permissions are not detailed.",
      reason:
        "Supporting social OAuth, SSO, MFA, or granular role permissions changes security architecture and effort.",
      impact: "Affects auth provider choice, session handling, and access-control rules.",
      question:
        "Which sign-in methods (email/password, Google OAuth, SSO) and user roles are required?",
      questions: [
        "Should users sign in with email/password, social login (Google), or enterprise SSO?",
        "What distinct user roles and permissions are needed?",
      ],
      examples: ["Email/password + Google OAuth with Admin and Member roles", "Simple single-role email login"],
      riskIfUnresolved: "Security gaps or costly refactoring of access-control checks later.",
      priority: "high",
    });
  }

  if (/\b(?:stripe|billing|subscription|checkout|payment)\b/i.test(lower)) {
    pushMissing({
      field: "Payment & billing workflow details",
      evidence:
        findExactEvidenceSubstring(requestText, "billing") ??
        findExactEvidenceSubstring(requestText, "checkout") ??
        findExactEvidenceSubstring(requestText, "payment"),
      whyUnclear: "Pricing tiers, currencies, trials, taxes, and refund/cancellation flows are not specified.",
      reason:
        "Payment integration scope varies widely between one-time checkout and recurring subscription lifecycle management.",
      impact: "Drives webhook handling, invoice generation, and compliance requirements.",
      question:
        "What pricing plans, currencies, trials, or tax/invoice rules should the payment flow support?",
      questions: [
        "Are payments one-time, recurring subscriptions, or usage-based?",
        "Do you need free trials, promo codes, automated invoices, or self-serve cancellation?",
      ],
      examples: ["Monthly/annual plans via Stripe Checkout with customer portal", "One-time card and Apple Pay checkout"],
      riskIfUnresolved: "Blocked launch or billing/webhook edge-case bugs in production.",
      priority: "high",
    });
  }

  if (pageMatches.length === 0) {
    pushMissing({
      field: "Page count & site structure",
      evidence: null,
      whyUnclear: "Exact pages, screens, and navigation hierarchy are not listed.",
      reason:
        "The number of unique pages or screens is a primary driver of design and development effort.",
      impact: "Directly determines UI design scope and routing structure.",
      question:
        "How many pages or screens are needed in total, and what should each one contain?",
      questions: [
        "Which specific pages or screens are required for v1?",
        "How should top-level navigation and user flows connect these pages?",
      ],
      examples: ["5 pages: Home, Features, Pricing, About, Contact", "App shell with Dashboard, Settings, and Billing views"],
      riskIfUnresolved: "Hidden pages discovered mid-project causing timeline overruns.",
      priority: "high",
    });
  }

  if (
    !/\b(?:host|hosting|domain|deploy|deployment|server|vercel|netlify|aws)\b/i.test(
      lower
    )
  ) {
    pushMissing({
      field: "Hosting & deployment responsibility",
      evidence: null,
      whyUnclear: "No hosting platform, domain ownership, or deployment workflow is mentioned.",
      reason:
        "Unclear ownership of domain, hosting, and deployment can delay launch and create unexpected costs.",
      impact: "Determines infrastructure setup, CI/CD, and ongoing operational costs.",
      question:
        "Do you already have a domain and hosting provider, or should we handle deployment and hosting setup?",
      questions: [
        "Do you already own a domain name and hosting account?",
        "Who will manage ongoing hosting costs and production monitoring after launch?",
      ],
      examples: ["Deploy to client's Vercel + MongoDB Atlas accounts", "Developer sets up hosting under client billing"],
      riskIfUnresolved: "Launch delays waiting for DNS, SSL, or cloud credentials.",
      priority: "medium",
    });
  }

  if (
    !/\b(?:copy|text\s+content|written\s+content|we\s+will\s+provide\s+(?:all\s+)?content)\b/i.test(
      lower
    )
  ) {
    pushMissing({
      field: "Written copy & remaining content",
      evidence: null,
      whyUnclear: "Content ownership for headings, descriptions, images, and legal pages is unstated.",
      reason:
        "Copywriting delays are one of the most common causes of project overruns if ownership is not agreed upfront.",
      impact: "Can stall frontend completion and QA if placeholder text remains.",
      question:
        "Who will write and supply the website text copy (headings, descriptions, about text, and legal pages)?",
      questions: [
        "Will you provide all final text copy, logos, and images before development starts?",
        "Do you need legal pages (Privacy Policy, Terms of Service) drafted or provided?",
      ],
      examples: ["Client supplies all copy and brand assets", "Developer uses approved copywriting add-on"],
      riskIfUnresolved: "Delayed launch while waiting on missing text or visual assets.",
      priority: "high",
    });
  }

  pushMissing({
    field: "Acceptance criteria",
    evidence: null,
    whyUnclear: "No measurable sign-off criteria, browser support, or QA expectations are stated.",
    reason:
      "Without agreed acceptance criteria, both parties may have different definitions of 'done' at handoff.",
    impact: "Affects QA testing scope and final milestone approval.",
    question:
      "What specific criteria or sign-off checks will you use to confirm the project is ready for launch?",
    questions: [
      "Which browsers and devices must be tested before sign-off?",
      "What key user flows must pass UAT for final approval?",
    ],
    examples: ["Passes mobile/desktop QA on Chrome/Safari plus core end-to-end flows", "Formal UAT checklist signed off before go-live"],
    riskIfUnresolved: "Subjective disputes during final review and delayed sign-off.",
    priority: "medium",
  });

  if (!budgetMatch) {
    pushMissing({
      field: "Budget range",
      evidence: null,
      whyUnclear: "No budget range or financial constraint is mentioned.",
      reason:
        "Knowing the target budget helps align technical choices and scope priorities before estimating.",
      impact: "Guides build-vs-buy decisions and MVP scoping.",
      question:
        "Do you have an approximate budget range in mind for this initial version?",
      questions: [
        "What target budget range do you have for v1?",
        "If scope exceeds budget, should we prioritize a smaller MVP phase first?",
      ],
      examples: ["$3,000 - $6,000 MVP", "$10,000+ full custom build"],
      riskIfUnresolved: "Proposing an architecture that is misaligned with client budget.",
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
    // Filled in deterministically by the enrichment step in the validator.
    key_facts: [],
    implied_needs: [],
    risks: [],
    next_actions: [],
  };

  return validateAndBuildAnalysisResult(raw, requestText, {
    analysisMode: "fallback",
    providerLabel: "Heuristic Fallback Analyzer (Offline Mode)",
    fallbackReason,
  });
}
