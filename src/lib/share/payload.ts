import type { WorkspaceProject } from "@/types/project";

/**
 * What the client review page needs, and nothing else: no internal notes, edit history,
 * contradiction data or analysis internals leave the workspace.
 */
export function buildSharePayload(project: WorkspaceProject) {
  const requirements = (project.analysis?.requirements ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description ?? "",
    category: r.category ?? "",
    status: r.status,
    priority: r.priority,
    evidence: r.evidence ?? null,
    evidenceVerified: Boolean(r.evidenceVerified),
  }));
  const clarificationQuestions = (project.analysis?.clarificationQuestions ?? []).map((q) => ({
    id: q.id,
    question: q.question,
    priority: q.priority,
    impactArea: q.impactArea ?? "",
    whyItMatters: q.whyItMatters ?? "",
    sourceType: q.sourceType,
    ...(q.answerOptions?.length ? { answerOptions: q.answerOptions.slice(0, 6) } : {}),
  }));
  return { requirements, clarificationQuestions, brief: project.editableBrief ?? null };
}
