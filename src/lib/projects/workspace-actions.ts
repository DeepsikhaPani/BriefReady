import {
  AnalysisResult,
  ClarificationQuestion,
  ImpliedNeed,
  RequirementItem,
} from "@/types/analysis";
import {
  ChangeHistoryEntry,
  ProposedRequirementUpdate,
  QuestionStateRecord,
  WorkspaceProject,
} from "@/types/project";

const VAGUE_ANSWER = /\b(maybe|not sure|tbd|later|depends|idk|don'?t know)\b/i;

/** Keeps the headline counts in step after requirements are added, edited or removed. */
export function recountSummary(analysis: AnalysisResult): AnalysisResult {
  const reqs = analysis.requirements;
  return {
    ...analysis,
    summary: {
      ...analysis.summary,
      totalRequirements: reqs.length,
      confirmedCount: reqs.filter((r) => r.status === "confirmed").length,
      unclearCount: reqs.filter((r) => r.status === "unclear").length,
    },
  };
}

function historyEntry(
  entry: Omit<ChangeHistoryEntry, "id" | "timestamp" | "actor"> & { actor?: string }
): ChangeHistoryEntry {
  return {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    actor: entry.actor ?? "Project Owner",
    ...entry,
  } as ChangeHistoryEntry;
}

/**
 * Records a client answer. When the question is linked to a requirement, it also proposes
 * an update to that requirement; when it isn't, the proposal adds the answer to the brief.
 * Nothing changes in the scope until the user approves the proposal.
 */
export function buildAnsweredState(
  q: ClarificationQuestion,
  answer: string,
  requirements: RequirementItem[]
): QuestionStateRecord {
  const trimmed = answer.trim();
  const related = requirements.find((r) => q.relatedRequirementIds?.includes(r.id));
  const isVague = trimmed.length < 4 || VAGUE_ANSWER.test(trimmed);

  const proposal: ProposedRequirementUpdate | undefined = isVague
    ? undefined
    : related
      ? {
          id: `prop-${q.id}`,
          questionId: q.id,
          targetRequirementId: related.id,
          targetTitle: related.title,
          proposedDescription: `${related.description.replace(/[\s.]+$/, "")}. Client confirmed: ${trimmed}`,
          proposedStatus: "confirmed",
          rationale: `Client answer to "${q.question}"`,
          status: "pending",
        }
      : {
          id: `prop-${q.id}`,
          questionId: q.id,
          targetTitle: q.impactArea || "Project brief",
          proposedDescription: trimmed,
          proposedStatus: "confirmed",
          rationale: `Client answer to "${q.question}"`,
          status: "pending",
        };

  return {
    questionId: q.id,
    status: "answered",
    answer: trimmed,
    relatedRequirementId: related?.id,
    answeredAt: new Date().toISOString(),
    followUpQuestion: isVague
      ? `"${trimmed}" is still open. Ask the client for a specific decision before you quote.`
      : undefined,
    proposedUpdate: proposal,
  };
}

export function answerQuestion(
  project: WorkspaceProject,
  questionId: string,
  answer: string,
  source: "user" | "ai_assistant" = "user"
): WorkspaceProject {
  const q = project.analysis?.clarificationQuestions.find((x) => x.id === questionId);
  if (!q || !project.analysis) return project;
  const state = buildAnsweredState(q, answer, project.analysis.requirements);
  return {
    ...project,
    questionStates: { ...project.questionStates, [q.id]: state },
    changeHistory: [
      historyEntry({
        entityType: "question",
        entityId: q.id,
        entityLabel: q.question,
        action: "answered",
        updatedValue: state.answer,
        source,
      }),
      ...project.changeHistory,
    ],
  };
}

export function updateRequirement(
  project: WorkspaceProject,
  reqId: string,
  patch: Partial<Pick<RequirementItem, "title" | "description" | "status" | "reason">>,
  source: "user" | "ai_assistant" = "user"
): WorkspaceProject {
  if (!project.analysis) return project;
  const prev = project.analysis.requirements.find((r) => r.id === reqId);
  if (!prev) return project;
  return {
    ...project,
    analysis: recountSummary({
      ...project.analysis,
      requirements: project.analysis.requirements.map((r) =>
        r.id === reqId ? { ...r, ...patch } : r
      ),
    }),
    changeHistory: [
      historyEntry({
        entityType: "requirement",
        entityId: reqId,
        entityLabel: patch.title ?? prev.title,
        action: patch.status ? "status_changed" : "modified",
        previousValue: patch.status ? prev.status : prev.description,
        updatedValue: patch.status ?? patch.description ?? patch.title,
        source,
      }),
      ...project.changeHistory,
    ],
  };
}

export function deleteRequirement(project: WorkspaceProject, reqId: string): WorkspaceProject {
  if (!project.analysis) return project;
  const target = project.analysis.requirements.find((r) => r.id === reqId);
  return {
    ...project,
    analysis: recountSummary({
      ...project.analysis,
      requirements: project.analysis.requirements.filter((r) => r.id !== reqId),
      clarificationQuestions: project.analysis.clarificationQuestions.map((q) => ({
        ...q,
        relatedRequirementIds: q.relatedRequirementIds?.filter((id) => id !== reqId),
      })),
    }),
    changeHistory: [
      historyEntry({
        entityType: "requirement",
        entityId: reqId,
        entityLabel: target?.title ?? reqId,
        action: "removed",
        previousValue: target?.description,
        source: "user",
      }),
      ...project.changeHistory,
    ],
  };
}

/** Adds scope the user (or the assistant, with the user's approval) asked for. It starts unclear: the client hasn't said it. */
export function addRequirement(
  project: WorkspaceProject,
  input: { title: string; description: string; reason?: string },
  source: "user" | "ai_assistant" = "user"
): WorkspaceProject {
  if (!project.analysis) return project;
  const id = `req-u${crypto.randomUUID().slice(0, 6)}`;
  const req: RequirementItem = {
    id,
    title: input.title.trim(),
    description: input.description.trim() || input.title.trim(),
    category: "Other explicit constraints",
    status: "unclear",
    evidence: null,
    evidenceVerified: false,
    reason: input.reason ?? "Added by you. The client hasn't confirmed it yet.",
    priority: "medium",
    source: "manual",
  };
  return {
    ...project,
    analysis: recountSummary({
      ...project.analysis,
      requirements: [...project.analysis.requirements, req],
    }),
    changeHistory: [
      historyEntry({
        entityType: "requirement",
        entityId: id,
        entityLabel: req.title,
        action: "added",
        updatedValue: req.description,
        source,
      }),
      ...project.changeHistory,
    ],
  };
}

export function addQuestionFromNeed(project: WorkspaceProject, need: ImpliedNeed): WorkspaceProject {
  if (!project.analysis) return project;
  const id = `q-n${crypto.randomUUID().slice(0, 6)}`;
  const question: ClarificationQuestion = {
    id,
    question: need.question,
    priority: "medium",
    impactArea: "Scope & Effort",
    whyItMatters: need.why,
    sourceType: "missing",
    relatedRequirementIds: [],
    answerOptions: ["Yes, include it", "No, not needed", "Not sure yet"],
  };
  return {
    ...project,
    analysis: {
      ...project.analysis,
      clarificationQuestions: [...project.analysis.clarificationQuestions, question],
    },
  };
}

export function recordDecision(
  project: WorkspaceProject,
  text: string,
  source: "user" | "ai_assistant" = "user"
): WorkspaceProject {
  const nextBrief = project.editableBrief
    ? {
        ...project.editableBrief,
        confirmedConstraints: [
          ...project.editableBrief.confirmedConstraints,
          { id: `decision-${crypto.randomUUID().slice(0, 6)}`, text, source: "user_added" as const },
        ],
      }
    : null;
  return {
    ...project,
    editableBrief: nextBrief,
    changeHistory: [
      historyEntry({
        entityType: "decision",
        entityId: crypto.randomUUID(),
        entityLabel: "Decision",
        action: "approved",
        updatedValue: text,
        source,
      }),
      ...project.changeHistory,
    ],
  };
}

/** Plain-text list of questions, ready to paste into a message to the client. */
export function formatQuestionsForClient(questions: ClarificationQuestion[]): string {
  return questions.map((q, i) => `${i + 1}. ${q.question}`).join("\n");
}
