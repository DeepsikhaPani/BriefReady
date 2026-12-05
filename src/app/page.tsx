"use client";

import { useRef, useState } from "react";
import {
  FileCheck2,
  RotateCcw,
  Copy,
  LayoutDashboard,
  ListTree,
  HelpCircle,
  FileText,
  CheckSquare,
  CheckCircle2,
  AlertCircle,
  Mic,
  Mail,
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
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Top Navigation */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                BriefReady
              </span>
              <p className="text-xs text-slate-500">
                Project Brief Analysis &amp; Requirements Clarification
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {analysis && (
              <button
                type="button"
                onClick={handleCopyCompleteAnalysis}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                Copy Complete Analysis
              </button>
            )}
            {(analysis || requestText.length > 0) && (
              <button
                type="button"
                onClick={handleNewAnalysis}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                New Analysis
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium shadow-lg ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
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
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {!analysis || !editableBrief ? (
          <div className="space-y-8">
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
            <div className="mx-auto max-w-4xl">
              <VoiceAssistantPanel
                currentAnalysis={null}
                onAnalysisUpdated={(updated) => {
                  handleVoiceAnalysisUpdate(updated);
                  setActiveTab("voice");
                }}
              />
            </div>
          </div>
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
                  className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs"
                >
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition ${
                          isActive
                            ? "bg-blue-600 text-white shadow-xs"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{tab.label}</span>
                        {typeof tab.badge === "number" && (
                          <span
                            className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                              isActive
                                ? "bg-blue-500 text-white"
                                : "bg-slate-100 text-slate-600"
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
      </main>
    </div>
  );
}
