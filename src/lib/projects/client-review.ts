import { isSameQuestion } from "@/lib/analysis/enrich";
import type { SharedReviewPayload } from "@/lib/share/store";
import type { ClarificationQuestion } from "@/types/analysis";
import type {
  ChangeHistoryEntry,
  ClientRequirementDecision,
  ClientReviewComment,
  QuestionStateRecord,
  WorkspaceProject,
} from "@/types/project";
import { buildAnsweredState } from "./workspace-actions";

export interface ClientChangeRequest {
  requirementId: string;
  title: string;
  note?: string;
}

export interface ClientReviewSyncResult {
  project: WorkspaceProject;
  /** Answers recorded on questions the user hadn't answered. */
  answersAdded: number;
  /** Client answers that differ from the user's own and wait for a pick. */
  answersConflicting: number;
  /** Change requests that are new since the last sync. */
  newChangeRequests: ClientChangeRequest[];
  /** The client pressed "Request changes" since the last sync. */
  becameChangesRequested: boolean;
  becameApproved: boolean;
  newComments: ClientReviewComment[];
}

function history(
  entry: Omit<ChangeHistoryEntry, "id" | "timestamp" | "source">,
  timestamp: string
): ChangeHistoryEntry {
  return { id: crypto.randomUUID(), timestamp, source: "client_review", ...entry };
}

/**
 * The client answered against the questions in the shared snapshot. Those ids can drift
 * (duplicates merged, a fresh analysis), so fall back to matching the question's wording.
 */
function findQuestion(
  sharedId: string,
  shared: ClarificationQuestion[],
  current: ClarificationQuestion[]
): ClarificationQuestion | undefined {
  const sharedQ = shared.find((q) => q.id === sharedId);
  const byId = current.find((q) => q.id === sharedId);
  if (!sharedQ) return byId;
  if (byId && (byId.question === sharedQ.question || isSameQuestion(byId.question, sharedQ.question))) return byId;
  return (
    current.find((q) => q.question === sharedQ.question) ??
    current.find((q) => isSameQuestion(q.question, sharedQ.question))
  );
}

/**
 * Folds the client's responses from the review link into the project. Safe to run
 * repeatedly: anything already recorded is left alone, and the user's own answers are
 * never overwritten.
 */
export function mergeClientReview(
  project: WorkspaceProject,
  payload: SharedReviewPayload,
  now: string = new Date().toISOString()
): ClientReviewSyncResult {
  const actor = payload.reviewerName?.trim() || "Client";
  const currentQuestions = project.analysis?.clarificationQuestions ?? [];
  const requirements = project.analysis?.requirements ?? [];
  const questionStates: Record<string, QuestionStateRecord> = { ...project.questionStates };
  const historyEntries: ChangeHistoryEntry[] = [];
  const extraComments: ClientReviewComment[] = [];
  let answersAdded = 0;
  let answersConflicting = 0;

  for (const [sharedId, raw] of Object.entries(payload.clientAnswers ?? {})) {
    const answer = raw.trim();
    if (!answer) continue;
    const q = findQuestion(sharedId, payload.clarificationQuestions ?? [], currentQuestions);

    if (!q) {
      // The question is gone from the project. Keep the answer as a note so nothing is lost.
      const asked = payload.clarificationQuestions?.find((x) => x.id === sharedId)?.question;
      extraComments.push({
        id: `client-answer-${sharedId}`,
        targetType: "question",
        targetId: sharedId,
        author: actor,
        role: "client",
        comment: asked ? `Answer to "${asked}": ${answer}` : answer,
        createdAt: payload.clientUpdatedAt ?? now,
      });
      continue;
    }

    const state = questionStates[q.id];
    const recorded = state?.answer?.trim() ?? "";
    if (recorded === answer || state?.clientAnswer?.trim() === answer) continue;

    const userOwnsAnswer = state?.status === "answered" && recorded.length > 0 && state.answeredBy !== "client";
    if (userOwnsAnswer) {
      questionStates[q.id] = { ...state, clientAnswer: answer };
      answersConflicting++;
      continue;
    }

    questionStates[q.id] = { ...buildAnsweredState(q, answer, requirements), answeredBy: "client", answeredAt: now };
    answersAdded++;
    historyEntries.push(
      history(
        {
          entityType: "question",
          entityId: q.id,
          entityLabel: q.question,
          action: "answered",
          previousValue: recorded || undefined,
          updatedValue: answer,
          actor,
        },
        now
      )
    );
  }

  const prevDecisions = project.clientReview?.decisions ?? {};
  const decisions: Record<string, ClientRequirementDecision> = { ...prevDecisions };
  const newChangeRequests: ClientChangeRequest[] = [];

  for (const [reqId, decision] of Object.entries(payload.clientApprovals ?? {})) {
    const note = decision === "changes_requested" ? payload.clientRequirementNotes?.[reqId]?.trim() || undefined : undefined;
    const prev = prevDecisions[reqId];
    if (prev && prev.decision === decision && (prev.note ?? "") === (note ?? "")) continue;

    decisions[reqId] = { decision, note, handled: decision === "approved", receivedAt: now };
    const title =
      requirements.find((r) => r.id === reqId)?.title ??
      payload.requirements?.find((r) => r.id === reqId)?.title ??
      reqId;

    if (decision === "changes_requested") newChangeRequests.push({ requirementId: reqId, title, note });
    historyEntries.push(
      history(
        {
          entityType: "approval",
          entityId: reqId,
          entityLabel: title,
          action: decision === "approved" ? "approved" : "status_changed",
          previousValue: prev?.decision,
          updatedValue: decision === "approved" ? "Client approved" : `Client asked for a change${note ? `: ${note}` : ""}`,
          actor,
        },
        now
      )
    );
  }

  const known = new Set(project.clientComments.map((c) => c.id));
  const newComments = [...(payload.comments ?? []), ...extraComments].filter((c) => !known.has(c.id));

  const clientStatus = payload.status === "approved" || payload.status === "changes_requested" ? payload.status : null;
  const becameChangesRequested = clientStatus === "changes_requested" && project.status !== "changes_requested";
  const becameApproved = clientStatus === "approved" && project.status !== "approved";
  if (becameChangesRequested || becameApproved) {
    historyEntries.push(
      history(
        {
          entityType: "project",
          entityId: project.id,
          entityLabel: project.name,
          action: "status_changed",
          previousValue: project.status,
          updatedValue: becameApproved ? "Client approved the brief" : "Client requested changes",
          actor,
        },
        now
      )
    );
  }

  return {
    project: {
      ...project,
      status: clientStatus ?? project.status,
      questionStates,
      clientComments: [...newComments, ...project.clientComments],
      changeHistory: [...historyEntries, ...project.changeHistory],
      clientReview: {
        syncedAt: now,
        clientUpdatedAt: payload.clientUpdatedAt,
        reviewerName: payload.reviewerName,
        decisions,
        overallChangesHandled: becameChangesRequested ? false : project.clientReview?.overallChangesHandled,
      },
    },
    answersAdded,
    answersConflicting,
    newChangeRequests,
    becameChangesRequested,
    becameApproved,
    newComments,
  };
}

