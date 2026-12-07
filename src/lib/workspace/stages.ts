import type { AnalysisResult, RequirementStatus } from "@/types/analysis";
import type { ProjectStatus, WorkspaceProject } from "@/types/project";
import { clientAttentionCount } from "@/lib/projects/client-review";

/** The five stages of a project, in the order work flows through them. */
export type Stage = "request" | "review" | "questions" | "brief" | "share";

export const STAGES: Stage[] = ["request", "review", "questions", "brief", "share"];

export const STAGE_LABELS: Record<Stage, string> = {
  request: "Request",
  review: "Review",
  questions: "Questions",
  brief: "Brief",
  share: "Share",
};

/** Older section names (still used by saved links and the assistant) mapped to stages. */
const LEGACY: Record<string, Stage> = {
  summary: "review",
  requirements: "review",
  deliver: "brief",
  export: "share",
  checklist: "brief",
};

export function toStage(value: string | null | undefined): Stage | null {
  if (!value) return null;
  const v = value.toLowerCase();
  if ((STAGES as string[]).includes(v)) return v as Stage;
  return LEGACY[v] ?? null;
}

export interface RequirementCounts {
  confirmed: number;
  unclear: number;
  /** Requirements marked missing plus decisions the client never mentioned. */
  missing: number;
  total: number;
}

/** One source of truth for the confirmed / unclear / missing numbers shown anywhere. */
export function countRequirements(analysis: Pick<AnalysisResult, "requirements" | "missingInformation"> | null): RequirementCounts {
  if (!analysis) return { confirmed: 0, unclear: 0, missing: 0, total: 0 };
  const by = (s: RequirementStatus) => analysis.requirements.filter((r) => r.status === s).length;
  const confirmed = by("confirmed");
  const unclear = by("unclear");
  const missing = by("missing") + analysis.missingInformation.length;
  return { confirmed, unclear, missing, total: confirmed + unclear + missing };
}

export function openQuestions(project: WorkspaceProject) {
  return (project.analysis?.clarificationQuestions ?? []).filter(
    (q) => (project.questionStates[q.id]?.status ?? "open") === "open"
  );
}

export function pendingProposalCount(project: WorkspaceProject): number {
  return Object.values(project.questionStates).filter(
    (s) => s.status === "answered" && s.proposedUpdate?.status === "pending"
  ).length;
}

export type StageState = "locked" | "todo" | "needs_you" | "waiting" | "done";

export interface StageInfo {
  stage: Stage;
  state: StageState;
  /** Items in this stage that need the user. 0 means nothing to do here right now. */
  count: number;
  /** Spoken after the count for screen readers and tooltips, e.g. "not confirmed". */
  countLabel: string;
}

export function getStageInfo(project: WorkspaceProject): Record<Stage, StageInfo> {
  const analysis = project.analysis;
  const info = (stage: Stage, state: StageState, count = 0, countLabel = ""): StageInfo => ({
    stage,
    state,
    count,
    countLabel,
  });
  if (!analysis) {
    return {
      request: info("request", "needs_you"),
      review: info("review", "locked"),
      questions: info("questions", "locked"),
      brief: info("brief", "locked"),
      share: info("share", "locked"),
    };
  }
  const counts = countRequirements(analysis);
  const notConfirmed = counts.unclear + counts.missing;
  const open = openQuestions(project).length + pendingProposalCount(project);
  const attention = clientAttentionCount(project);
  const shared = Boolean(project.shareToken);

  let share: StageInfo;
  if (attention > 0) share = info("share", "needs_you", attention, attention === 1 ? "client request" : "client requests");
  else if (project.status === "approved") share = info("share", "done");
  else if (shared) share = info("share", "waiting");
  else share = info("share", "todo");

  return {
    request: info("request", "done"),
    review: info("review", notConfirmed > 0 ? "needs_you" : "done", notConfirmed, "not confirmed"),
    questions:
      open > 0
        ? info("questions", shared ? "waiting" : "needs_you", open, "to ask or review")
        : info("questions", analysis.clarificationQuestions.length > 0 ? "done" : "todo"),
    brief: info("brief", project.status === "approved" ? "done" : "todo"),
    share,
  };
}

export interface NextStep {
  /** Stage the step happens in. */
  stage: Stage;
  title: string;
  detail?: string;
  /** Label for the button that takes the user there. */
  cta: string;
  tone: "action" | "waiting" | "done";
}

