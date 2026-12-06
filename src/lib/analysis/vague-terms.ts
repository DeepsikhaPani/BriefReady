/**
 * Subjective or open-ended wording that cannot be built or tested as written.
 * Shared by the offline analyzer and the guard that checks AI output.
 */
export interface VaguePattern {
  regex: RegExp;
  label: string;
  issue: string;
  clarification: string;
  question: string;
  priority: "high" | "medium" | "low";
}

export const VAGUE_PATTERNS: VaguePattern[] = [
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