/** Change requests the user hasn't dealt with yet. */
export function openChangeRequests(project: WorkspaceProject): ClientChangeRequest[] {
  const decisions = project.clientReview?.decisions ?? {};
  return Object.entries(decisions)
    .filter(([, d]) => d.decision === "changes_requested" && !d.handled)
    .map(([requirementId, d]) => ({
      requirementId,
      title: project.analysis?.requirements.find((r) => r.id === requirementId)?.title ?? requirementId,
      note: d.note,
    }));
}

/** How many things from the client still need the user's attention. */
export function clientAttentionCount(project: WorkspaceProject): number {
  const overall = project.status === "changes_requested" && !project.clientReview?.overallChangesHandled ? 1 : 0;
  return openChangeRequests(project).length + overall;
}

export function markChangeHandled(project: WorkspaceProject, requirementId: string): WorkspaceProject {
  const review = project.clientReview;
  const d = review?.decisions[requirementId];
  if (!review || !d) return project;
  return {
    ...project,
    clientReview: { ...review, decisions: { ...review.decisions, [requirementId]: { ...d, handled: true } } },
  };
}

export function markAllChangesHandled(project: WorkspaceProject): WorkspaceProject {
  const review = project.clientReview;
  if (!review) return project;
  const decisions = Object.fromEntries(
    Object.entries(review.decisions).map(([id, d]) => [id, d.decision === "changes_requested" ? { ...d, handled: true } : d])
  );
  return { ...project, clientReview: { ...review, decisions, overallChangesHandled: true } };
}

/** The client answered differently from the user: take the client's answer. */
export function acceptClientAnswer(project: WorkspaceProject, questionId: string): WorkspaceProject {
  const state = project.questionStates[questionId];
  const q = project.analysis?.clarificationQuestions.find((x) => x.id === questionId);
  if (!state?.clientAnswer || !q || !project.analysis) return project;
  const next = buildAnsweredState(q, state.clientAnswer, project.analysis.requirements);
  return {
    ...project,
    questionStates: { ...project.questionStates, [questionId]: { ...next, answeredBy: "client" } },
    changeHistory: [
      history(
        {
          entityType: "question",
          entityId: q.id,
          entityLabel: q.question,
          action: "answered",
          previousValue: state.answer,
          updatedValue: state.clientAnswer,
          actor: "Project Owner",
        },
        new Date().toISOString()
      ),
      ...project.changeHistory,
    ],
  };
}

/** The client answered differently from the user: keep the user's answer. */
export function keepOwnAnswer(project: WorkspaceProject, questionId: string): WorkspaceProject {
  const state = project.questionStates[questionId];
  if (!state?.clientAnswer) return project;
  const rest = { ...state };
  delete rest.clientAnswer;
  return { ...project, questionStates: { ...project.questionStates, [questionId]: rest } };
}
