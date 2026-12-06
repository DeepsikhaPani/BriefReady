"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronRight,
  Edit3,
  RefreshCw,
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
  const missingInfos = useMemo(() => analysis?.missingInformation ?? [], [analysis?.missingInformation]);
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

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-rule bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[22px] font-semibold tracking-[-0.01em] text-ink">
                {project.name}
              </h2>
              {analysis && (
                <span
                  className="inline-flex items-center rounded-md border border-rule-strong px-2 py-0.5 text-[12px] font-medium text-graphite"
                >
                  {analysis.analysisMode === "ai"
                    ? "Analyzed with AI"
                    : "Analyzed with rules (no AI)"}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm text-graphite">
              {project.description}
            </p>
            <p className="mt-2 text-xs text-graphite">
              Last updated: {new Date(project.updatedAt).toLocaleString()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Project status"
              value={project.status}
              onChange={(e) => onChangeStatus(e.target.value as ProjectStatus)}
              className="h-9 rounded-lg border border-rule-strong bg-surface px-3 text-[14px] font-medium text-ink"
            >
              <option value="draft">Draft</option>
              <option value="awaiting_review">Awaiting review</option>
              <option value="approved">Approved</option>
              <option value="changes_requested">Changes requested</option>
            </select>

            <button
              type="button"
              onClick={() =>
                onNavigateSection(analysis ? "questions" : "analysis")
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-action px-4 text-[14px] font-semibold text-action-ink transition-colors hover:bg-action-hover"
            >
              {analysis ? "Review open questions" : "Analyze request"}
            </button>
          </div>
        </div>

        {/* Clean Provisional / Fallback Notice with Retry */}
        {analysis && analysis.analysisMode === "fallback" && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-unclear/35 bg-unclear-wash px-4 py-3 text-[14px] text-ink">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-unclear" />
              <span>
                The AI provider wasn&apos;t available, so the rule-based analyzer
                ran instead. Results are a first pass; your request is unchanged.
              </span>
            </div>
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={onRetryAnalysis}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3 text-[13px] font-semibold text-ink hover:bg-sunk disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${isAnalyzing ? "animate-spin" : ""}`}
              />
              Retry with AI
            </button>
          </div>
        )}
      </section>

      <section
        aria-label="Requirement summary"
        className="grid grid-cols-2 overflow-hidden rounded-xl border border-rule bg-surface sm:grid-cols-3 lg:grid-cols-5"
      >
        {[
          { id: "all" as const, label: "Requirements", value: requirements.length, dot: "bg-ink" },
          { id: "confirmed" as const, label: "Confirmed", value: confirmedReqs.length, dot: "bg-confirmed" },
          { id: "unclear" as const, label: "Unclear", value: unclearReqs.length, dot: "bg-unclear" },
          { id: "missing" as const, label: "Missing decisions", value: missingInfos.length, dot: "bg-missing" },
          { id: "high_questions" as const, label: "High-priority questions", value: highPriorityQuestions.length, dot: "bg-action" },
        ].map((card) => {
          const active = drilldown === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setDrilldown(active ? null : card.id)}
              aria-expanded={active}
              className={`-mr-px -mb-px border-r border-b border-rule p-4 text-left transition-colors sm:p-5 ${
                active ? "bg-sunk shadow-[inset_0_-3px_0_var(--ink)]" : "hover:bg-sunk"
              }`}
            >
              <span className="block text-[30px] leading-none font-semibold tabular-nums text-ink">{card.value}</span>
              <span className="mt-2 flex items-center gap-2 text-[14px] text-graphite">
                <span className={`h-2 w-2 shrink-0 rounded-full ${card.dot}`} aria-hidden="true" />
                {card.label}
              </span>
            </button>
          );
        })}
      </section>

      {/* Drill-down for the selected summary figure */}
      {drilldown && (
        <section
          aria-label="Filtered detail view"
          className="rounded-xl border border-action/40 bg-surface p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-4">
            <div>
              <h2 className="text-base font-bold text-ink">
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
              <p className="text-xs text-graphite">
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
              className="rounded-full border border-rule p-1.5 text-graphite hover:bg-sunk"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 1. UNCLEAR REQUIREMENTS (Full 11-point breakdown) */}
          {drilldown === "unclear" && (
            <div className="mt-4 space-y-4">
              {unclearReqs.length === 0 ? (
                <p className="text-sm text-graphite">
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
                      className="rounded-2xl border border-unclear/35 bg-unclear-wash/40 p-5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-unclear">
                            {req.id}
                          </span>
                          <h3 className="text-sm font-bold text-ink">
                            {req.title}
                          </h3>
                          <span className="rounded-full bg-surface px-2 py-0.5 text-[12px] font-semibold text-graphite">
                            {req.category}
                          </span>
                        </div>
                        <span className="rounded-full bg-unclear-wash px-2.5 py-0.5 text-[12px] font-bold text-unclear">
                          {req.priority} · Awaiting Clarification
                        </span>
                      </div>

                      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                        <div>
                          <span className="font-semibold text-ink">
                            Original client text:
                          </span>{" "}
                          <span className="italic text-graphite">
                            {req.evidence
                              ? `"${req.evidence}"`
                              : "No exact quote matched"}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-ink">
                            Available information:
                          </span>{" "}
                          <span className="text-graphite">
                            {req.description}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-ink">
                            Unclear / Why insufficient:
                          </span>{" "}
                          <span className="text-graphite">
                            {req.reason ||
                              "Implementation criteria or constraints are not yet specified."}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-action">
                            Suggested question:
                          </span>{" "}
                          <span className="text-ink">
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
                            className="rounded-lg border border-unclear/35 bg-surface px-2.5 py-1 font-medium text-unclear hover:bg-unclear-wash"
                          >
                            Show in request
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigateSection("questions")}
                          className="rounded-lg bg-action px-2.5 py-1 font-semibold text-action-ink hover:bg-action-hover"
                        >
                          Answer in Questions tab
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
                <p className="text-sm text-graphite">
                  No missing decisions identified.
                </p>
              ) : (
                groupedMissing.map(([category, items]) => (
                  <div key={category} className="space-y-2.5">
                    <h3 className="text-xs font-bold text-graphite">
                      {category}
                    </h3>
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-missing/35 bg-missing-wash/40 p-4 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-ink">
                            {item.field}
                          </span>
                          <span className="rounded-full bg-missing-wash px-2.5 py-0.5 text-[12px] font-bold text-missing">
                            {item.priority} Priority
                          </span>
                        </div>
                        <p className="mt-1.5 text-graphite">
                          <strong>Why decision is necessary:</strong>{" "}
                          {item.reason}
                        </p>
                        <p className="mt-1 text-action">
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
                    className="rounded-2xl border border-rule p-4 text-xs"
                  >
                    {editingReqId === req.id ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full rounded-lg border border-rule-strong px-3 py-1.5 text-sm font-semibold"
                        />
                        <textarea
                          rows={2}
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          className="w-full rounded-lg border border-rule-strong p-2 text-xs"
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
                            className="rounded-lg bg-action px-3 py-1 font-semibold text-action-ink"
                          >
                            Save changes
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingReqId(null)}
                            className="rounded-lg border border-rule-strong px-3 py-1"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold text-graphite">
                              {req.id}
                            </span>
                            <span className="text-sm font-bold text-ink">
                              {req.title}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${
                                req.status === "confirmed"
                                  ? "bg-confirmed-wash text-confirmed"
                                  : "bg-unclear-wash text-unclear"
                              }`}
                            >
                              {req.status}
                            </span>
                          </div>
                          <p className="mt-1 text-graphite">
                            {req.description}
                          </p>
                          {req.evidence && (
                            <p className="mt-1 italic text-action">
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
                          className="inline-flex items-center gap-1 rounded-lg border border-rule px-2.5 py-1 font-medium hover:bg-sunk"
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
                    className="rounded-2xl border border-action bg-action-soft/40 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-ink">
                        {q.question}
                      </span>
                      <span className="rounded-full bg-action-soft px-2 py-0.5 text-[12px] font-bold text-action">
                        {state?.status ?? "open"}
                      </span>
                    </div>
                    <p className="mt-1 text-graphite">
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
                        className="flex-1 rounded-lg border border-rule-strong bg-surface px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={!draft.trim()}
                        onClick={() => onAnswerQuestion(q, draft.trim())}
                        className="rounded-lg bg-action px-3 py-1.5 font-semibold text-action-ink hover:bg-action-hover disabled:opacity-40"
                      >
                        Save answer
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Completeness, attention and activity */}
      <section className="grid gap-5 lg:grid-cols-3">
        {/* Project Status Donut + Progress Bars */}
        <div className="rounded-xl border border-rule bg-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">
              Completeness
            </h2>
            <span className="text-[15px] font-semibold text-ink tabular-nums">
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
                  className="stroke-rule"
                  strokeWidth="3.2"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  className="stroke-confirmed"
                  strokeWidth="3.2"
                  strokeDasharray={`${confirmedPct} 100`}
                  strokeLinecap="round"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  className="stroke-unclear"
                  strokeWidth="3.2"
                  strokeDasharray={`${unclearPct} 100`}
                  strokeDashoffset={-confirmedPct}
                />
              </svg>
              <div className="absolute text-center">
                <div className="text-2xl font-bold text-ink">
                  {requirements.length}
                </div>
                <div className="text-[12px] text-graphite">
                  requirements
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2 text-xs">
            <div>
              <div className="flex justify-between font-medium">
                <span className="text-confirmed">
                  Confirmed
                </span>
                <span>{confirmedPct}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-sunk">
                <div
                  className="h-full rounded-full bg-confirmed"
                  style={{ width: `${confirmedPct}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-medium">
                <span className="text-unclear">
                  Unclear
                </span>
                <span>{unclearPct}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-sunk">
                <div
                  className="h-full rounded-full bg-unclear"
                  style={{ width: `${unclearPct}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-medium">
                <span className="text-action">
                  Checklist tasks
                </span>
                <span>
                  {completedChecklist}/{totalChecklist}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-sunk">
                <div
                  className="h-full rounded-full bg-action"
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

        {/* Needs attention */}
        <div className="rounded-xl border border-rule bg-surface p-6">
          <h2 className="text-[15px] font-semibold text-ink">Needs attention</h2>
          <ul className="mt-3 divide-y divide-rule text-[14px]">
            {unclearReqs.length > 0 && (
              <li>
                <button
                  type="button"
                  onClick={() => setDrilldown("unclear")}
                  className="group flex w-full items-center gap-3 py-2.5 text-left text-ink"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-unclear" aria-hidden="true" />
                  <span className="flex-1 group-hover:underline">
                    {unclearReqs.length} unclear {unclearReqs.length === 1 ? "requirement needs" : "requirements need"} details
                  </span>
                  <ChevronRight className="h-4 w-4 text-graphite" aria-hidden="true" />
                </button>
              </li>
            )}
            {missingInfos.length > 0 && (
              <li>
                <button
                  type="button"
                  onClick={() => setDrilldown("missing")}
                  className="group flex w-full items-center gap-3 py-2.5 text-left text-ink"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-missing" aria-hidden="true" />
                  <span className="flex-1 group-hover:underline">
                    {missingInfos.length} missing {missingInfos.length === 1 ? "decision" : "decisions"} to confirm
                  </span>
                  <ChevronRight className="h-4 w-4 text-graphite" aria-hidden="true" />
                </button>
              </li>
            )}
            {highPriorityQuestions.length > 0 && (
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection("questions")}
                  className="group flex w-full items-center gap-3 py-2.5 text-left text-ink"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-action" aria-hidden="true" />
                  <span className="flex-1 group-hover:underline">
                    Answer {highPriorityQuestions.length} high-priority {highPriorityQuestions.length === 1 ? "question" : "questions"}
                  </span>
                  <ChevronRight className="h-4 w-4 text-graphite" aria-hidden="true" />
                </button>
              </li>
            )}
            <li>
              <button
                type="button"
                onClick={() => onNavigateSection("export")}
                className="group flex w-full items-center gap-3 py-2.5 text-left text-ink"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-rule-strong" aria-hidden="true" />
                <span className="flex-1 group-hover:underline">Export the brief or share it for review</span>
                <ChevronRight className="h-4 w-4 text-graphite" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </div>

        {/* Recent activity */}
        <div className="rounded-xl border border-rule bg-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Recent activity</h2>
            <button
              type="button"
              onClick={() => onNavigateSection("history")}
              className="text-[13px] font-semibold text-action hover:underline"
            >
              View all
            </button>
          </div>
          {project.changeHistory.length === 0 ? (
            <p className="mt-3 text-[14px] text-graphite">Changes you make will be listed here.</p>
          ) : (
            <ul className="mt-3 divide-y divide-rule">
              {project.changeHistory.slice(0, 4).map((entry) => (
                <li key={entry.id} className="py-2.5 text-[14px]">
                  <p className="truncate font-medium text-ink">{entry.entityLabel}</p>
                  <p className="truncate text-[13px] text-graphite">{entry.updatedValue ?? entry.action}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
