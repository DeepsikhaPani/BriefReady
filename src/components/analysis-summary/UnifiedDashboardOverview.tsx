"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Edit3,
  HelpCircle,
  ListTree,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import {
  CompletenessBreakdown,
  ProjectStatus,
  QuestionStateRecord,
  WorkspaceProject,
} from "@/types/project";
import { ClarificationQuestion, RequirementItem } from "@/types/analysis";

export type OverviewDrilldown =
  | null
  | "all"
  | "confirmed"
  | "unclear"
  | "missing"
  | "high_questions";

interface UnifiedDashboardOverviewProps {
  project: WorkspaceProject;
  completeness: CompletenessBreakdown;
  isAnalyzing: boolean;
  onRetryAnalysis: () => void;
  onChangeStatus: (status: ProjectStatus) => void;
  onNavigateSection: (
    section:
      | "analysis"
      | "requirements"
      | "questions"
      | "checklist"
      | "assistant"
      | "history"
      | "export"
  ) => void;
  onUpdateRequirement: (
    reqId: string,
    patch: Partial<RequirementItem>
  ) => void;
  onAnswerQuestion: (q: ClarificationQuestion, answer: string) => void;
  onSelectEvidence: (
    evidence: string | null,
    label: string,
    verified: boolean
  ) => void;
}

