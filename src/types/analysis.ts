export type RequirementStatus = "confirmed" | "unclear" | "missing";

export type PriorityLevel = "high" | "medium" | "low";

export type AnalysisMode = "ai" | "fallback";

export type RequirementSource = "text" | "voice" | "email" | "manual";

export interface DecisionHistoryEntry {
  timestamp: string;
  source: RequirementSource;
  change: string;
}

export const REQUIREMENT_CATEGORIES = [
  "Project overview",
  "Project type",
  "Pages or screens",
  "Features and functionality",
  "Design requirements",
  "Technical constraints",
  "Deliverables",
  "Deadline and milestones",
  "Content and assets",
  "Client responsibilities",
  "Developer responsibilities",
  "Budget",
  "Acceptance criteria",
  "Other explicit constraints",
] as const;

export type RequirementCategory = (typeof REQUIREMENT_CATEGORIES)[number];

export interface RequirementItem {
  id: string;
  title: string;
  description: string;
  category: RequirementCategory;
  status: RequirementStatus;
  evidence: string | null;
  evidenceVerified: boolean;
  reason: string;
  priority: PriorityLevel;
  source?: RequirementSource;
  decisionHistory?: DecisionHistoryEntry[];
}

export interface AmbiguityItem {
  id: string;
  phrase: string;
  phraseVerified: boolean;
  issue: string;
  clarification: string;
  question: string;
  priority: PriorityLevel;
}

export interface MissingInfoItem {
  id: string;
  field: string;
  reason: string;
  question: string;
  priority: PriorityLevel;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  priority: PriorityLevel;
  impactArea: string;
  whyItMatters: string;
  sourceType: "ambiguity" | "missing" | "unclear_requirement";
}

export interface ConfirmedDeliverableItem {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  notes: string;
  evidence: string | null;
  evidenceVerified: boolean;
  source: "extracted" | "user";
}

export interface UnclearDeliverableItem {
  id: string;
  title: string;
  description: string;
  reason: string;
  evidence: string | null;
  evidenceVerified: boolean;
}

export interface BriefTextField {
  value: string;
  isConfirmed: boolean;
  source: "extracted" | "to_be_confirmed" | "user_edited";
  originalValue: string;
}

export interface BriefListItem {
  id: string;
  text: string;
  source: "extracted" | "user_edited" | "user_added";
  originalText?: string;
  evidence?: string | null;
}

export interface EditableProjectBrief {
  projectTitle: BriefTextField;
  projectOverview: BriefTextField;
  confirmedObjectives: BriefListItem[];
  confirmedDeliverables: BriefListItem[];
  confirmedFeatures: BriefListItem[];
  confirmedConstraints: BriefListItem[];
  confirmedTimeline: BriefTextField;
  confirmedResponsibilities: BriefListItem[];
  acceptanceCriteria: BriefTextField;
  openDecisions: BriefListItem[];
  scopeClarificationNotes: BriefListItem[];
}

export interface AnalysisSummaryStats {
  totalRequirements: number;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  ambiguitiesCount: number;
  highPriorityQuestionsCount: number;
}

export interface AnalysisResult {
  analysisMode: AnalysisMode;
  providerLabel: string;
  fallbackReason?: string;
  analyzedAt: string;
  originalRequest: string;
  projectTitle: string;
  projectSummary: string;
  summary: AnalysisSummaryStats;
  requirements: RequirementItem[];
  ambiguities: AmbiguityItem[];
  missingInformation: MissingInfoItem[];
  clarificationQuestions: ClarificationQuestion[];
  deliverables: {
    confirmed: ConfirmedDeliverableItem[];
    needsClarification: UnclearDeliverableItem[];
  };
  brief: EditableProjectBrief;
}

export interface AssistantPreferences {
  assistantName: string;
  preferredVoice: "Aoede" | "Charon" | "Fenrir" | "Kore" | "Puck";
  preferredLanguage: string;
  multilingualMode: boolean;
  communicationStyle: "professional" | "friendly" | "concise" | "detailed";
  technicalDepth: "beginner-friendly" | "technical";
}

export interface VoiceTurnEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  inputMode: "voice" | "text";
  extractedUpdates?: string[];
}

export type EmailTemplateType =
  | "clarification_request"
  | "follow_up_reminder"
  | "confirmed_scope"
  | "project_summary"
  | "scope_approval"
  | "meeting_request"
  | "custom";

export interface EmailDraft {
  template: EmailTemplateType;
  recipient: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  tone: "professional" | "friendly" | "concise";
}

export interface SentEmailRecord {
  id: string;
  gmailMessageId?: string;
  recipient: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  template: EmailTemplateType;
  sentAt: string;
  status: "sent" | "failed";
  error?: string;
}
