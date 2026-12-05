"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  FileText,
  Sparkles,
  Copy,
  LayoutDashboard,
  ListTree,
  HelpCircle,
  CheckSquare,
  CheckCircle2,
  AlertCircle,
  Mic,
  Mail,
  History,
  MessageSquare,
  ArrowRight,
  ShieldCheck,
  ChevronDown,
  Trash2,
} from "lucide-react";
import {
  AnalysisResult,
  ConfirmedDeliverableItem,
  EditableProjectBrief,
} from "@/types/analysis";
import { SAMPLE_BAKERY_REQUEST } from "@/lib/sample-request";
import {
  copyToClipboard,
  formatCompleteAnalysisText,
} from "@/lib/utils/export";
import { RequestInput } from "@/components/request-input/RequestInput";
import { AnalysisSummary } from "@/components/analysis-summary/AnalysisSummary";
import { OverviewTab } from "@/components/analysis-summary/OverviewTab";
import { EvidencePanel } from "@/components/evidence-panel/EvidencePanel";
import { RequirementsTab } from "@/components/requirement-card/RequirementsTab";
import { QuestionsTab } from "@/components/clarification-questions/QuestionsTab";
import { ProjectBriefTab } from "@/components/project-brief-editor/ProjectBriefTab";
import { DeliverablesChecklistTab } from "@/components/deliverables-checklist/DeliverablesChecklistTab";
import { VoiceAssistantPanel } from "@/components/voice-assistant/VoiceAssistantPanel";
import { EmailComposerTab } from "@/components/email-composer/EmailComposerTab";

type WorkspaceTab =
  | "overview"
  | "requirements"
  | "questions"
  | "brief"
  | "checklist"
  | "voice"
  | "email";

interface LocalHistoryItem {
  id: string;
  savedAt: string;
  preview: string;
  analysis: AnalysisResult;
}

const HISTORY_STORAGE_KEY = "briefready_local_history_v1";

