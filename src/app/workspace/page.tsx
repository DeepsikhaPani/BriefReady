"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Command,
  Copy,
  FileText,
  FolderKanban,
  HelpCircle,
  History,
  LayoutDashboard,
  ListTree,
  Mail,
  Mic,
  Plus,
  Save,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/theme/ThemeProvider";
import {
  AnalysisResult,
  EditableProjectBrief,
  VoiceTurnEntry,
} from "@/types/analysis";
import {
  AdvancedChecklistTask,
  DuplicateGroup,
  ProjectStatus,
  ProposedRequirementUpdate,
  QuestionStateRecord,
  SaveState,
  TestCaseItem,
  UserStoryItem,
  WorkspaceProject,
} from "@/types/project";
import { SAMPLE_BAKERY_REQUEST } from "@/lib/sample-request";
import {
  copyToClipboard,
  formatCompleteAnalysisText,
} from "@/lib/utils/export";
import {
  computeCompletenessBreakdown,
  generateAITasksFromConfirmedRequirements,
} from "@/lib/analysis/intelligence";
import {
  createEmptyProject,
  createSnapshot,
  duplicateProjectRecord,
  hydrateProjectFromAnalysis,
  loadProjectsFromStorage,
  saveProjectsToStorage,
} from "@/lib/projects/store";
import { RequestInput } from "@/components/request-input/RequestInput";
import { UnifiedDashboardOverview } from "@/components/analysis-summary/UnifiedDashboardOverview";
import { EvidencePanel } from "@/components/evidence-panel/EvidencePanel";
import { ProjectBriefTab } from "@/components/project-brief-editor/ProjectBriefTab";
import { EmailComposerTab } from "@/components/email-composer/EmailComposerTab";
import { CommandPalette, CommandItem } from "@/components/workspace/CommandPalette";
import { ProjectDashboardModal } from "@/components/workspace/ProjectDashboardModal";
import { EnhancedRequirementsPanel } from "@/components/requirements/EnhancedRequirementsPanel";
import { InteractiveQuestionsPanel } from "@/components/clarification-questions/InteractiveQuestionsPanel";
import { AdvancedChecklistPanel } from "@/components/deliverables-checklist/AdvancedChecklistPanel";
import { ContextAwareAssistantPanel } from "@/components/voice-assistant/ContextAwareAssistantPanel";
import { ChangeHistoryTab } from "@/components/history/ChangeHistoryTab";
import { ExportShareTab } from "@/components/export-share/ExportShareTab";

type WorkspaceSection =
  | "overview"
  | "analysis"
  | "requirements"
  | "questions"
  | "checklist"
  | "assistant"
  | "history"
  | "export";