/**
 * The single most useful thing to do next, so every stage ends with a way forward.
 * Order: start the project, answer the client, settle open questions, check the brief, share, wait, finish.
 */
export function getNextStep(project: WorkspaceProject): NextStep {
  const analysis = project.analysis;
  if (!analysis) {
    return project.requestText.trim()
      ? { stage: "request", title: "Analyze the client's message", detail: "Takes about 10 seconds.", cta: "Analyze", tone: "action" }
      : {
          stage: "request",
          title: "Paste the client's message to start",
          detail: "An email, chat thread or call notes, exactly as you got them.",
          cta: "Start",
          tone: "action",
        };
  }

  const attention = clientAttentionCount(project);
  if (attention > 0) {
    return {
      stage: "share",
      title: `The client asked for ${attention === 1 ? "a change" : `${attention} changes`}`,
      detail: "Update the brief, then refresh what the client sees.",
      cta: "See changes",
      tone: "action",
    };
  }

  const proposals = pendingProposalCount(project);
  if (proposals > 0) {
    return {
      stage: "questions",
      title: `${proposals} answer${proposals === 1 ? " suggests" : "s suggest"} an update to the brief`,
      detail: "Apply or dismiss each one.",
      cta: "Review updates",
      tone: "action",
    };
  }

  const open = openQuestions(project);
  const shared = Boolean(project.shareToken);
  if (open.length > 0 && !shared) {
    const high = open.filter((q) => q.priority === "high").length;
    return {
      stage: "questions",
      title: `Answer ${open.length} open question${open.length === 1 ? "" : "s"}`,
      detail: high > 0 ? `${high} block${high === 1 ? "s" : ""} the quote.` : "Or send them to the client.",
      cta: "Start answering",
      tone: "action",
    };
  }

  if (!shared) {
    return {
      stage: "brief",
      title: "Check the brief, then share it for sign-off",
      detail: "The client can answer, approve or ask for changes on one page.",
      cta: "Open the brief",
      tone: "action",
    };
  }

  if (project.status === "approved") {
    return {
      stage: "brief",
      title: "The client approved the brief",
      detail: "Export it or plan the build in the checklist.",
      cta: "Open the brief",
      tone: "done",
    };
  }

  return {
    stage: "share",
    title: "Waiting for the client",
    detail:
      open.length > 0
        ? `${open.length} question${open.length === 1 ? " is" : "s are"} still open on the review link.`
        : "Their answers and approval will show up here.",
    cta: "Check for responses",
    tone: "waiting",
  };
}

const STATUS_WORDS: Record<ProjectStatus, string> = {
  draft: "Draft",
  awaiting_review: "Waiting for client",
  approved: "Client approved",
  changes_requested: "Changes requested",
};

export function projectStatusLabel(status: ProjectStatus): string {
  return STATUS_WORDS[status] ?? "Draft";
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", then a short date. */
export function relativeTime(iso: string | undefined, now: Date = new Date()): string {
  if (!iso) return "";
  const then = new Date(iso);
  const ms = now.getTime() - then.getTime();
  if (!Number.isFinite(ms)) return "";
  const min = Math.round(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return "yesterday";
  if (d < 7) return `${d} days ago`;
  return then.toLocaleDateString(undefined, { day: "numeric", month: "short", year: then.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}

export type WorkspaceView = "stage" | "projects";

export interface WorkspaceLocation {
  projectId?: string;
  stage?: Stage;
  view?: WorkspaceView;
}

/** Reads ?project=…&stage=… (or ?view=projects) from the workspace URL. */
export function parseWorkspaceSearch(search: string): WorkspaceLocation {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const out: WorkspaceLocation = {};
  const project = params.get("project");
  if (project && /^[\w-]{1,80}$/.test(project)) out.projectId = project;
  const stage = toStage(params.get("stage"));
  if (stage) out.stage = stage;
  if (params.get("view") === "projects") out.view = "projects";
  return out;
}

export function buildWorkspaceSearch(loc: WorkspaceLocation): string {
  const params = new URLSearchParams();
  if (loc.view === "projects") params.set("view", "projects");
  else {
    if (loc.projectId) params.set("project", loc.projectId);
    if (loc.stage) params.set("stage", loc.stage);
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}
