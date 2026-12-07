import { AnalysisResult } from "@/types/analysis";
import {
  ChangeHistoryEntry,
  ProjectStatus,
  ProjectVersionSnapshot,
  RiskItem,
  WorkspaceProject,
} from "@/types/project";
import {
  buildInitialRequirementMeta,
  deliverablesToChecklistTasks,
  detectAssumptions,
  detectContradictions,
  detectDependencies,
  detectDuplicates,
  detectRisks,
} from "@/lib/analysis/intelligence";

const PROJECTS_STORAGE_KEY = "briefready_projects_v2";
const ACTIVE_PROJECT_ID_KEY = "briefready_active_project_id_v2";
const LEGACY_HISTORY_KEY = "briefready_local_history_v1";

export function createEmptyProject(
  name = "Untitled Project",
  description = "New client discovery & requirements workspace"
): WorkspaceProject {
  const isBrowser = typeof window !== "undefined";
  const now = isBrowser ? new Date().toISOString() : "2026-01-01T00:00:00.000Z";
  const id = isBrowser ? crypto.randomUUID() : "initial-workspace-project";
  return {
    id,
    name,
    description,
    status: "draft",
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    requestText: "",
    analysis: null,
    editableBrief: null,
    confirmedDeliverables: [],
    requirementMeta: {},
    contradictions: [],
    duplicateGroups: [],
    assumptions: [],
    dependencies: [],
    risks: [],
    questionStates: {},
    checklistTasks: [],
    userStories: [],
    testCases: [],
    voiceHistory: [],
    sentEmails: [],
    changeHistory: [
      {
        id: isBrowser ? crypto.randomUUID() : "initial-history-entry",
        timestamp: now,
        entityType: "project",
        entityId: "root",
        entityLabel: name,
        action: "added",
        updatedValue: "Project workspace created",
        source: "user",
        actor: "Project Owner",
      },
    ],
    versions: [],
    clientComments: [],
  };
}

const RISK_CATEGORY_RULES: Array<[RegExp, RiskItem["category"]]> = [
  [/date|deadline|timeline|schedule|delay|launch/i, "unclear_timelines"],
  [/budget|cost|price|quote|pay/i, "unconfirmed_budget"],
  [/integrat|api|third[- ]party|payment provider/i, "unspecified_integrations"],
  [/conflict|contradict/i, "conflicting_decisions"],
  [/host|technical|stack|performance|security/i, "unclear_technical_constraints"],
];

/**
 * Risks come from the analysis (AI or rule-based). Conflicts are only known
 * once the workspace has compared requirements, so those are kept from the
 * local check; everything else uses the analysis's more specific wording.
 */
function mergeAnalysisRisks(result: AnalysisResult, local: RiskItem[]): RiskItem[] {
  const fromAnalysis: RiskItem[] = (result.risks ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    category:
      RISK_CATEGORY_RULES.find(([re]) => re.test(`${r.title} ${r.detail}`))?.[1] ??
      "missing_requirements",
    severity: r.severity,
    explanation: r.detail,
    affectedRequirementIds: [],
    recommendedClarification: r.mitigation,
    status: "open",
  }));
  if (fromAnalysis.length === 0) return local;
  return [...local.filter((r) => r.category === "conflicting_decisions"), ...fromAnalysis];
}