export function UnifiedDashboardOverview({
  project,
  completeness,
  isAnalyzing,
  onRetryAnalysis,
  onChangeStatus,
  onNavigateSection,
  onUpdateRequirement,
  onAnswerQuestion,
  onSelectEvidence,
}: UnifiedDashboardOverviewProps) {
  const [drilldown, setDrilldown] = useState<OverviewDrilldown>(null);
  const [editingReqId, setEditingReqId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [quickAnswers, setQuickAnswers] = useState<Record<string, string>>({});

  const analysis = project.analysis;
  const requirements = analysis?.requirements ?? [];
  const confirmedReqs = requirements.filter((r) => r.status === "confirmed");
  const unclearReqs = requirements.filter((r) => r.status === "unclear");
  const missingInfos = analysis?.missingInformation ?? [];
  const highPriorityQuestions = (analysis?.clarificationQuestions ?? []).filter(
    (q) => q.priority === "high"
  );

  const completedChecklist = project.checklistTasks.filter(
    (t) => t.completed || t.status === "completed"
  ).length;
  const totalChecklist = project.checklistTasks.length;

  const groupedMissing = useMemo(() => {
    const groups = new Map<string, typeof missingInfos>();
    for (const item of missingInfos) {
      const cat = item.field || "General";
      const list = groups.get(cat) ?? [];
      list.push(item);
      groups.set(cat, list);
    }
    return Array.from(groups.entries());
  }, [missingInfos]);

  const totalReqsForRing = Math.max(requirements.length, 1);
  const confirmedPct = Math.round(
    (confirmedReqs.length / totalReqsForRing) * 100
  );
  const unclearPct = Math.round((unclearReqs.length / totalReqsForRing) * 100);
  const missingPct = Math.max(0, 100 - confirmedPct - unclearPct);

  return (
    <div className="space-y-6">
      {/* A. Project Header */}
      <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-[#0d1c2e] dark:text-white">
                {project.name}
              </h1>
              {analysis && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    analysis.analysisMode === "ai"
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {analysis.analysisMode === "ai"
                    ? "AI Analysis Completed"
                    : "Provisional Fallback Analysis"}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm text-[#434655] dark:text-slate-300">
              {project.description}
            </p>
            <p className="mt-2 text-xs text-[#64748b] dark:text-slate-400">
              Last updated: {new Date(project.updatedAt).toLocaleString()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Project status"
              value={project.status}
              onChange={(e) => onChangeStatus(e.target.value as ProjectStatus)}
              className="rounded-full border border-[#c3c6d7] bg-[#f8f9ff] px-3.5 py-2 text-xs font-semibold text-[#0d1c2e] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="draft">Draft</option>
              <option value="awaiting_review">Awaiting Review</option>
              <option value="approved">Approved</option>
              <option value="changes_requested">Changes Requested</option>
            </select>

            <button
              type="button"
              onClick={() =>
                onNavigateSection(analysis ? "questions" : "analysis")
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0d1c2e] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1e293b] dark:bg-[#2563eb] dark:hover:bg-[#1d4ed8]"
            >
              <span>
                {analysis ? "Review Open Questions" : "Analyze Request"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Clean Provisional / Fallback Notice with Retry */}
        {analysis && analysis.analysisMode === "fallback" && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Provisional Analysis:</strong> Full AI analysis was
                temporarily unavailable, so offline requirement extraction was
                used. Your original request is preserved.
              </span>
            </div>
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={onRetryAnalysis}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${isAnalyzing ? "animate-spin" : ""}`}
              />
              Retry AI Analysis
            </button>
          </div>
        )}
      </section>

      {/* B. Clickable KPI Cards (Cognify-inspired colorful icon badges) */}
      <section aria-label="Project metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          {
            id: "all" as const,
            label: "Total Requirements",
            value: requirements.length,
            sub: "Click to inspect all",
            icon: ListTree,
            badgeBg: "bg-blue-500 text-white",
            ring: "hover:border-blue-400",
          },
          {
            id: "confirmed" as const,
            label: "Confirmed",
            value: confirmedReqs.length,
            sub: "Evidence-verified",
            icon: CheckCircle2,
            badgeBg: "bg-emerald-500 text-white",
            ring: "hover:border-emerald-400",
          },
          {
            id: "unclear" as const,
            label: "Unclear",
            value: unclearReqs.length,
            sub: "Needs clarification",
            icon: AlertTriangle,
            badgeBg: "bg-amber-500 text-white",
            ring: "hover:border-amber-400",
          },
          {
            id: "missing" as const,
            label: "Missing Decisions",
            value: missingInfos.length,
            sub: "Gaps to resolve",
            icon: ShieldAlert,
            badgeBg: "bg-rose-500 text-white",
            ring: "hover:border-rose-400",
          },
          {
            id: "high_questions" as const,
            label: "High-Priority Qs",
            value: highPriorityQuestions.length,
            sub: "Direct answers",
            icon: HelpCircle,
            badgeBg: "bg-violet-600 text-white",
            ring: "hover:border-violet-400",
          },
        ].map((card) => {
          const Icon = card.icon;
          const active = drilldown === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setDrilldown(active ? null : card.id)}
              aria-expanded={active}
              className={`group rounded-3xl border bg-white p-4 text-left shadow-xs transition-all dark:bg-slate-900 ${
                active
                  ? "border-[#2563eb] ring-2 ring-[#2563eb]/20 dark:border-blue-500"
                  : `border-[#e2e8f0] dark:border-slate-800 ${card.ring}`
              }`}
            >
              <div className="flex items-center justify-between">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full shadow-xs ${card.badgeBg}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#e2e8f0] text-[#64748b] transition group-hover:bg-[#eff4ff] group-hover:text-[#2563eb] dark:border-slate-700 dark:text-slate-400">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-bold tabular-nums text-[#0d1c2e] dark:text-white">
                {card.value}
              </div>
              <div className="text-xs font-semibold text-[#0d1c2e] dark:text-slate-200">
                {card.label}
              </div>
              <div className="mt-0.5 text-[11px] text-[#64748b] dark:text-slate-400">
                {card.sub}
              </div>
            </button>
          );
        })}
      </section>

      {/* C. Interactive Drill-Down Detail Panel */}
      {drilldown && (
        <section
          aria-label="Filtered detail view"
          className="rounded-3xl border border-[#2563eb]/40 bg-white p-6 shadow-sm dark:border-blue-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-[#0d1c2e] dark:text-white">
                {drilldown === "all" &&
                  `All Extracted Requirements (${requirements.length})`}
                {drilldown === "confirmed" &&
                  `Confirmed Requirements (${confirmedReqs.length})`}
                {drilldown === "unclear" &&
                  `Unclear Requirements Breakdown (${unclearReqs.length})`}
                {drilldown === "missing" &&
                  `Missing Decisions by Category (${missingInfos.length})`}
                {drilldown === "high_questions" &&
                  `High-Priority Questions (${highPriorityQuestions.length})`}
              </h2>
              <p className="text-xs text-[#434655] dark:text-slate-400">
                {drilldown === "unclear" &&
                  "Every unclear item shows what is already known, what is missing, why it matters, and the suggested clarification question."}
                {drilldown === "missing" &&
                  "Unresolved decisions organized by category with impact and direct clarification questions."}
                {drilldown === "confirmed" &&
                  "Backed by exact client quotes. You can edit descriptions while preserving original evidence."}
                {drilldown === "high_questions" &&
                  "Answer high-priority questions directly here to update your project context."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrilldown(null)}
              aria-label="Close detail panel"
              className="rounded-full border border-[#e2e8f0] p-1.5 text-[#64748b] hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 1. UNCLEAR REQUIREMENTS (Full 11-point breakdown) */}
          {drilldown === "unclear" && (
            <div className="mt-4 space-y-4">
              {unclearReqs.length === 0 ? (
                <p className="text-sm text-[#434655] dark:text-slate-400">
                  No unclear requirements — all extracted requirements are
                  confirmed!
                </p>
              ) : (
                unclearReqs.map((req) => {
                  const relatedQ = (
                    analysis?.clarificationQuestions ?? []
                  ).find(
                    (q) =>
                      q.impactArea.toLowerCase() ===
                        req.category.toLowerCase() ||
                      q.sourceType === "unclear_requirement"
                  );
                  return (
                    <div
                      key={req.id}
                      className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5 text-xs dark:border-amber-900/70 dark:bg-amber-950/20"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-amber-800 dark:text-amber-300">
                            {req.id}
                          </span>
                          <h3 className="text-sm font-bold text-[#0d1c2e] dark:text-white">
                            {req.title}
                          </h3>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#434655] dark:bg-slate-800 dark:text-slate-300">
                            {req.category}
                          </span>
                        </div>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                          {req.priority} · Awaiting Clarification
                        </span>
                      </div>

                      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                        <div>
                          <span className="font-semibold text-[#0d1c2e] dark:text-slate-200">
                            Original client text:
                          </span>{" "}
                          <span className="italic text-[#434655] dark:text-slate-300">
                            {req.evidence
                              ? `"${req.evidence}"`
                              : "No exact quote matched"}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-[#0d1c2e] dark:text-slate-200">
                            Available information:
                          </span>{" "}
                          <span className="text-[#434655] dark:text-slate-300">
                            {req.description}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-[#0d1c2e] dark:text-slate-200">
                            Unclear / Why insufficient:
                          </span>{" "}
                          <span className="text-[#434655] dark:text-slate-300">
                            {req.reason ||
                              "Implementation criteria or constraints are not yet specified."}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-[#2563eb] dark:text-blue-400">
                            Suggested question:
                          </span>{" "}
                          <span className="text-[#0d1c2e] dark:text-slate-200">
                            {relatedQ?.question ??
                              `What specific behavior, constraints, and acceptance criteria are expected for "${req.title}"?`}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {req.evidence && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectEvidence(
                                req.evidence,
                                req.title,
                                req.evidenceVerified
                              );
                              onNavigateSection("requirements");
                            }}
                            className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-950 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200"
                          >
                            Highlight Source Text
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigateSection("questions")}
                          className="rounded-lg bg-[#2563eb] px-2.5 py-1 font-semibold text-white hover:bg-[#1d4ed8]"
                        >
                          Answer in Questions
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 2. MISSING DECISIONS */}
          {drilldown === "missing" && (
            <div className="mt-4 space-y-4">
              {groupedMissing.length === 0 ? (
                <p className="text-sm text-[#434655] dark:text-slate-400">
                  No missing decisions identified.
                </p>
              ) : (
                groupedMissing.map(([category, items]) => (
                  <div key={category} className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748b] dark:text-slate-400">
                      {category}
                    </h3>
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 text-xs dark:border-rose-900/70 dark:bg-rose-950/20"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#0d1c2e] dark:text-white">
                            {item.field}
                          </span>
                          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-rose-800">
                            {item.priority} Priority
                          </span>
                        </div>
                        <p className="mt-1.5 text-[#434655] dark:text-slate-300">
                          <strong>Why decision is necessary:</strong>{" "}
                          {item.reason}
                        </p>
                        <p className="mt-1 text-[#2563eb] dark:text-blue-400">
                          <strong>Recommended question:</strong>{" "}
                          {item.question}
                        </p>
                      </div>
                    ))}
                  </div>
                ))
              )}
            </div>
          )}

          {/* 3. CONFIRMED OR ALL REQUIREMENTS */}
          {(drilldown === "confirmed" || drilldown === "all") && (
            <div className="mt-4 space-y-3">
              {(drilldown === "confirmed" ? confirmedReqs : requirements).map(
                (req) => (
                  <div
                    key={req.id}
                    className="rounded-2xl border border-[#e2e8f0] p-4 text-xs dark:border-slate-800"
                  >
                    {editingReqId === req.id ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full rounded-lg border border-[#c3c6d7] px-3 py-1.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                        <textarea
                          rows={2}
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          className="w-full rounded-lg border border-[#c3c6d7] p-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateRequirement(req.id, {
                                title: editTitle.trim() || req.title,
                                description: editDesc.trim() || req.description,
                              });
                              setEditingReqId(null);
                            }}
                            className="rounded-lg bg-[#2563eb] px-3 py-1 font-semibold text-white"
                          >
                            Save Changes
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingReqId(null)}
                            className="rounded-lg border border-[#c3c6d7] px-3 py-1"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold text-[#64748b]">
                              {req.id}
                            </span>
                            <span className="text-sm font-bold text-[#0d1c2e] dark:text-white">
                              {req.title}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                req.status === "confirmed"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-800"
                              }`}
                            >
                              {req.status}
                            </span>
                          </div>
                          <p className="mt-1 text-[#434655] dark:text-slate-300">
                            {req.description}
                          </p>
                          {req.evidence && (
                            <p className="mt-1 italic text-[#2563eb] dark:text-blue-400">
                              Supporting quote: &ldquo;{req.evidence}&rdquo;
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReqId(req.id);
                            setEditTitle(req.title);
                            setEditDesc(req.description);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] px-2.5 py-1 font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          )}

          {/* 4. HIGH-PRIORITY QUESTIONS */}
          {drilldown === "high_questions" && (
            <div className="mt-4 space-y-3">
              {highPriorityQuestions.map((q) => {
                const state: QuestionStateRecord | undefined =
                  project.questionStates[q.id];
                const draft = quickAnswers[q.id] ?? state?.answer ?? "";
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-violet-200 bg-violet-50/40 p-4 text-xs dark:border-violet-900/60 dark:bg-violet-950/20"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0d1c2e] dark:text-white">
                        {q.question}
                      </span>
                      <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold uppercase text-violet-900">
                        {state?.status ?? "open"}
                      </span>
                    </div>
                    <p className="mt-1 text-[#434655] dark:text-slate-300">
                      {q.whyItMatters}
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) =>
                          setQuickAnswers((prev) => ({
                            ...prev,
                            [q.id]: e.target.value,
                          }))
                        }
                        placeholder="Type answer..."
                        className="flex-1 rounded-lg border border-[#c3c6d7] bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={!draft.trim()}
                        onClick={() => onAnswerQuestion(q, draft.trim())}
                        className="rounded-lg bg-[#2563eb] px-3 py-1.5 font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-40"
                      >
                        Save Answer
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* D. Cognify-Inspired Analytics, Attention Required & Recent Activity */}
      <section className="grid gap-5 lg:grid-cols-3">
        {/* Project Status Donut + Progress Bars */}
        <div className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0d1c2e] dark:text-white">
              Requirements Completeness
            </h2>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-[#2563eb] dark:bg-blue-950 dark:text-blue-300">
              {completeness.overallPercentage}%
            </span>
          </div>

          <div className="mt-4 flex items-center justify-center">
            <div className="relative flex h-36 w-36 items-center justify-center">
              <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  className="stroke-slate-100 dark:stroke-slate-800"
                  strokeWidth="3.2"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="3.2"
                  strokeDasharray={`${confirmedPct} 100`}
                  strokeLinecap="round"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="3.2"
                  strokeDasharray={`${unclearPct} 100`}
                  strokeDashoffset={-confirmedPct}
                />
              </svg>
              <div className="absolute text-center">
                <div className="text-2xl font-bold text-[#0d1c2e] dark:text-white">
                  {requirements.length}
                </div>
                <div className="text-[11px] text-[#64748b] dark:text-slate-400">
                  requirements
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2 text-xs">
            <div>
              <div className="flex justify-between font-medium">
                <span className="text-emerald-700 dark:text-emerald-400">
                  Confirmed
                </span>
                <span>{confirmedPct}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${confirmedPct}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-medium">
                <span className="text-amber-700 dark:text-amber-400">
                  Unclear
                </span>
                <span>{unclearPct}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-amber-500"
                  style={{ width: `${unclearPct}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-medium">
                <span className="text-blue-700 dark:text-blue-400">
                  Checklist Tasks
                </span>
                <span>
                  {completedChecklist}/{totalChecklist}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-[#2563eb]"
                  style={{
                    width: `${
                      totalChecklist === 0
                        ? 0
                        : Math.round((completedChecklist / totalChecklist) * 100)
                    }%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Attention Required & Next Steps */}
        <div className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-[#0d1c2e] dark:text-white">
            Attention Required &amp; Next Steps
          </h2>
          <div className="mt-3 space-y-2.5 text-xs">
            {unclearReqs.length > 0 && (
              <button
                type="button"
                onClick={() => setDrilldown("unclear")}
                className="flex w-full items-center justify-between rounded-2xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-left font-medium text-amber-950 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <span>
                  {unclearReqs.length} unclear requirement(s) need details
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            {missingInfos.length > 0 && (
              <button
                type="button"
                onClick={() => setDrilldown("missing")}
                className="flex w-full items-center justify-between rounded-2xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-left font-medium text-rose-950 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <span>
                  {missingInfos.length} missing decision(s) to confirm
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            {highPriorityQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigateSection("questions")}
                className="flex w-full items-center justify-between rounded-2xl border border-violet-200 bg-violet-50/70 px-3.5 py-2.5 text-left font-medium text-violet-950 hover:bg-violet-100 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-200"
              >
                <span>
                  Answer {highPriorityQuestions.length} high-priority question(s)
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateSection("export")}
              className="flex w-full items-center justify-between rounded-2xl border border-[#e2e8f0] bg-[#f8f9ff] px-3.5 py-2.5 text-left font-medium text-[#0d1c2e] hover:border-[#2563eb] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <span>Generate SRS, User Stories &amp; Client Review Link</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0d1c2e] dark:text-white">
              Recent Activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigateSection("history")}
              className="text-xs font-semibold text-[#2563eb] hover:underline"
            >
              View All
            </button>
          </div>
          <div className="mt-3 space-y-2.5">
            {project.changeHistory.slice(0, 4).map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-2.5 rounded-2xl bg-[#f8f9ff] p-3 text-xs dark:bg-slate-800/50"
              >
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-[#0d1c2e] dark:text-white">
                    {entry.entityLabel}
                  </div>
                  <div className="truncate text-[11px] text-[#434655] dark:text-slate-400">
                    {entry.updatedValue ?? entry.action}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
