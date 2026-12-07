"use client";

import { MAX_REQUEST_LENGTH } from "@/lib/schemas/analysis";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bell,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Command,
  FileText,
  FolderKanban,
  HelpCircle,
  History,
  LayoutDashboard,
  ListChecks,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { Wordmark } from "@/components/landing/Wordmark";
import { ThemeSwitcher } from "@/components/theme/ThemeProvider";
import { AnalysisResult, EditableProjectBrief } from "@/types/analysis";
import {
  AdvancedChecklistTask,
  ProposedRequirementUpdate,
  QuestionStateRecord,
  SaveState,
  TestCaseItem,
  UserStoryItem,
  WorkspaceProject,
} from "@/types/project";
import { SAMPLE_BAKERY_REQUEST } from "@/lib/sample-request";
import { dedupeQuestions, enrichAnalysis } from "@/lib/analysis/enrich";
import {
  createEmptyProject,
  createSnapshot,
  duplicateProjectRecord,
  hydrateProjectFromAnalysis,
  loadProjectsFromStorage,
  saveProjectsToStorage,
} from "@/lib/projects/store";
import {
  addQuestionFromNeed,
  addRequirement,
  answerQuestion,
  deleteRequirement,
  recordDecision,
  recountSummary,
  updateRequirement,
} from "@/lib/projects/workspace-actions";
import {
  acceptClientAnswer,
  clientAttentionCount,
  keepOwnAnswer,
  markAllChangesHandled,
  markChangeHandled,
  mergeClientReview,
} from "@/lib/projects/client-review";
import type { SharedReviewPayload } from "@/lib/share/store";
import { useAccount } from "@/lib/account/useAccount";
import { useProjectSync } from "@/lib/projects/useProjectSync";
import { AccountMenu } from "@/components/account/AccountMenu";
import { SignOutDialog } from "@/components/account/SignOutDialog";
import { SaveIndicator } from "@/components/account/SaveIndicator";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { RequestInput } from "@/components/request-input/RequestInput";
import { ProjectBriefTab } from "@/components/project-brief-editor/ProjectBriefTab";
import { EmailComposerTab } from "@/components/email-composer/EmailComposerTab";
import { CommandPalette, CommandItem } from "@/components/workspace/CommandPalette";
import { ProjectDashboardModal } from "@/components/workspace/ProjectDashboardModal";
import { AdvancedChecklistPanel } from "@/components/deliverables-checklist/AdvancedChecklistPanel";
import { ChangeHistoryTab } from "@/components/history/ChangeHistoryTab";
import { ExportShareTab } from "@/components/export-share/ExportShareTab";
import { ProjectSummary } from "@/components/workspace/ProjectSummary";
import { RequirementsReview, type RequirementFilter } from "@/components/workspace/RequirementsReview";
import { ClientQuestions } from "@/components/workspace/ClientQuestions";
import { DeliverSection } from "@/components/workspace/DeliverSection";
import { HistoryDrawer } from "@/components/workspace/HistoryDrawer";
import { FloatingAssistant, type AssistantAction } from "@/components/workspace/FloatingAssistant";
import {
  ClientChangeAlert,
  ClientReviewPanel,
  type ClientAlertData,
} from "@/components/workspace/ClientReviewPanel";
import { SECTION_LABELS, SectionIntro, type WorkspaceSection } from "@/components/workspace/parts";

/** Projects analyzed before the richer analysis get next steps, key facts and links derived on load. */
function upgradeProject(p: WorkspaceProject): WorkspaceProject {
  if (!p.analysis) return p;
  // Older projects get the full enrichment; newer ones only lose duplicate questions.
  return { ...p, analysis: p.analysis.nextActions ? dedupeQuestions(p.analysis) : enrichAnalysis(p.analysis) };
}

const NAV_ICONS: Record<WorkspaceSection, typeof LayoutDashboard> = {
  request: FileText,
  summary: LayoutDashboard,
  requirements: ListChecks,
  questions: HelpCircle,
  deliver: ClipboardCheck,
};

const NAV_ORDER: WorkspaceSection[] = ["request", "summary", "requirements", "questions", "deliver"];