export function hydrateProjectFromAnalysis(
  project: WorkspaceProject,
  result: AnalysisResult,
  actor = "Analysis Engine"
): WorkspaceProject {
  const now = new Date().toISOString();
  const requirementMeta = buildInitialRequirementMeta(
    result.requirements,
    project.requirementMeta
  );
  const contradictions = detectContradictions(result, project.contradictions);
  const duplicateGroups = detectDuplicates(
    result.requirements,
    project.duplicateGroups
  );
  const assumptions = detectAssumptions(result, project.assumptions);
  const dependencies = detectDependencies(result.requirements);
  const risks = mergeAnalysisRisks(result, detectRisks(result, contradictions));

  const checklistTasks =
    project.checklistTasks.length > 0
      ? project.checklistTasks
      : deliverablesToChecklistTasks(result.deliverables.confirmed);

  const nextName =
    project.name === "Untitled Project" && result.projectTitle
      ? result.projectTitle
      : project.name;
  const nextDescription =
    // Replace the default text, or a summary written by an earlier analysis; keep anything the user typed.
    (project.description === "New client discovery & requirements workspace" ||
      (project.analysis !== null && project.description === project.analysis.projectSummary)) &&
    result.projectSummary
      ? result.projectSummary
      : project.description;

  const historyEntry: ChangeHistoryEntry = {
    id: crypto.randomUUID(),
    timestamp: now,
    entityType: "project",
    entityId: project.id,
    entityLabel: nextName,
    action: "modified",
    updatedValue: `Analyzed request (${result.summary.totalRequirements} requirements, ${result.clarificationQuestions.length} questions)`,
    source: "system",
    actor,
  };

  const versionNumber = project.versions.length + 1;
  const snapshot: ProjectVersionSnapshot = {
    id: crypto.randomUUID(),
    versionNumber,
    label: `v${versionNumber} — Analysis`,
    createdAt: now,
    createdBy: actor,
    requirements: result.requirements,
    clarificationQuestions: result.clarificationQuestions,
    brief: result.brief,
    checklistCount: checklistTasks.length,
    resolvedQuestionsCount: Object.values(project.questionStates).filter(
      (q) => q.status === "answered" || q.status === "not_applicable"
    ).length,
    openContradictionsCount: contradictions.filter(
      (c) => c.resolutionStatus === "open"
    ).length,
  };

  return {
    ...project,
    name: nextName,
    description: nextDescription,
    updatedAt: now,
    lastAccessedAt: now,
    requestText: result.originalRequest,
    analysis: result,
    editableBrief: result.brief,
    confirmedDeliverables: result.deliverables.confirmed,
    requirementMeta,
    contradictions,
    duplicateGroups,
    assumptions,
    dependencies,
    risks,
    checklistTasks,
    changeHistory: [historyEntry, ...project.changeHistory].slice(0, 200),
    versions: [snapshot, ...project.versions].slice(0, 30),
  };
}

export function duplicateProjectRecord(
  source: WorkspaceProject
): WorkspaceProject {
  const now = new Date().toISOString();
  return {
    ...structuredClone(source),
    id: crypto.randomUUID(),
    name: `${source.name} (Copy)`,
    status: "draft",
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    shareToken: undefined,
    shareOwnerKey: undefined,
    changeHistory: [
      {
        id: crypto.randomUUID(),
        timestamp: now,
        entityType: "project" as const,
        entityId: source.id,
        entityLabel: `${source.name} (Copy)`,
        action: "added" as const,
        updatedValue: `Duplicated from "${source.name}"`,
        source: "user" as const,
        actor: "Project Owner",
      },
      ...source.changeHistory,
    ].slice(0, 200),
  };
}

export function createSnapshot(
  project: WorkspaceProject,
  label: string,
  createdBy = "Project Owner"
): ProjectVersionSnapshot {
  const versionNumber = project.versions.length + 1;
  return {
    id: crypto.randomUUID(),
    versionNumber,
    label: label || `v${versionNumber}`,
    createdAt: new Date().toISOString(),
    createdBy,
    requirements: project.analysis?.requirements ?? [],
    clarificationQuestions: project.analysis?.clarificationQuestions ?? [],
    brief: project.editableBrief,
    checklistCount: project.checklistTasks.length,
    resolvedQuestionsCount: Object.values(project.questionStates).filter(
      (q) => q.status === "answered" || q.status === "not_applicable"
    ).length,
    openContradictionsCount: project.contradictions.filter(
      (c) => c.resolutionStatus === "open"
    ).length,
  };
}

export interface ChangeImpactReport {
  requirementId: string;
  requirementTitle: string;
  affectedQuestions: Array<{ id: string; question: string }>;
  affectedTasks: Array<{ id: string; title: string }>;
  affectedStories: Array<{ id: string; formattedStory: string }>;
  affectedTestCases: Array<{ id: string; scenario: string }>;
  dependentRequirements: Array<{ id: string; title: string }>;
}