export default function HomePage() {
  const [requestText, setRequestText] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [editableBrief, setEditableBrief] =
    useState<EditableProjectBrief | null>(null);
  const [confirmedDeliverables, setConfirmedDeliverables] = useState<
    ConfirmedDeliverableItem[]
  >([]);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("overview");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFullPolicy, setShowFullPolicy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [historyItems, setHistoryItems] = useState<LocalHistoryItem[]>([]);

  // Evidence highlighting state
  const [activeEvidence, setActiveEvidence] = useState<string | null>(null);
  const [activeEvidenceLabel, setActiveEvidenceLabel] = useState<string | null>(
    null
  );
  const [noEvidenceMessage, setNoEvidenceMessage] = useState<string | null>(
    null
  );

  // Toast feedback state
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        setHistoryItems(JSON.parse(raw) as LocalHistoryItem[]);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const saveToLocalHistory = (result: AnalysisResult) => {
    try {
      const entry: LocalHistoryItem = {
        id: crypto.randomUUID(),
        savedAt: result.analyzedAt,
        preview: result.originalRequest.slice(0, 90).trim(),
        analysis: result,
      };
      setHistoryItems((prev) => {
        const next = [entry, ...prev].slice(0, 8);
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    } catch {
      // Ignore storage errors
    }
  };

  const clearLocalHistory = () => {
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setHistoryItems([]);
  };

  const showFeedback = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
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
        body: JSON.stringify({ requestText }),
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
      setAnalysis(result);
      setEditableBrief(result.brief);
      setConfirmedDeliverables(result.deliverables.confirmed);
      setActiveTab("overview");
      setActiveEvidence(null);
      setActiveEvidenceLabel(null);
      setNoEvidenceMessage(null);
      saveToLocalHistory(result);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setError(
        "Network error while contacting the analysis service. Please check your connection and retry."
      );
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  const handleNewAnalysis = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
    setAnalysis(null);
    setEditableBrief(null);
    setConfirmedDeliverables([]);
    setRequestText("");
    setError(null);
    setActiveEvidence(null);
    setActiveEvidenceLabel(null);
    setNoEvidenceMessage(null);
    setActiveTab("overview");
    setShowHistory(false);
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

  const handleCopyCompleteAnalysis = async () => {
    if (!analysis || !editableBrief) return;
    const text = formatCompleteAnalysisText(
      analysis,
      editableBrief,
      confirmedDeliverables,
      analysis.deliverables.needsClarification
    );
    const res = await copyToClipboard(text);
    if (res.ok) {
      showFeedback("success", "Complete analysis report copied to clipboard.");
    } else {
      showFeedback("error", res.error ?? "Failed to copy complete analysis.");
    }
  };

  const handleVoiceAnalysisUpdate = (updated: AnalysisResult) => {
    setAnalysis(updated);
    setEditableBrief(updated.brief);
    setConfirmedDeliverables(updated.deliverables.confirmed);
    setRequestText(updated.originalRequest);
  };

  const tabs: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    {
      id: "requirements",
      label: "Requirements",
      icon: ListTree,
      badge: analysis?.summary.totalRequirements,
    },
    {
      id: "questions",
      label: "Questions",
      icon: HelpCircle,
      badge: analysis?.clarificationQuestions.length,
    },
    { id: "brief", label: "Project Brief", icon: FileText },
    {
      id: "checklist",
      label: "Checklist",
      icon: CheckSquare,
      badge: confirmedDeliverables.length,
    },
    { id: "voice", label: "Voice", icon: Mic },
    { id: "email", label: "Email", icon: Mail },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9ff] text-[#0d1c2e]">
      {/* Sticky Glassmorphic Top Navigation */}
      <header className="sticky top-0 z-50 border-b border-[#c3c6d7]/50 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563eb] to-[#4b41e1] text-white shadow-sm transition-transform group-hover:scale-105">
              <FileText className="h-[18px] w-[18px]" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-lg font-bold tracking-tight text-[#0d1c2e] leading-none">
                BriefReady
              </span>
              <span className="mt-0.5 hidden text-xs font-medium text-[#434655] sm:inline-block">
                Project Brief Analysis &amp; Requirements Clarification
              </span>
            </div>
          </Link>

          <nav className="relative flex items-center gap-2 sm:gap-3">
            {analysis && (
              <button
                type="button"
                onClick={handleCopyCompleteAnalysis}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c3c6d7]/80 bg-white px-3 py-1.5 text-xs font-medium text-[#0d1c2e] transition-all duration-200 hover:bg-[#eff4ff] active:scale-95"
              >
                <Copy className="h-3.5 w-3.5 text-[#2563eb]" aria-hidden="true" />
                <span className="hidden sm:inline">Copy Complete Analysis</span>
                <span className="sm:hidden">Copy</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200 active:scale-95 ${
                showHistory
                  ? "bg-[#eff4ff] text-[#004ac6]"
                  : "text-[#434655] hover:bg-[#eff4ff] hover:text-[#0d1c2e]"
              }`}
            >
              <History className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">History</span>
              {historyItems.length > 0 && (
                <span className="tabular-nums rounded-full bg-[#dbe1ff] px-1.5 py-0.2 text-[10px] font-semibold text-[#004ac6]">
                  {historyItems.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleNewAnalysis}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#eff4ff] px-3.5 py-1.5 text-xs font-semibold text-[#004ac6] transition-all duration-200 hover:bg-[#dbe1ff]/70 active:scale-95"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Analysis</span>
            </button>

            {/* Browser-local Session History Popover */}
            {showHistory && (
              <div className="absolute top-full right-0 z-50 mt-2 w-80 rounded-2xl border border-[#c3c6d7]/70 bg-white p-3.5 shadow-[0_12px_32px_-8px_rgba(13,28,46,0.14)]">
                <div className="mb-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-display text-xs font-semibold text-[#0d1c2e]">
                      Recent Browser Sessions
                    </p>
                    <p className="text-[11px] text-[#434655]">
                      Saved locally in this browser only
                    </p>
                  </div>
                  {historyItems.length > 0 && (
                    <button
                      type="button"
                      onClick={clearLocalHistory}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      Clear
                    </button>
                  )}
                </div>

                {historyItems.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#434655]">
                    No recent analyses in this browser yet.
                  </p>
                ) : (
                  <div className="max-h-64 space-y-1.5 overflow-y-auto">
                    {historyItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setAnalysis(item.analysis);
                          setEditableBrief(item.analysis.brief);
                          setConfirmedDeliverables(
                            item.analysis.deliverables.confirmed
                          );
                          setRequestText(item.analysis.originalRequest);
                          setActiveTab("overview");
                          setShowHistory(false);
                        }}
                        className="w-full rounded-xl border border-[#c3c6d7]/50 bg-[#f8f9ff] p-2.5 text-left transition hover:border-[#2563eb]/40 hover:bg-[#eff4ff]"
                      >
                        <p className="line-clamp-2 text-xs font-medium text-[#0d1c2e]">
                          {item.preview}...
                        </p>
                        <p className="tabular-nums mt-1 text-[10px] text-[#434655]">
                          {new Date(item.savedAt).toLocaleString()}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </nav>
        </div>
      </header>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-lg backdrop-blur-md ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50/95 text-emerald-900"
              : "border-rose-200 bg-rose-50/95 text-rose-900"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Main Content */}
      <main className="relative flex-1 overflow-hidden">
        {/* Subtle Ambient Radial Gradient Background */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,_rgba(219,225,255,0.55),_#f8f9ff_60%,_transparent)]" />

        <div className="relative mx-auto w-full max-w-7xl px-4 pt-8 pb-14 sm:px-8">
          {!analysis || !editableBrief ? (
            <>
              {/* Compact Hero Section */}
              <section className="mx-auto mb-8 max-w-3xl text-center sm:mb-10 animate-fade-up">
                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#c3c6d7]/70 bg-white px-3.5 py-1.5 shadow-2xs">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#2563eb] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#2563eb]" />
                  </span>
                  <span className="text-xs font-semibold text-[#004ac6]">
                    AI-Powered Requirements Intelligence
                  </span>
                </div>

                <h1 className="font-display mb-3 text-[28px] leading-[36px] font-semibold tracking-[-0.025em] text-[#0d1c2e] sm:text-[36px] sm:leading-[44px]">
                  From vague ideas to{" "}
                  <span className="bg-gradient-to-r from-[#2563eb] via-[#4b41e1] to-[#6a1edb] bg-clip-text text-transparent">
                    crystal-clear project briefs.
                  </span>
                </h1>

                <p className="mx-auto mb-6 max-w-2xl text-sm leading-6 text-[#434655] sm:text-base">
                  Transform scattered client conversations into structured
                  requirements, actionable questions, and project-ready
                  checklists. Understand exactly what needs to be built before
                  development begins.
                </p>

                {/* Sleek Compact Visual Flow Indicator */}
                <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#c3c6d7]/60 bg-white/90 px-4 py-2 shadow-2xs sm:gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0d1c2e]">
                    <MessageSquare
                      className="h-3.5 w-3.5 text-[#004ac6]"
                      aria-hidden="true"
                    />
                    Client Request
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 text-[#737686]"
                    aria-hidden="true"
                  />
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#004ac6]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    AI Analysis
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 text-[#737686]"
                    aria-hidden="true"
                  />
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0d1c2e]">
                    <CheckSquare
                      className="h-3.5 w-3.5 text-[#4b41e1]"
                      aria-hidden="true"
                    />
                    Structured Brief
                  </span>
                </div>
              </section>

              {/* Workspace Grid: 12-Column Bento Split */}
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                <section className="lg:col-span-7 animate-fade-up-delay-1">
                  <RequestInput
                    value={requestText}
                    onChange={(val) => {
                      setRequestText(val);
                      if (error) setError(null);
                    }}
                    onAnalyze={handleAnalyze}
                    onLoadSample={() => {
                      setRequestText(SAMPLE_BAKERY_REQUEST);
                      setError(null);
                    }}
                    onClear={() => {
                      setRequestText("");
                      setError(null);
                    }}
                    isLoading={isLoading}
                    error={error}
                  />
                </section>

                <aside className="lg:col-span-5 animate-fade-up-delay-2">
                  <VoiceAssistantPanel
                    currentAnalysis={null}
                    onAnalysisUpdated={(updated) => {
                      handleVoiceAnalysisUpdate(updated);
                      setActiveTab("voice");
                    }}
                  />
                </aside>
              </div>

              {/* Compact Privacy & Trust Bar */}
              <section className="mt-6 animate-fade-up-delay-3">
                <div className="rounded-2xl border border-[#c3c6d7]/60 bg-white/90 px-4 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:px-5">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-2.5 sm:items-center">
                      <ShieldCheck
                        className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#004ac6] sm:mt-0"
                        aria-hidden="true"
                      />
                      <p className="text-[13px] text-[#434655]">
                        <span className="font-semibold text-[#0d1c2e]">
                          Privacy &amp; Data Handling:
                        </span>{" "}
                        No account required. Submitted requests are not stored in
                        a database or exposed in URLs.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowFullPolicy((prev) => !prev)}
                      className="inline-flex shrink-0 items-center gap-1 self-start text-xs font-medium text-[#004ac6] hover:underline sm:self-auto"
                    >
                      <span>
                        {showFullPolicy ? "Hide full policy" : "Read full policy"}
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-200 ${
                          showFullPolicy ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {showFullPolicy && (
                    <div className="mt-3 border-t border-[#c3c6d7]/50 pt-3 text-[13px] leading-relaxed text-[#434655]">
                      If an external AI provider is configured on the server,
                      your request text is sent to that provider solely to
                      generate the analysis; otherwise, BriefReady runs locally
                      in Heuristic Fallback Mode. Use{" "}
                      <span className="font-semibold text-[#0d1c2e]">Clear</span>{" "}
                      or{" "}
                      <span className="font-semibold text-[#0d1c2e]">
                        New Analysis
                      </span>{" "}
                      at any time to wipe the current session.
                    </div>
                  )}
                </div>
              </section>
            </>
          ) : (
            <div className="space-y-6">
              <AnalysisSummary analysis={analysis} />

              {/* Split-Screen Review Workspace (Desktop) / Stacked (Mobile) */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left: Original Request & Evidence Panel */}
                <div className="lg:col-span-5">
                  <EvidencePanel
                    originalRequest={analysis.originalRequest}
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

                {/* Right: Tabbed Workspace */}
                <div className="space-y-4 lg:col-span-7">
                  <nav
                    aria-label="Analysis workspace tabs"
                    className="flex flex-wrap gap-1 rounded-2xl border border-[#c3c6d7]/70 bg-white p-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
                  >
                    {tabs.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
                            isActive
                              ? "bg-gradient-to-r from-[#2563eb] to-[#4b41e1] text-white shadow-xs"
                              : "text-[#434655] hover:bg-[#eff4ff] hover:text-[#0d1c2e]"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{tab.label}</span>
                          {typeof tab.badge === "number" && (
                            <span
                              className={`tabular-nums rounded-full px-1.5 py-0.2 text-[10px] ${
                                isActive
                                  ? "bg-white/20 text-white"
                                  : "bg-[#eff4ff] text-[#004ac6]"
                              }`}
                            >
                              {tab.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </nav>

                  {activeTab === "overview" && (
                    <OverviewTab
                      analysis={analysis}
                      onSelectEvidence={handleSelectEvidence}
                    />
                  )}

                  {activeTab === "requirements" && (
                    <RequirementsTab
                      requirements={analysis.requirements}
                      onSelectEvidence={handleSelectEvidence}
                    />
                  )}

                  {activeTab === "questions" && (
                    <QuestionsTab
                      questions={analysis.clarificationQuestions}
                      onFeedback={showFeedback}
                    />
                  )}

                  {activeTab === "brief" && (
                    <ProjectBriefTab
                      brief={editableBrief}
                      analysisMode={analysis.analysisMode}
                      onChange={setEditableBrief}
                      onFeedback={showFeedback}
                    />
                  )}

                  {activeTab === "checklist" && (
                    <DeliverablesChecklistTab
                      confirmed={confirmedDeliverables}
                      needsClarification={analysis.deliverables.needsClarification}
                      onChangeConfirmed={setConfirmedDeliverables}
                      onFeedback={showFeedback}
                    />
                  )}

                  {activeTab === "voice" && (
                    <VoiceAssistantPanel
                      currentAnalysis={analysis}
                      onAnalysisUpdated={handleVoiceAnalysisUpdate}
                    />
                  )}

                  {activeTab === "email" && (
                    <EmailComposerTab
                      analysis={analysis}
                      brief={editableBrief}
                      onFeedback={showFeedback}
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