export default function WorkspacePage() {
  const [projects, setProjects] = useState<WorkspaceProject[]>(() => [createEmptyProject()]);
  const [activeProjectId, setActiveProjectId] = useState<string>("initial-workspace-project");
  const [hydrated, setHydrated] = useState(false);

  const [section, setSection] = useState<WorkspaceSection>("request");
  const [saveState, setSaveState] = useState<SaveState>("saved");

  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reqFilter, setReqFilter] = useState<RequirementFilter>("all");
  const [focusReqId, setFocusReqId] = useState<string | null>(null);
  const [highlightQuestionIds, setHighlightQuestionIds] = useState<string[]>([]);

  const [toast, setToast] = useState<{ type: "success" | "error"; message: string; key: number } | null>(null);

  // The client's responses on the review link: checked on load, on focus and every 45 seconds.
  const [clientAlert, setClientAlert] = useState<ClientAlertData | null>(null);
  const [reviewCheck, setReviewCheck] = useState<{ checking: boolean; error: string | null }>({
    checking: false,
    error: null,
  });
  const [alertPermission, setAlertPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const projectsRef = useRef(projects);
  const baseTitleRef = useRef<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  // Set when the landing page hands over a message: analyze it on arrival.
  const [autoAnalyze, setAutoAnalyze] = useState(false);
  // Holds the handed-over message so a re-run of the mount effect (StrictMode) still sees it.
  const prefillRef = useRef<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      if (prefillRef.current === null) {
        prefillRef.current = "";
        try {
          prefillRef.current = window.sessionStorage.getItem("briefready_prefill_request") ?? "";
          if (prefillRef.current) window.sessionStorage.removeItem("briefready_prefill_request");
        } catch {
          // Storage can be blocked; the workspace still works.
        }
      }
      const prefill = prefillRef.current;

      const loaded = loadProjectsFromStorage();
      const loadedProjects = loaded.projects.map(upgradeProject);
      if (prefill) {
        const fresh = createEmptyProject();
        fresh.requestText = prefill;
        setProjects([fresh, ...loadedProjects]);
        setActiveProjectId(fresh.id);
        setSection("request");
        setAutoAnalyze(true);
      } else if (loadedProjects.length > 0) {
        setProjects(loadedProjects);
        const id = loaded.activeProjectId ?? loadedProjects[0].id;
        setActiveProjectId(id);
        const first = loadedProjects.find((p) => p.id === id) ?? loadedProjects[0];
        if (first?.analysis) setSection("summary");
      } else {
        const fresh = createEmptyProject();
        setProjects([fresh]);
        setActiveProjectId(fresh.id);
      }
      if ("Notification" in window) setAlertPermission(Notification.permission);
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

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
  const analysis = activeProject.analysis;
  const hasAnalysis = analysis !== null;

  const updateActiveProject = (updater: (prev: WorkspaceProject) => WorkspaceProject) => {
    setSaveState("unsaved");
    setProjects((prevList) =>
      prevList.map((p) =>
        p.id === activeProject.id
          ? { ...updater(p), updatedAt: new Date().toISOString(), lastAccessedAt: new Date().toISOString() }
          : p
      )
    );
  };

  const showFeedback = useCallback((type: "success" | "error", message: string) => {
    const key = Date.now();
    setToast({ type, message, key });
    setTimeout(() => setToast((prev) => (prev?.key === key ? null : prev)), 3500);
  }, []);

  // Optional account: when signed in, projects also sync to the account in the background.
  const account = useAccount();
  const userId = account.status === "signed_in" ? account.user.id : null;
  const sync = useProjectSync({ userId, hydrated, projects, setProjects, onNotice: showFeedback });

  // Right after signing in, open the most recently edited project instead of a blank one.
  // Synced projects arrive a moment later, so keep watching until one with content shows up.
  const openRecentRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    if (openRecentRef.current === null) {
      try {
        openRecentRef.current = window.sessionStorage.getItem("briefready_open_recent") === "1";
        window.sessionStorage.removeItem("briefready_open_recent");
      } catch {
        openRecentRef.current = false;
      }
      if (openRecentRef.current) setTimeout(() => (openRecentRef.current = false), 15_000);
    }
    if (!openRecentRef.current) return;
    const isBlank = (p: WorkspaceProject) => !p.analysis && !p.requestText.trim();
    const current = projects.find((p) => p.id === activeProjectId);
    if (current && !isBlank(current)) {
      openRecentRef.current = false;
      return;
    }
    const recent = projects
      .filter((p) => !isBlank(p))
      .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))[0];
    if (recent) {
      openRecentRef.current = false;
      queueMicrotask(() => {
        setActiveProjectId(recent.id);
        setSection(recent.analysis ? "summary" : "request");
      });
    }
  }, [hydrated, projects, activeProjectId]);
  const [signingOut, setSigningOut] = useState(false);
  const [nudgeDismissed, setNudgeDismissed] = useState(true);
  useEffect(() => {
    queueMicrotask(() => {
      try {
        setNudgeDismissed(window.localStorage.getItem("briefready_account_nudge_dismissed") === "1");
      } catch {
        // Storage blocked: leave the nudge hidden.
      }
    });
  }, []);
  const dismissNudge = () => {
    setNudgeDismissed(true);
    try {
      window.localStorage.setItem("briefready_account_nudge_dismissed", "1");
    } catch {
      // Not remembered; it hides for this visit.
    }
  };
  const handleSignedOut = (removed: boolean) => {
    setSigningOut(false);
    sync.resetForSignOut(removed);
    if (removed) {
      const fresh = createEmptyProject();
      setProjects([fresh]);
      setActiveProjectId(fresh.id);
      setSection("request");
      showFeedback("success", "Signed out. The projects were removed from this browser.");
    } else {
      showFeedback("success", "Signed out. A copy of your projects stays in this browser.");
    }
  };

  const syncClientReview = useCallback(
    async (projectId: string, { manual = false }: { manual?: boolean } = {}) => {
      const target = projectsRef.current.find((p) => p.id === projectId);
      const token = target?.shareToken;
      if (!target || !token) return;
      if (manual) setReviewCheck({ checking: true, error: null });
      try {
        const res = await fetch(`/api/share/${encodeURIComponent(token)}`, { cache: "no-store" });
        if (!res.ok) {
          setReviewCheck({
            checking: false,
            error:
              res.status === 404
                ? "The review link has expired or the server lost it. Share it again from Brief & export."
                : manual
                  ? "Couldn't check for responses. Try again."
                  : null,
          });
          return;
        }
        const payload = (await res.json()) as SharedReviewPayload;
        const latest = projectsRef.current.find((p) => p.id === projectId);
        if (!latest) return;
        setReviewCheck({ checking: false, error: null });

        const now = new Date().toISOString();
        if (latest.clientReview && latest.clientReview.clientUpdatedAt === payload.clientUpdatedAt) {
          // Nothing new from the client: only note when we last looked.
          setProjects((list) =>
            list.map((p) =>
              p.id === projectId && p.clientReview ? { ...p, clientReview: { ...p.clientReview, syncedAt: now } } : p
            )
          );
          if (manual) showFeedback("success", "No new responses from the client.");
          return;
        }

        const result = mergeClientReview(latest, payload, now);
        setProjects((list) => list.map((p) => (p.id === projectId ? mergeClientReview(p, payload, now).project : p)));

        const reviewer = payload.reviewerName?.trim() || "Your client";
        if (result.newChangeRequests.length > 0 || result.becameChangesRequested) {
          const comment = result.newComments.find((c) => c.targetType === "general")?.comment;
          setClientAlert({
            key: Date.now(),
            projectId,
            projectName: latest.name,
            reviewer,
            requests: result.newChangeRequests,
            overall: result.becameChangesRequested,
            comment,
          });
          if (document.hidden && "Notification" in window && Notification.permission === "granted") {
            const body =
              result.newChangeRequests.map((r) => (r.note ? `${r.title}: ${r.note}` : r.title)).join("\n") ||
              comment ||
              "They asked for changes to the brief.";
            const n = new Notification(`${reviewer} requested changes`, { body, tag: `briefready-${projectId}` });
            n.onclick = () => window.focus();
          }
        } else if (result.becameApproved) {
          showFeedback("success", `${reviewer} approved the brief.`);
        } else if (result.answersAdded + result.answersConflicting > 0) {
          const n = result.answersAdded + result.answersConflicting;
          showFeedback("success", `${reviewer} answered ${n} question${n === 1 ? "" : "s"}.`);
        } else if (manual) {
          showFeedback("success", "Synced the client's review.");
        }
      } catch {
        setReviewCheck({ checking: false, error: manual ? "Couldn't reach the server. Check your connection." : null });
      }
    },
    [showFeedback]
  );

  // Check every shared project once on load, so changes requested elsewhere still surface.
  useEffect(() => {
    if (!hydrated) return;
    const timers = projectsRef.current
      .filter((p) => p.shareToken)
      .map((p, i) => setTimeout(() => void syncClientReview(p.id), 400 + i * 250));
    return () => timers.forEach(clearTimeout);
  }, [hydrated, syncClientReview]);

  const activeId = activeProjectId;
  const activeToken = projects.find((p) => p.id === activeId)?.shareToken;
  useEffect(() => {
    if (!hydrated || !activeToken) return;
    const run = () => void syncClientReview(activeId);
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    const timer = setInterval(run, 45_000);
    window.addEventListener("focus", run);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", run);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [hydrated, activeId, activeToken, syncClientReview]);

  const attentionTotal = projects.reduce((n, p) => n + clientAttentionCount(p), 0);
  useEffect(() => {
    if (baseTitleRef.current === null) baseTitleRef.current = document.title.replace(/^\(\d+\) /, "");
    document.title = attentionTotal > 0 ? `(${attentionTotal}) ${baseTitleRef.current}` : baseTitleRef.current;
  }, [attentionTotal]);

  const go = (target: WorkspaceSection) => {
    if (target !== "request" && !hasAnalysis) return;
    setSection(target);
    window.scrollTo({ top: 0 });
  };

  const openRequirements = (filter: RequirementFilter, focusId: string | null = null) => {
    setReqFilter(filter);
    setFocusReqId(focusId);
    go("requirements");
  };

  const openClientReview = (projectId: string = activeProject.id) => {
    setActiveProjectId(projectId);
    setSection("summary");
    setTimeout(() => {
      document.getElementById("client-review")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
  };

  const enableAlerts = async () => {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setAlertPermission(result);
    showFeedback(
      result === "granted" ? "success" : "error",
      result === "granted"
        ? "You'll get an alert here when the client asks for changes."
        : "Alerts are blocked. Allow notifications for this site in your browser settings."
    );
  };

  const activeAttention = clientAttentionCount(activeProject);

  const openQuestions = (ids: string[]) => {
    setHighlightQuestionIds(ids);
    go("questions");
  };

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
            : (data?.error?.message ?? "The analysis didn't finish. Please try again.");
        setError(errMsg);
        return;
      }

      const result = data as AnalysisResult;
      // A new analysis has new question and step ids, so earlier answers no longer line up.
      updateActiveProject((proj) => ({
        ...hydrateProjectFromAnalysis(
          { ...proj, questionStates: {}, doneActionIds: [], handledNeedIds: [] },
          result,
          "Analysis Engine"
        ),
        name: /^untitled project$/i.test(proj.name) ? result.projectTitle : proj.name,
      }));
      setReqFilter("all");
      setFocusReqId(null);
      setHighlightQuestionIds([]);
      setSection("summary");
      window.scrollTo({ top: 0 });
      showFeedback("success", `Analyzed "${result.projectTitle}".`);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError("Couldn't reach the analysis service. Check your connection and try again.");
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  useEffect(() => {
    if (!hydrated || !autoAnalyze || !activeProject.requestText.trim()) return;
    queueMicrotask(() => {
      setAutoAnalyze(false);
      if (activeProject.requestText.length > MAX_REQUEST_LENGTH) {
        // Keep the whole message so nothing is silently dropped; ask for a trim instead.
        showFeedback("error", `This message is over the ${MAX_REQUEST_LENGTH.toLocaleString()}-character limit. Trim it, then analyze.`);
        return;
      }
      void handleAnalyze();
    });
    // handleAnalyze reads the latest project state; it only needs to run once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, autoAnalyze, activeProject.requestText]);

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
                { timestamp: now, source: "manual" as const, change: `Client answer applied: ${proposal.rationale}` },
              ],
            }
          : r
      );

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
        analysis: recountSummary({
          ...proj.analysis,
          requirements: updatedReqs,
          brief: updatedBrief ?? proj.analysis.brief,
        }),
        editableBrief: updatedBrief,
        questionStates: {
          ...proj.questionStates,
          [proposal.questionId]: { ...qState, proposedUpdate: { ...proposal, status: "approved" } },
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
    showFeedback(
      "success",
      proposal.targetRequirementId ? `Updated "${proposal.targetTitle}".` : "Added the answer to the brief."
    );
  };

  const applyAssistantAction = (action: AssistantAction): string => {
    switch (action.type) {
      case "answer_question":
        updateActiveProject((p) => answerQuestion(p, action.questionId, action.answer, "ai_assistant"));
        showFeedback("success", "Answer saved.");
        return "Answer saved";
      case "record_decision":
        updateActiveProject((p) => recordDecision(p, action.text, "ai_assistant"));
        showFeedback("success", "Decision added to the brief.");
        return "Decision recorded";
      case "add_requirement":
        updateActiveProject((p) =>
          addRequirement(p, { title: action.title, description: action.description }, "ai_assistant")
        );
        showFeedback("success", `Added "${action.title}" as unclear.`);
        return "Requirement added";
      case "update_requirement": {
        const existing = analysis?.requirements.find((r) => r.id === action.requirementId);
        if (!existing) {
          showFeedback("error", "That requirement no longer exists.");
          return "Requirement not found";
        }
        updateActiveProject((p) =>
          updateRequirement(
            p,
            action.requirementId,
            { description: action.description, ...(action.title ? { title: action.title } : {}) },
            "ai_assistant"
          )
        );
        showFeedback("success", `Rewrote "${existing.title}".`);
        return "Requirement updated";
      }
      case "open_section":
        go(action.section);
        return `Opened ${SECTION_LABELS[action.section]}`;
    }
  };

  const closeHistory = useCallback(() => setShowHistory(false), []);

  // Counts shown beside each section: the work still waiting there.
  const openQuestionCount = analysis
    ? analysis.clarificationQuestions.filter((q) => (activeProject.questionStates[q.id]?.status ?? "open") === "open")
        .length
    : 0;
  const pendingSteps = analysis
    ? (analysis.nextActions ?? []).filter((a) => !(activeProject.doneActionIds ?? []).includes(a.id)).length
    : 0;
  const badges: Partial<Record<WorkspaceSection, { value: number; label: string }>> = analysis
    ? {
        summary: { value: pendingSteps, label: "next steps left" },
        requirements: { value: analysis.summary.unclearCount, label: "unclear" },
        questions: { value: openQuestionCount, label: "to ask" },
      }
    : {};

  const commands: CommandItem[] = [
    {
      id: "cmd-new-proj",
      label: "Create or switch project",
      category: "Projects",
      onSelect: () => setShowProjectModal(true),
    },
    ...NAV_ORDER.filter((id) => id === "request" || hasAnalysis).map((id) => ({
      id: `cmd-nav-${id}`,
      label: `Go to ${SECTION_LABELS[id]}`,
      category: "Go to",
      onSelect: () => go(id),
    })),
    { id: "cmd-history", label: "Open history", category: "Go to", onSelect: () => setShowHistory(true) },
    ...(analysis?.requirements.map((r) => ({
      id: `cmd-req-${r.id}`,
      label: r.title,
      category: "Requirements",
      keywords: r.description,
      onSelect: () => openRequirements("all", r.id),
    })) ?? []),
  ];

  const intro: Record<Exclude<WorkspaceSection, "request">, { title: string; text: string }> = {
    summary: {
      title: "Summary",
      text: "Where this project stands and what to do next, most important first.",
    },
    requirements: {
      title: "Requirements",
      text: "Everything the client asked for, with their own words as proof. Unclear items need an answer before you quote.",
    },
    questions: {
      title: "Questions for the client",
      text: "Send these, then record the answers. Each answer can update the requirement it settles.",
    },
    deliver: {
      title: "Brief & export",
      text: "Check the brief, plan the build, then share it with the client for sign-off.",
    },
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-[var(--radius-control)] focus:bg-surface focus:px-3 focus:py-2 focus:text-ink focus:shadow-overlay"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-rule bg-surface/95 backdrop-blur-sm">
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link href="/" aria-label="BriefReady home" className="shrink-0 rounded-[var(--radius-control)]">
              <Wordmark className="text-[19px]" />
            </Link>
            <span className="text-rule-strong" aria-hidden="true">
              /
            </span>
            <button
              type="button"
              onClick={() => setShowProjectModal(true)}
              aria-label={`Switch project. Current project: ${activeProject.name}`}
              className="inline-flex min-w-0 items-center gap-1.5 rounded-[var(--radius-control)] px-2 py-1.5 text-[14px] font-semibold text-ink hover:bg-sunk"
            >
              <FolderKanban className="h-4 w-4 shrink-0 text-graphite" aria-hidden="true" />
              <span className="max-w-[140px] truncate sm:max-w-[280px]">{activeProject.name}</span>
            </button>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <SaveIndicator
              saveState={saveState}
              signedIn={userId !== null}
              syncStatus={sync.status}
              localOnly={sync.localOnly.includes(activeProject.id)}
              onMoveToAccount={() => sync.moveToAccount(activeProject.id)}
              onRetry={() => void sync.syncNow()}
            />
            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              aria-label="Search the workspace"
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 text-[13px] font-medium text-graphite hover:bg-sunk hover:text-ink md:border md:border-rule-strong"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden items-center gap-0.5 rounded border border-rule px-1 font-sans text-[12px] md:inline-flex">
                <Command className="h-2.5 w-2.5" aria-hidden="true" />K
              </kbd>
            </button>
            {activeProject.shareToken && hasAnalysis && (
              <button
                type="button"
                onClick={() => openClientReview()}
                aria-label={
                  activeAttention > 0
                    ? `Client review: ${activeAttention} item${activeAttention === 1 ? " needs" : "s need"} your attention`
                    : "Client review"
                }
                className={cn(
                  "relative inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 text-[13px] font-medium hover:bg-sunk",
                  activeAttention > 0 ? "text-ink" : "text-graphite hover:text-ink"
                )}
              >
                {activeAttention > 0 ? (
                  <BellRing className="h-4 w-4 text-unclear" aria-hidden="true" />
                ) : (
                  <Bell className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden md:inline">Client</span>
                {activeAttention > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0.5 right-0.5 min-w-[17px] rounded-full bg-unclear px-1 text-center text-[10px] leading-[17px] font-bold tabular-nums text-surface md:static md:ml-0.5"
                  >
                    {activeAttention}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 text-[13px] font-medium text-graphite hover:bg-sunk hover:text-ink"
              aria-label="Open history"
            >
              <History className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">History</span>
            </button>
            <ThemeSwitcher compact />
            <AccountMenu account={account} onSignOut={() => setSigningOut(true)} />
          </div>
        </div>
        {sync.importOffer && (
          <div className="flex flex-col gap-2 border-t border-rule bg-action-soft/60 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-[14px] text-ink">
              Move the {sync.importOffer.count === 1 ? "project" : `${sync.importOffer.count} projects`} in this browser to
              your account? {sync.importOffer.count === 1 ? "It" : "They"} will open on any device you sign in on.
            </p>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" onClick={() => void sync.acceptImport()}>
                Move to account
              </Button>
              <Button size="sm" variant="quiet" onClick={sync.declineImport}>
                Not now
              </Button>
            </div>
          </div>
        )}
        {account.status === "guest" && hasAnalysis && !nudgeDismissed && (
          <div className="flex items-center justify-between gap-3 border-t border-rule px-4 py-2 sm:px-6">
            <p className="text-[13px] text-graphite">
              Your projects are saved in this browser only.{" "}
              <Link href="/signup?next=/workspace" className="font-semibold text-action hover:underline">
                Create a free account
              </Link>{" "}
              to keep them on every device.
            </p>
            <button
              type="button"
              onClick={dismissNudge}
              aria-label="Dismiss"
              className="shrink-0 rounded-[var(--radius-control)] p-1 text-graphite hover:bg-sunk hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </header>

      <div className="flex flex-1">
        <aside
          aria-label="Workspace"
          className="sticky top-[57px] hidden h-[calc(100vh-57px)] w-60 shrink-0 flex-col border-r border-rule bg-surface p-3 md:flex"
        >
          <nav aria-label="Sections" className="flex-1">
            <ol className="space-y-0.5">
              {NAV_ORDER.map((id) => {
                const Icon = NAV_ICONS[id];
                const active = section === id;
                const locked = id !== "request" && !hasAnalysis;
                const badge = badges[id];
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => go(id)}
                      disabled={locked}
                      aria-current={active ? "page" : undefined}
                      title={locked ? "Analyze a request first" : undefined}
                      className={cn(
                        "relative flex w-full items-center justify-between gap-2 rounded-[var(--radius-control)] px-3 py-2.5 text-[15px] font-medium transition-colors",
                        active
                          ? "bg-sunk text-ink before:absolute before:top-2 before:bottom-2 before:left-0 before:w-[3px] before:rounded-full before:bg-ink"
                          : locked
                            ? "cursor-not-allowed text-graphite/55"
                            : "text-graphite hover:bg-sunk hover:text-ink"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {SECTION_LABELS[id]}
                      </span>
                      {locked ? (
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : badge && badge.value > 0 ? (
                        <span className="rounded-full bg-paper px-2 py-0.5 text-[12px] font-semibold tabular-nums text-ink ring-1 ring-rule">
                          {badge.value}
                          <span className="sr-only"> {badge.label}</span>
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ol>
            {!hasAnalysis && (
              <p className="mt-4 px-3 text-[13px] leading-relaxed text-graphite">
                Analyze a client request to unlock the other sections.
              </p>
            )}
          </nav>

          <div className="space-y-2 border-t border-rule pt-3">
            <button
              type="button"
              onClick={() => {
                const created = createEmptyProject();
                setProjects((prev) => [created, ...prev]);
                setActiveProjectId(created.id);
                setError(null);
                setSection("request");
              }}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-rule-strong bg-surface px-3 text-[14px] font-semibold text-ink hover:bg-sunk"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New project
            </button>
          </div>
        </aside>

        <main id="workspace-main" className="min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-6 md:pb-16 lg:px-10 lg:pt-8">
          <div key={`${activeProject.id}-${section}`} className="ws-enter mx-auto max-w-5xl">
            {section !== "request" && analysis && (
              <SectionIntro title={intro[section].title}>{intro[section].text}</SectionIntro>
            )}

            {section === "request" && (
              <div className="mx-auto max-w-3xl space-y-4">
                {analysis && !isLoading && (
                  <div className="flex flex-col gap-2 rounded-[var(--radius-panel)] border border-rule bg-surface px-4 py-3 text-[14px] sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-graphite">
                      This request was analyzed. Analyzing again replaces the requirements, questions and answers.
                    </p>
                    <button
                      type="button"
                      onClick={() => go("summary")}
                      className="shrink-0 self-start font-semibold text-action hover:underline sm:self-auto"
                    >
                      Back to summary
                    </button>
                  </div>
                )}
                <RequestInput
                  value={activeProject.requestText}
                  onChange={(val) => updateActiveProject((p) => ({ ...p, requestText: val }))}
                  onAnalyze={handleAnalyze}
                  onLoadSample={() => {
                    updateActiveProject((p) => ({ ...p, requestText: SAMPLE_BAKERY_REQUEST }));
                    setError(null);
                  }}
                  onClear={() => updateActiveProject((p) => ({ ...p, requestText: "" }))}
                  isLoading={isLoading}
                  error={error}
                />
                <details className="group rounded-[var(--radius-panel)] px-1 text-[14px] text-graphite">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-[var(--radius-control)] px-1 py-1 hover:text-ink">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    How your data is handled
                  </summary>
                  <p className="fade-in mt-2 max-w-[68ch] px-1 leading-relaxed">
                    Projects are saved in this browser only. When you analyze a request or use the assistant, the text
                    is sent over HTTPS to the configured AI provider. Without one, a rule-based analyzer runs on the
                    server and nothing goes to an AI provider. A client review link stores only the shared snapshot,
                    under a link that can&apos;t be guessed.
                  </p>
                </details>
              </div>
            )}

            {section === "summary" && analysis && activeProject.shareToken && (
              <div className="mb-6">
                <ClientReviewPanel
                  project={activeProject}
                  checking={reviewCheck.checking}
                  error={reviewCheck.error}
                  canAlert={alertPermission === "default"}
                  onCheck={() => void syncClientReview(activeProject.id, { manual: true })}
                  onOpenQuestions={openQuestions}
                  onEnableAlerts={() => void enableAlerts()}
                  onOpenRequirement={(id) => openRequirements("all", id)}
                  onMarkHandled={(id) => {
                    updateActiveProject((p) => markChangeHandled(p, id));
                    showFeedback("success", "Marked handled.");
                  }}
                  onMarkAllHandled={() => {
                    updateActiveProject(markAllChangesHandled);
                    setClientAlert(null);
                    showFeedback("success", "All client changes marked handled.");
                  }}
                />
              </div>
            )}

            {section === "summary" && analysis && (
              <ProjectSummary
                analysis={analysis}
                questionStates={activeProject.questionStates}
                doneActionIds={activeProject.doneActionIds ?? []}
                onToggleAction={(id) =>
                  updateActiveProject((p) => {
                    const done = p.doneActionIds ?? [];
                    return {
                      ...p,
                      doneActionIds: done.includes(id) ? done.filter((x) => x !== id) : [...done, id],
                    };
                  })
                }
                onRecordDecision={(text, actionId) => {
                  updateActiveProject((p) => ({
                    ...recordDecision(p, text),
                    doneActionIds: [...new Set([...(p.doneActionIds ?? []), actionId])],
                  }));
                  showFeedback("success", "Decision added to the brief.");
                }}
                onOpenQuestions={openQuestions}
                onOpenRequirements={(f) => openRequirements(f)}
                onNavigate={go}
              />
            )}

            {section === "requirements" && analysis && (
              <RequirementsReview
                analysis={analysis}
                questionStates={activeProject.questionStates}
                filter={reqFilter}
                onFilterChange={setReqFilter}
                focusId={focusReqId}
                handledNeedIds={activeProject.handledNeedIds ?? []}
                clientDecisions={activeProject.clientReview?.decisions ?? {}}
                onMarkChangeHandled={(id) => {
                  updateActiveProject((p) => markChangeHandled(p, id));
                  showFeedback("success", "Marked handled.");
                }}
                onUpdate={(id, patch) => {
                  updateActiveProject((p) => updateRequirement(p, id, patch));
                  showFeedback(
                    "success",
                    patch.status ? `Marked ${patch.status}.` : "Requirement updated."
                  );
                }}
                onDelete={(id) => {
                  updateActiveProject((p) => deleteRequirement(p, id));
                  showFeedback("success", "Requirement removed.");
                }}
                onAdd={(input) => {
                  updateActiveProject((p) => addRequirement(p, input));
                  showFeedback("success", `Added "${input.title.trim()}".`);
                }}
                onAskAboutNeed={(need) => {
                  updateActiveProject((p) => ({
                    ...addQuestionFromNeed(p, need),
                    handledNeedIds: [...(p.handledNeedIds ?? []), need.id],
                  }));
                  showFeedback("success", "Added to your questions.");
                }}
                onAddNeed={(need) => {
                  updateActiveProject((p) => ({
                    ...addRequirement(p, {
                      title: need.title,
                      description: need.why,
                      reason: "Suggested by BriefReady. The client hasn't asked for it yet.",
                    }),
                    handledNeedIds: [...(p.handledNeedIds ?? []), need.id],
                  }));
                  showFeedback("success", `Added "${need.title}" as unclear.`);
                }}
                onOpenQuestions={openQuestions}
              />
            )}

            {section === "questions" && analysis && (
              <ClientQuestions
                questions={analysis.clarificationQuestions}
                requirements={analysis.requirements}
                questionStates={activeProject.questionStates}
                highlightIds={highlightQuestionIds}
                emailComposer={
                  <EmailComposerTab
                    analysis={analysis}
                    brief={activeProject.editableBrief ?? analysis.brief}
                    onFeedback={showFeedback}
                  />
                }
                onAnswer={(qId, answer) => {
                  updateActiveProject((p) => answerQuestion(p, qId, answer));
                  showFeedback("success", "Answer saved.");
                }}
                onSetStatus={(qId, status) =>
                  updateActiveProject((p) => {
                    const prev: QuestionStateRecord = p.questionStates[qId] ?? {
                      questionId: qId,
                      status: "open",
                      answer: "",
                    };
                    return {
                      ...p,
                      questionStates: { ...p.questionStates, [qId]: { ...prev, status } },
                    };
                  })
                }
                onApproveProposal={handleApproveProposal}
                onUseClientAnswer={(qId) => {
                  updateActiveProject((p) => acceptClientAnswer(p, qId));
                  showFeedback("success", "Using the client's answer.");
                }}
                onKeepOwnAnswer={(qId) => updateActiveProject((p) => keepOwnAnswer(p, qId))}
                onRejectProposal={(qId) =>
                  updateActiveProject((p) => {
                    const qState = p.questionStates[qId];
                    if (!qState?.proposedUpdate) return p;
                    return {
                      ...p,
                      questionStates: {
                        ...p.questionStates,
                        [qId]: { ...qState, proposedUpdate: { ...qState.proposedUpdate, status: "rejected" } },
                      },
                    };
                  })
                }
                onOpenRequirement={(id) => openRequirements("all", id)}
                onFeedback={showFeedback}
              />
            )}

            {section === "deliver" && analysis && (
              <DeliverSection
                brief={
                  activeProject.editableBrief ? (
                    <ProjectBriefTab
                      brief={activeProject.editableBrief}
                      analysisMode={analysis.analysisMode}
                      onChange={(nextBrief) =>
                        updateActiveProject((p) => {
                          // The brief's title is the project's name everywhere: project list, exports,
                          // file names and the client review page.
                          const nextTitle = nextBrief.projectTitle.value.trim();
                          const titleChanged = nextTitle && nextTitle !== p.editableBrief?.projectTitle.value.trim();
                          return { ...p, editableBrief: nextBrief, ...(titleChanged ? { name: nextTitle.slice(0, 200) } : {}) };
                        })
                      }
                      onFeedback={showFeedback}
                    />
                  ) : (
                    <p className="text-[15px] text-graphite">Analyze the request to create a brief.</p>
                  )
                }
                checklist={
                  <AdvancedChecklistPanel
                    tasks={activeProject.checklistTasks}
                    requirements={analysis.requirements}
                    onChangeTasks={(nextTasks: AdvancedChecklistTask[]) =>
                      updateActiveProject((p) => ({ ...p, checklistTasks: nextTasks }))
                    }
                  />
                }
                share={
                  <ExportShareTab
                    project={activeProject}
                    onUpdateDevPrep={(userStories: UserStoryItem[], testCases: TestCaseItem[]) =>
                      updateActiveProject((p) => ({ ...p, userStories, testCases }))
                    }
                    onUpdateShareToken={(token, ownerKey) =>
                      updateActiveProject((p) => ({
                        ...p,
                        shareToken: token,
                        shareOwnerKey: ownerKey ?? p.shareOwnerKey,
                        // A new share starts a new round of review.
                        status: p.status === "draft" || p.status === "changes_requested" ? "awaiting_review" : p.status,
                        clientReview: p.clientReview ? { ...p.clientReview, overallChangesHandled: true } : p.clientReview,
                      }))
                    }
                    onRevokeShare={() =>
                      updateActiveProject((p) => ({ ...p, shareToken: undefined, shareOwnerKey: undefined }))
                    }
                    checkingReview={reviewCheck.checking}
                    onCheckReview={() => void syncClientReview(activeProject.id, { manual: true })}
                  />
                }
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile: the five sections as a fixed tab bar */}
      <nav
        aria-label="Sections"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-rule bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
      >
        {NAV_ORDER.map((id) => {
          const Icon = NAV_ICONS[id];
          const active = section === id;
          const locked = id !== "request" && !hasAnalysis;
          const badge = badges[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => go(id)}
              disabled={locked}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-0.5 text-[11px] leading-tight font-medium transition-colors",
                active ? "text-ink" : locked ? "text-graphite/45" : "text-graphite"
              )}
            >
              {active && <span className="absolute inset-x-3 top-0 h-[2px] rounded-full bg-ink" aria-hidden="true" />}
              <span className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {badge && badge.value > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[18px] rounded-full bg-ink px-1 text-center text-[10px] leading-[18px] font-semibold tabular-nums text-paper">
                    {badge.value}
                    <span className="sr-only"> {badge.label}</span>
                  </span>
                )}
              </span>
              <span className="max-w-full truncate">{id === "deliver" ? "Export" : SECTION_LABELS[id]}</span>
            </button>
          );
        })}
      </nav>

      {toast && (
        <div
          key={toast.key}
          role="status"
          aria-live="polite"
          className="toast-in fixed bottom-[88px] left-1/2 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2.5 rounded-[var(--radius-control)] bg-ink px-4 py-3 text-[14px] font-medium text-paper shadow-overlay md:bottom-6"
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-confirmed-fill" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-missing-fill" aria-hidden="true" />
          )}
          {toast.message}
        </div>
      )}

      {clientAlert && (
        <ClientChangeAlert
          alert={clientAlert}
          showProjectName={clientAlert.projectId !== activeProject.id}
          onReview={() => {
            openClientReview(clientAlert.projectId);
            setClientAlert(null);
          }}
          onDismiss={() => setClientAlert(null)}
        />
      )}

      <FloatingAssistant
        key={activeProject.id}
        project={activeProject}
        analysis={analysis}
        onApply={applyAssistantAction}
        onHistoryChange={(history) => updateActiveProject((p) => ({ ...p, voiceHistory: history }))}
        raised
      />

      <HistoryDrawer open={showHistory} onClose={closeHistory}>
        <ChangeHistoryTab
          project={activeProject}
          onCreateSnapshot={(label) => {
            updateActiveProject((p) => ({ ...p, versions: [createSnapshot(p, label), ...p.versions] }));
            showFeedback("success", `Saved snapshot "${label}".`);
          }}
        />
      </HistoryDrawer>

      <CommandPalette open={showCommandPalette} onClose={() => setShowCommandPalette(false)} commands={commands} />

      <SignOutDialog open={signingOut} onClose={() => setSigningOut(false)} onSignedOut={handleSignedOut} />

      <ProjectDashboardModal
        open={showProjectModal}
        onClose={() => setShowProjectModal(false)}
        projects={projects}
        activeProjectId={activeProject.id}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          setError(null);
          const target = projects.find((p) => p.id === id);
          setSection(target?.analysis ? "summary" : "request");
          setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, lastAccessedAt: new Date().toISOString() } : p)));
        }}
        onCreateProject={(name, desc) => {
          const created = createEmptyProject(name, desc);
          setProjects((prev) => [created, ...prev]);
          setActiveProjectId(created.id);
          setSection("request");
        }}
        onRenameProject={(id, name) => setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p)))}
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
              setSection(next[0].analysis ? "summary" : "request");
            }
            return next;
          });
        }}
      />
    </div>
  );
}