export default function WorkspacePage() {
  const [projects, setProjects] = useState<WorkspaceProject[]>(() => [
    createEmptyProject(),
  ]);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    "initial-workspace-project"
  );
  const [hydrated, setHydrated] = useState(false);

  const [section, setSection] = useState<WorkspaceSection>("analysis");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("saved");

  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showBriefEditor, setShowBriefEditor] = useState(false);
  const [showEmailComposer, setShowEmailComposer] = useState(false);
  const [showFullPolicy, setShowFullPolicy] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeEvidence, setActiveEvidence] = useState<string | null>(null);
  const [activeEvidenceLabel, setActiveEvidenceLabel] = useState<string | null>(
    null
  );
  const [noEvidenceMessage, setNoEvidenceMessage] = useState<string | null>(
    null
  );
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      let prefill = "";
      try {
        prefill =
          window.sessionStorage.getItem("briefready_prefill_request") ?? "";
        if (prefill) {
          window.sessionStorage.removeItem("briefready_prefill_request");
        }
      } catch {
        // Ignore storage errors
      }

      const loaded = loadProjectsFromStorage();
      if (prefill) {
        const fresh = createEmptyProject();
        fresh.requestText = prefill;
        setProjects([fresh, ...loaded.projects]);
        setActiveProjectId(fresh.id);
        setSection("analysis");
      } else if (loaded.projects.length > 0) {
        setProjects(loaded.projects);
        const id = loaded.activeProjectId ?? loaded.projects[0].id;
        setActiveProjectId(id);
        const first =
          loaded.projects.find((p) => p.id === id) ?? loaded.projects[0];
        if (first?.analysis) setSection("overview");
      } else {
        const fresh = createEmptyProject();
        setProjects([fresh]);
        setActiveProjectId(fresh.id);
      }
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const id = activeProjectId || projects[0]?.id;
    if (!id) return;
    const timer = setTimeout(() => {
      const ok = saveProjectsToStorage(projects, id);
      setSaveState(ok ? "saved" : "failed");
    }, 300);
    return () => clearTimeout(timer);
  }, [projects, activeProjectId, hydrated]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  const updateActiveProject = (
    updater: (prev: WorkspaceProject) => WorkspaceProject
  ) => {
    setSaveState("unsaved");
    setProjects((prevList) =>
      prevList.map((p) =>
        p.id === activeProject.id
          ? {
              ...updater(p),
              updatedAt: new Date().toISOString(),
              lastAccessedAt: new Date().toISOString(),
            }
          : p
      )
    );
  };

  const showFeedback = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  const completeness = useMemo(
    () =>
      computeCompletenessBreakdown(
        activeProject.analysis,
        activeProject.questionStates,
        activeProject.contradictions
      ),
    [
      activeProject.analysis,
      activeProject.questionStates,
      activeProject.contradictions,
    ]
  );

  const handleAnalyze = async () => {
    if (isLoading) return;
    setError(null);
    setIsLoading(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestText: activeProject.requestText }),
        signal: controller.signal,
      });

      const data = await response.json();
      if (!response.ok) {
        const errMsg =
          typeof data?.error === "string"
            ? data.error
            : data?.error?.message ??
              "Failed to analyse request. Please try again.";
        setError(errMsg);
        return;
      }

      const result = data as AnalysisResult;
      updateActiveProject((proj) =>
        hydrateProjectFromAnalysis(proj, result, "Analysis Engine")
      );
      setSection("overview");
      setActiveEvidence(null);
      setActiveEvidenceLabel(null);
      setNoEvidenceMessage(null);
      showFeedback(
        "success",
        `Analyzed "${result.projectTitle}" (${result.summary.totalRequirements} requirements).`
      );
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(
        "Network error while contacting the analysis service. Please check your connection and retry."
      );
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  const handleSelectEvidence = (
    evidence: string | null,
    label: string,
    verified: boolean
  ) => {
    setActiveEvidenceLabel(label);
    if (evidence && verified) {
      setActiveEvidence(evidence);
      setNoEvidenceMessage(null);
    } else {
      setActiveEvidence(null);
      setNoEvidenceMessage(
        "No exact supporting quotation was found in the original request for this item."
      );
    }
  };

  const handleApproveProposal = (proposal: ProposedRequirementUpdate) => {
    updateActiveProject((proj) => {
      if (!proj.analysis) return proj;
      const now = new Date().toISOString();
      const updatedReqs = proj.analysis.requirements.map((r) =>
        r.id === proposal.targetRequirementId
          ? {
              ...r,
              description: proposal.proposedDescription,
              status: proposal.proposedStatus,
              reason: proposal.rationale,
              decisionHistory: [
                ...(r.decisionHistory ?? []),
                {
                  timestamp: now,
                  source: "manual" as const,
                  change: `Approved clarification sync: ${proposal.rationale}`,
                },
              ],
            }
          : r
      );

      const confirmedCount = updatedReqs.filter(
        (r) => r.status === "confirmed"
      ).length;
      const unclearCount = updatedReqs.filter(
        (r) => r.status === "unclear"
      ).length;

      const updatedBrief: EditableProjectBrief | null = proj.editableBrief
        ? {
            ...proj.editableBrief,
            scopeClarificationNotes: [
              ...proj.editableBrief.scopeClarificationNotes,
              {
                id: `clar-${proposal.questionId}`,
                text: `${proposal.targetTitle}: ${proposal.proposedDescription}`,
                source: "user_added",
              },
            ],
          }
        : null;

      const qState = proj.questionStates[proposal.questionId];

      return {
        ...proj,
        analysis: {
          ...proj.analysis,
          requirements: updatedReqs,
          summary: {
            ...proj.analysis.summary,
            confirmedCount,
            unclearCount,
          },
          brief: updatedBrief ?? proj.analysis.brief,
        },
        editableBrief: updatedBrief,
        questionStates: {
          ...proj.questionStates,
          [proposal.questionId]: {
            ...qState,
            proposedUpdate: { ...proposal, status: "approved" },
          },
        },
        changeHistory: [
          {
            id: crypto.randomUUID(),
            timestamp: now,
            entityType: "requirement",
            entityId: proposal.targetRequirementId ?? proposal.id,
            entityLabel: proposal.targetTitle,
            action: "approved",
            updatedValue: proposal.proposedDescription,
            source: "clarification_sync",
            actor: "Project Owner",
          },
          ...proj.changeHistory,
        ],
      };
    });
    showFeedback("success", "Clarification approved and synced to Project Brief.");
  };

  const handleQuickAnswerFromOverview = (
    q: { id: string; question: string; impactArea: string },
    answer: string
  ) => {
    updateActiveProject((proj) => {
      const related = proj.analysis?.requirements.find((r) =>
        r.category.toLowerCase().includes(q.impactArea.toLowerCase())
      );
      const nextState: QuestionStateRecord = {
        questionId: q.id,
        status: "answered",
        answer,
        relatedRequirementId: related?.id,
        answeredAt: new Date().toISOString(),
        proposedUpdate: related
          ? {
              id: `prop-${q.id}`,
              questionId: q.id,
              targetRequirementId: related.id,
              targetTitle: related.title,
              proposedDescription: `${related.description} Clarified: ${answer}`,
              proposedStatus: "confirmed",
              rationale: `Derived from client answer to "${q.question}"`,
              status: "pending",
            }
          : undefined,
      };
      return {
        ...proj,
        questionStates: { ...proj.questionStates, [q.id]: nextState },
        changeHistory: [
          {
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            entityType: "question",
            entityId: q.id,
            entityLabel: q.question,
            action: "answered",
            updatedValue: answer,
            source: "user",
            actor: "Project Owner",
          },
          ...proj.changeHistory,
        ],
      };
    });
    showFeedback("success", "Answer saved and synced to Questions.");
  };

  const navItems: Array<{
    id: WorkspaceSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "analysis", label: "Request Analysis", icon: Sparkles },
    {
      id: "requirements",
      label: "Requirements",
      icon: ListTree,
      badge: activeProject.analysis?.requirements.length,
    },
    {
      id: "questions",
      label: "Clarification Questions",
      icon: HelpCircle,
      badge: activeProject.analysis?.clarificationQuestions.length,
    },
    {
      id: "checklist",
      label: "Checklist & Brief",
      icon: CheckSquare,
      badge: activeProject.checklistTasks.length,
    },
    { id: "assistant", label: "AI Assistant", icon: Mic },
    {
      id: "history",
      label: "Change History",
      icon: History,
      badge: activeProject.versions.length,
    },
    { id: "export", label: "Export & Share", icon: Share2 },
  ];

  const commands: CommandItem[] = [
    {
      id: "cmd-new-proj",
      label: "Create or Switch Project",
      category: "Projects",
      onSelect: () => setShowProjectModal(true),
    },
    {
      id: "cmd-analyze",
      label: "Open Request Analysis",
      category: "Analysis",
      onSelect: () => setSection("analysis"),
    },
    ...navItems.map((item) => ({
      id: `cmd-nav-${item.id}`,
      label: `Go to ${item.label}`,
      category: item.label.split(" ")[0],
      onSelect: () => setSection(item.id),
    })),
    ...(activeProject.analysis?.requirements.map((r) => ({
      id: `cmd-req-${r.id}`,
      label: `Requirement ${r.id}: ${r.title}`,
      category: "Requirements",
      keywords: r.description,
      onSelect: () => {
        setSection("requirements");
        handleSelectEvidence(r.evidence, r.title, r.evidenceVerified);
      },
    })) ?? []),
  ];

  const completedChecklist = activeProject.checklistTasks.filter(
    (t) => t.completed || t.status === "completed"
  ).length;
  const pendingChecklist = activeProject.checklistTasks.length - completedChecklist;

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9ff] text-[#0d1c2e] dark:bg-slate-950 dark:text-slate-100 transition-colors">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#c3c6d7]/50 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85">
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="flex items-center gap-2.5 shrink-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563eb] to-[#4b41e1] text-white shadow-sm">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-display text-base font-bold tracking-tight">
                BriefReady
              </span>
            </Link>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <button
              type="button"
              onClick={() => setShowProjectModal(true)}
              className="inline-flex items-center gap-1.5 truncate rounded-lg border border-[#e2e8f0] bg-[#f8f9ff] px-2.5 py-1 text-xs font-semibold hover:border-[#2563eb] dark:border-slate-700 dark:bg-slate-800"
            >
              <FolderKanban className="h-3.5 w-3.5 text-[#2563eb]" />
              <span className="truncate max-w-[180px] sm:max-w-[260px]">
                {activeProject.name}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span
              aria-live="polite"
              className="hidden sm:inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <Save className="h-3 w-3 text-[#2563eb]" />
              {saveState === "saving"
                ? "Saving..."
                : saveState === "saved"
                ? "Saved"
                : saveState === "unsaved"
                ? "Unsaved changes"
                : "Save failed"}
            </span>

            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c3c6d7]/80 bg-white px-2.5 py-1.5 text-xs font-medium text-[#434655] hover:bg-[#eff4ff] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden md:inline-flex items-center gap-0.5 rounded border border-slate-200 px-1 text-[10px] font-mono dark:border-slate-700">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>

            {activeProject.analysis && activeProject.editableBrief && (
              <button
                type="button"
                onClick={async () => {
                  const text = formatCompleteAnalysisText(
                    activeProject.analysis!,
                    activeProject.editableBrief!,
                    activeProject.confirmedDeliverables,
                    activeProject.analysis!.deliverables.needsClarification
                  );
                  const res = await copyToClipboard(text);
                  showFeedback(
                    res.ok ? "success" : "error",
                    res.ok
                      ? "Complete analysis report copied."
                      : res.error ?? "Copy failed."
                  );
                }}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#c3c6d7]/80 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-[#eff4ff] dark:border-slate-700 dark:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5 text-[#2563eb]" />
                Copy Report
              </button>
            )}

            <ThemeSwitcher compact />
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Collapsible Sidebar */}
        <aside
          aria-label="Workspace navigation"
          className={`${
            sidebarCollapsed ? "w-16" : "w-60"
          } hidden md:flex flex-col border-r border-[#e2e8f0] bg-white p-3 transition-all dark:border-slate-800 dark:bg-slate-900`}
        >
          <div className="flex items-center justify-between pb-3">
            {!sidebarCollapsed && (
              <span className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                Workspace
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={
                sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
              }
              className="rounded-lg p-1.5 text-[#64748b] hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav className="flex-1 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-[#eff4ff] text-[#004ac6] dark:bg-blue-950/60 dark:text-blue-300"
                      : "text-[#434655] hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!sidebarCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </span>
                  {!sidebarCollapsed && typeof item.badge === "number" && (
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => {
                const created = createEmptyProject();
                setProjects((prev) => [created, ...prev]);
                setActiveProjectId(created.id);
                setSection("analysis");
              }}
              className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563eb] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Project
            </button>
          )}
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="mb-4 flex gap-1.5 overflow-x-auto pb-2 md:hidden">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  section === item.id
                    ? "bg-[#2563eb] text-white"
                    : "bg-white text-[#434655] border border-[#e2e8f0]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-[#64748b]">
              <span>Projects</span> /{" "}
              <span className="font-semibold text-[#0d1c2e] dark:text-white">
                {activeProject.name}
              </span>{" "}
              /{" "}
              <span className="text-[#2563eb]">
                {navItems.find((n) => n.id === section)?.label}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowFullPolicy((p) => !p)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#434655] hover:text-[#2563eb] dark:text-slate-400"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Privacy &amp; AI Processing Disclosure
            </button>
          </div>

          {showFullPolicy && (
            <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
              <strong>Transparency Notice:</strong> Your projects are stored
              locally in your browser&apos;s <code>localStorage</code>. When you
              run AI analysis, requirement rewriting, or dev-prep generation
              with an AI provider configured, the submitted request text is sent
              to that configured AI provider (e.g., Google Gemini) over HTTPS.
              Shareable client review links store only the shared snapshot on
              the server under an unguessable token.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {section === "overview" && (
            <UnifiedDashboardOverview
              project={activeProject}
              completeness={completeness}
              isAnalyzing={isLoading}
              onRetryAnalysis={handleAnalyze}
              onChangeStatus={(status: ProjectStatus) =>
                updateActiveProject((p) => ({ ...p, status }))
              }
              onNavigateSection={(target) => setSection(target)}
              onUpdateRequirement={(reqId, patch) => {
                updateActiveProject((p) => {
                  if (!p.analysis) return p;
                  const prevReq = p.analysis.requirements.find(
                    (r) => r.id === reqId
                  );
                  return {
                    ...p,
                    analysis: {
                      ...p.analysis,
                      requirements: p.analysis.requirements.map((r) =>
                        r.id === reqId ? { ...r, ...patch } : r
                      ),
                    },
                    changeHistory: [
                      {
                        id: crypto.randomUUID(),
                        timestamp: new Date().toISOString(),
                        entityType: "requirement",
                        entityId: reqId,
                        entityLabel: patch.title ?? prevReq?.title ?? reqId,
                        action: "modified",
                        previousValue: prevReq?.description,
                        updatedValue: patch.description ?? prevReq?.description,
                        source: "user",
                        actor: "Project Owner",
                      },
                      ...p.changeHistory,
                    ],
                  };
                });
                showFeedback("success", "Requirement updated.");
              }}
              onAnswerQuestion={handleQuickAnswerFromOverview}
              onSelectEvidence={handleSelectEvidence}
            />
          )}

          {section === "analysis" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <RequestInput
                  value={activeProject.requestText}
                  onChange={(val) =>
                    updateActiveProject((p) => ({ ...p, requestText: val }))
                  }
                  onAnalyze={handleAnalyze}
                  onLoadSample={() => {
                    updateActiveProject((p) => ({
                      ...p,
                      requestText: SAMPLE_BAKERY_REQUEST,
                    }));
                    setError(null);
                  }}
                  onClear={() =>
                    updateActiveProject((p) => ({ ...p, requestText: "" }))
                  }
                  isLoading={isLoading}
                  error={error}
                />
              </div>
              <div className="lg:col-span-5">
                <EvidencePanel
                  originalRequest={
                    activeProject.analysis?.originalRequest ??
                    activeProject.requestText
                  }
                  activeEvidence={activeEvidence}
                  activeLabel={activeEvidenceLabel}
                  noEvidenceMessage={noEvidenceMessage}
                  onClearHighlight={() => {
                    setActiveEvidence(null);
                    setActiveEvidenceLabel(null);
                    setNoEvidenceMessage(null);
                  }}
                />
              </div>
            </div>
          )}

          {section === "requirements" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <EnhancedRequirementsPanel
                  project={activeProject}
                  completeness={completeness}
                  onSelectEvidence={handleSelectEvidence}
                  onUpdateMeta={(reqId, patch) =>
                    updateActiveProject((p) => ({
                      ...p,
                      requirementMeta: {
                        ...p.requirementMeta,
                        [reqId]: {
                          ...p.requirementMeta[reqId],
                          ...patch,
                        },
                      },
                    }))
                  }
                  onApplyRewrite={(reqId, newDesc) => {
                    updateActiveProject((p) => {
                      if (!p.analysis) return p;
                      const now = new Date().toISOString();
                      const req = p.analysis.requirements.find(
                        (r) => r.id === reqId
                      );
                      return {
                        ...p,
                        analysis: {
                          ...p.analysis,
                          requirements: p.analysis.requirements.map((r) =>
                            r.id === reqId ? { ...r, description: newDesc } : r
                          ),
                        },
                        requirementMeta: {
                          ...p.requirementMeta,
                          [reqId]: {
                            ...p.requirementMeta[reqId],
                            rewrittenApproved: true,
                          },
                        },
                        changeHistory: [
                          {
                            id: crypto.randomUUID(),
                            timestamp: now,
                            entityType: "requirement",
                            entityId: reqId,
                            entityLabel: req?.title ?? reqId,
                            action: "modified",
                            previousValue: req?.description,
                            updatedValue: newDesc,
                            source: "user",
                            actor: "Project Owner",
                          },
                          ...p.changeHistory,
                        ],
                      };
                    });
                    showFeedback("success", "Approved rewritten requirement.");
                  }}
                  onResolveContradiction={(id, status) =>
                    updateActiveProject((p) => ({
                      ...p,
                      contradictions: p.contradictions.map((c) =>
                        c.id === id ? { ...c, resolutionStatus: status } : c
                      ),
                    }))
                  }
                  onHandleDuplicate={(group: DuplicateGroup, action) => {
                    updateActiveProject((p) => {
                      if (!p.analysis || action !== "merged") {
                        return {
                          ...p,
                          duplicateGroups: p.duplicateGroups.map((g) =>
                            g.id === group.id ? { ...g, status: action } : g
                          ),
                        };
                      }
                      const [keepId, ...dropIds] = group.requirementIds;
                      const mergedItems = p.analysis.requirements.filter((r) =>
                        group.requirementIds.includes(r.id)
                      );
                      const combinedEvidence = mergedItems
                        .map((r) => r.evidence)
                        .filter(Boolean)
                        .join(" | ");
                      const nextReqs = p.analysis.requirements
                        .filter((r) => !dropIds.includes(r.id))
                        .map((r) =>
                          r.id === keepId
                            ? {
                                ...r,
                                evidence: combinedEvidence || r.evidence,
                                reason: `${r.reason} (Merged with ${dropIds.join(", ")})`,
                              }
                            : r
                        );
                      return {
                        ...p,
                        analysis: {
                          ...p.analysis,
                          requirements: nextReqs,
                        },
                        duplicateGroups: p.duplicateGroups.map((g) =>
                          g.id === group.id ? { ...g, status: "merged" } : g
                        ),
                      };
                    });
                    showFeedback("success", `Duplicate group marked as ${action}.`);
                  }}
                  onConfirmAssumption={(id) =>
                    updateActiveProject((p) => ({
                      ...p,
                      assumptions: p.assumptions.map((a) =>
                        a.id === id ? { ...a, confirmed: true } : a
                      ),
                    }))
                  }
                  onUpdateRiskStatus={(id, status) =>
                    updateActiveProject((p) => ({
                      ...p,
                      risks: p.risks.map((r) =>
                        r.id === id ? { ...r, status } : r
                      ),
                    }))
                  }
                  onDeleteRequirement={(reqId) =>
                    updateActiveProject((p) => {
                      if (!p.analysis) return p;
                      const target = p.analysis.requirements.find(
                        (r) => r.id === reqId
                      );
                      return {
                        ...p,
                        analysis: {
                          ...p.analysis,
                          requirements: p.analysis.requirements.filter(
                            (r) => r.id !== reqId
                          ),
                        },
                        changeHistory: [
                          {
                            id: crypto.randomUUID(),
                            timestamp: new Date().toISOString(),
                            entityType: "requirement",
                            entityId: reqId,
                            entityLabel: target?.title ?? reqId,
                            action: "removed",
                            previousValue: target?.description,
                            source: "user",
                            actor: "Project Owner",
                          },
                          ...p.changeHistory,
                        ],
                      };
                    })
                  }
                />
              </div>
              <div className="lg:col-span-4">
                <EvidencePanel
                  originalRequest={
                    activeProject.analysis?.originalRequest ??
                    activeProject.requestText
                  }
                  activeEvidence={activeEvidence}
                  activeLabel={activeEvidenceLabel}
                  noEvidenceMessage={noEvidenceMessage}
                  onClearHighlight={() => {
                    setActiveEvidence(null);
                    setActiveEvidenceLabel(null);
                    setNoEvidenceMessage(null);
                  }}
                />
              </div>
            </div>
          )}

          {section === "questions" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowEmailComposer((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c3c6d7] bg-white px-3 py-1.5 text-xs font-medium text-[#0d1c2e] hover:bg-[#eff4ff] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <Mail className="h-3.5 w-3.5 text-[#2563eb]" />
                  {showEmailComposer
                    ? "Hide Email Composer"
                    : "Draft Clarification Email"}
                </button>
              </div>
              {showEmailComposer && activeProject.analysis && (
                <EmailComposerTab
                  analysis={activeProject.analysis}
                  brief={
                    activeProject.editableBrief ?? activeProject.analysis.brief
                  }
                  onFeedback={showFeedback}
                />
              )}
              <InteractiveQuestionsPanel
                questions={activeProject.analysis?.clarificationQuestions ?? []}
                requirements={activeProject.analysis?.requirements ?? []}
                questionStates={activeProject.questionStates}
                onUpdateQuestionState={(qId, nextState) =>
                  updateActiveProject((p) => ({
                    ...p,
                    questionStates: {
                      ...p.questionStates,
                      [qId]: nextState,
                    },
                  }))
                }
                onApproveProposal={handleApproveProposal}
                onRejectProposal={(qId) =>
                  updateActiveProject((p) => {
                    const qState = p.questionStates[qId];
                    if (!qState?.proposedUpdate) return p;
                    return {
                      ...p,
                      questionStates: {
                        ...p.questionStates,
                        [qId]: {
                          ...qState,
                          proposedUpdate: {
                            ...qState.proposedUpdate,
                            status: "rejected",
                          },
                        },
                      },
                    };
                  })
                }
              />
            </div>
          )}

          {section === "checklist" && (
            <div className="space-y-4">
              {activeProject.editableBrief && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowBriefEditor((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#c3c6d7] bg-white px-3 py-1.5 text-xs font-medium text-[#0d1c2e] hover:bg-[#eff4ff] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#2563eb]" />
                    {showBriefEditor
                      ? "Hide Project Brief Editor"
                      : "Open Project Brief Editor"}
                  </button>
                </div>
              )}
              {showBriefEditor && activeProject.editableBrief && (
                <ProjectBriefTab
                  brief={activeProject.editableBrief}
                  analysisMode={
                    activeProject.analysis?.analysisMode ?? "fallback"
                  }
                  onChange={(nextBrief) =>
                    updateActiveProject((p) => ({
                      ...p,
                      editableBrief: nextBrief,
                    }))
                  }
                  onFeedback={showFeedback}
                />
              )}
              <AdvancedChecklistPanel
                tasks={activeProject.checklistTasks}
                requirements={activeProject.analysis?.requirements ?? []}
                onChangeTasks={(nextTasks: AdvancedChecklistTask[]) =>
                  updateActiveProject((p) => ({
                    ...p,
                    checklistTasks: nextTasks,
                  }))
                }
              />
            </div>
          )}

          {section === "assistant" && (
            <ContextAwareAssistantPanel
              project={activeProject}
              onAnalysisUpdated={(updated) =>
                updateActiveProject((p) =>
                  hydrateProjectFromAnalysis(p, updated, "Voice Assistant")
                )
              }
              onUpdateVoiceHistory={(history: VoiceTurnEntry[]) =>
                updateActiveProject((p) => ({ ...p, voiceHistory: history }))
              }
              onApproveDecision={(decisionText) => {
                updateActiveProject((p) => {
                  const now = new Date().toISOString();
                  const nextBrief = p.editableBrief
                    ? {
                        ...p.editableBrief,
                        confirmedConstraints: [
                          ...p.editableBrief.confirmedConstraints,
                          {
                            id: `decision-${crypto.randomUUID().slice(0, 6)}`,
                            text: decisionText,
                            source: "user_added" as const,
                          },
                        ],
                      }
                    : null;
                  return {
                    ...p,
                    editableBrief: nextBrief,
                    changeHistory: [
                      {
                        id: crypto.randomUUID(),
                        timestamp: now,
                        entityType: "decision",
                        entityId: crypto.randomUUID(),
                        entityLabel: "Assistant Extracted Decision",
                        action: "approved",
                        updatedValue: decisionText,
                        source: "ai_assistant",
                        actor: "Project Owner",
                      },
                      ...p.changeHistory,
                    ],
                  };
                });
                showFeedback("success", "Decision recorded in Project Brief.");
              }}
              onGenerateChecklistTasks={() => {
                const reqs = activeProject.analysis?.requirements ?? [];
                const generated = generateAITasksFromConfirmedRequirements(
                  reqs,
                  activeProject.checklistTasks
                );
                if (generated.length === 0) {
                  showFeedback(
                    "error",
                    "No new confirmed requirements to convert into tasks."
                  );
                  return;
                }
                updateActiveProject((p) => ({
                  ...p,
                  checklistTasks: [...p.checklistTasks, ...generated],
                }));
                showFeedback(
                  "success",
                  `Added ${generated.length} AI-generated checklist task(s).`
                );
              }}
            />
          )}

          {section === "history" && (
            <ChangeHistoryTab
              project={activeProject}
              onCreateSnapshot={(label) => {
                updateActiveProject((p) => ({
                  ...p,
                  versions: [createSnapshot(p, label), ...p.versions],
                }));
                showFeedback("success", `Saved snapshot "${label}".`);
              }}
            />
          )}

          {section === "export" && (
            <ExportShareTab
              project={activeProject}
              onUpdateDevPrep={(
                userStories: UserStoryItem[],
                testCases: TestCaseItem[]
              ) =>
                updateActiveProject((p) => ({
                  ...p,
                  userStories,
                  testCases,
                }))
              }
              onUpdateShareToken={(token) =>
                updateActiveProject((p) => ({
                  ...p,
                  shareToken: token,
                  status: p.status === "draft" ? "awaiting_review" : p.status,
                }))
              }
              onSyncClientReview={({ status, answers }) => {
                updateActiveProject((p) => {
                  const nextQStates: Record<string, QuestionStateRecord> = {
                    ...p.questionStates,
                  };
                  for (const [qId, ans] of Object.entries(answers)) {
                    if (ans.trim()) {
                      nextQStates[qId] = {
                        questionId: qId,
                        status: "answered",
                        answer: ans,
                        answeredAt: new Date().toISOString(),
                      };
                    }
                  }
                  return {
                    ...p,
                    status,
                    questionStates: nextQStates,
                  };
                });
                showFeedback("success", "Synced client review feedback.");
              }}
            />
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-lg ${
            toast.type === "success"
              ? "bg-emerald-600 text-white"
              : "bg-rose-600 text-white"
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          {toast.message}
        </div>
      )}

      <CommandPalette
        open={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        commands={commands}
      />

      <ProjectDashboardModal
        open={showProjectModal}
        onClose={() => setShowProjectModal(false)}
        projects={projects}
        activeProjectId={activeProject.id}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          setProjects((prev) =>
            prev.map((p) =>
              p.id === id
                ? { ...p, lastAccessedAt: new Date().toISOString() }
                : p
            )
          );
        }}
        onCreateProject={(name, desc) => {
          const created = createEmptyProject(name, desc);
          setProjects((prev) => [created, ...prev]);
          setActiveProjectId(created.id);
          setSection("analysis");
        }}
        onRenameProject={(id, name) =>
          setProjects((prev) =>
            prev.map((p) => (p.id === id ? { ...p, name } : p))
          )
        }
        onDuplicateProject={(id) => {
          const source = projects.find((p) => p.id === id);
          if (!source) return;
          const copy = duplicateProjectRecord(source);
          setProjects((prev) => [copy, ...prev]);
          setActiveProjectId(copy.id);
        }}
        onDeleteProject={(id) => {
          setProjects((prev) => {
            const next = prev.filter((p) => p.id !== id);
            if (activeProjectId === id && next[0]) {
              setActiveProjectId(next[0].id);
            }
            return next;
          });
        }}
      />
    </div>
  );
}