export function analyzeRequirementChangeImpact(
  project: WorkspaceProject,
  requirementId: string
): ChangeImpactReport | null {
  const req = project.analysis?.requirements.find(
    (r) => r.id === requirementId
  );
  if (!req) return null;

  const affectedQuestions = (project.analysis?.clarificationQuestions ?? [])
    .filter(
      (q) =>
        project.questionStates[q.id]?.relatedRequirementId === requirementId ||
        q.impactArea.toLowerCase().includes(req.category.toLowerCase())
    )
    .map((q) => ({ id: q.id, question: q.question }));

  const affectedTasks = project.checklistTasks
    .filter((t) => t.relatedRequirementId === requirementId)
    .map((t) => ({ id: t.id, title: t.title }));

  const affectedStories = project.userStories
    .filter((s) => s.relatedRequirementId === requirementId)
    .map((s) => ({ id: s.id, formattedStory: s.formattedStory }));

  const affectedTestCases = project.testCases
    .filter((tc) => tc.relatedRequirementId === requirementId)
    .map((tc) => ({ id: tc.id, scenario: tc.scenario }));

  const dependentReqIds = new Set(
    project.dependencies
      .filter((d) => d.toRequirementId === requirementId)
      .map((d) => d.fromRequirementId)
  );
  const dependentRequirements = (project.analysis?.requirements ?? [])
    .filter((r) => dependentReqIds.has(r.id))
    .map((r) => ({ id: r.id, title: r.title }));

  return {
    requirementId,
    requirementTitle: req.title,
    affectedQuestions,
    affectedTasks,
    affectedStories,
    affectedTestCases,
    dependentRequirements,
  };
}

export function loadProjectsFromStorage(): {
  projects: WorkspaceProject[];
  activeProjectId: string | null;
} {
  if (typeof window === "undefined") {
    return { projects: [], activeProjectId: null };
  }
  try {
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    const activeId = window.localStorage.getItem(ACTIVE_PROJECT_ID_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceProject[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { projects: parsed, activeProjectId: activeId ?? parsed[0].id };
      }
    }

    // Migrate legacy single-session history if present
    const legacyRaw = window.localStorage.getItem(LEGACY_HISTORY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Array<{
        id: string;
        savedAt: string;
        analysis: AnalysisResult;
      }>;
      if (Array.isArray(legacy) && legacy.length > 0) {
        const migrated = legacy.map((item) => {
          const base = createEmptyProject(
            item.analysis.projectTitle || "Migrated Project",
            item.analysis.projectSummary || ""
          );
          return hydrateProjectFromAnalysis(base, item.analysis, "Migrated");
        });
        saveProjectsToStorage(migrated, migrated[0].id);
        return { projects: migrated, activeProjectId: migrated[0].id };
      }
    }
  } catch {
    // Ignore corrupt storage
  }
  return { projects: [], activeProjectId: null };
}

export function saveProjectsToStorage(
  projects: WorkspaceProject[],
  activeProjectId: string | null
): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    if (activeProjectId) {
      window.localStorage.setItem(ACTIVE_PROJECT_ID_KEY, activeProjectId);
    }
    return true;
  } catch {
    return false;
  }
}

/** Removes every project from this browser (signing out on a shared computer). */
export function clearProjectsFromStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PROJECTS_STORAGE_KEY);
    window.localStorage.removeItem(ACTIVE_PROJECT_ID_KEY);
    window.localStorage.removeItem(LEGACY_HISTORY_KEY);
  } catch {
    // Storage blocked: nothing was readable either.
  }
}

export function filterAndSortProjects(
  projects: WorkspaceProject[],
  options: {
    search: string;
    statusFilter: ProjectStatus | "all";
    sortBy: "updatedAt" | "createdAt" | "lastAccessedAt" | "name";
  }
): WorkspaceProject[] {
  const query = options.search.trim().toLowerCase();
  const filtered = projects.filter((p) => {
    if (options.statusFilter !== "all" && p.status !== options.statusFilter) {
      return false;
    }
    if (!query) return true;
    return (
      p.name.toLowerCase().includes(query) ||
      p.description.toLowerCase().includes(query)
    );
  });

  return filtered.sort((a, b) => {
    if (options.sortBy === "name") {
      return a.name.localeCompare(b.name);
    }
    return (
      new Date(b[options.sortBy]).getTime() -
      new Date(a[options.sortBy]).getTime()
    );
  });
}
