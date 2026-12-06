"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CopyCheck,
  GitBranch,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  Wand2,
  Loader2,
  Trash2,
} from "lucide-react";
import { RequirementsTab } from "@/components/requirement-card/RequirementsTab";
import {
  CompletenessBreakdown,
  ContradictionItem,
  DuplicateGroup,
  EnhancedRequirementMeta,
  MoSCoWPriority,
  RequirementClassification,
  WorkspaceProject,
} from "@/types/project";
import {
  analyzeRequirementChangeImpact,
  ChangeImpactReport,
} from "@/lib/projects/store";

const CLASSIFICATIONS: RequirementClassification[] = [
  "Functional Requirements",
  "Non-Functional Requirements",
  "Business Requirements",
  "User Requirements",
  "Technical Constraints",
  "Design Requirements",
  "Security Requirements",
];

const MOSCOW_LABELS: Record<MoSCoWPriority, string> = {
  must_have: "Must Have",
  should_have: "Should Have",
  could_have: "Could Have",
  wont_have: "Won't Have (This Release)",
};

interface EnhancedRequirementsPanelProps {
  project: WorkspaceProject;
  completeness: CompletenessBreakdown;
  onSelectEvidence: (
    evidence: string | null,
    label: string,
    verified: boolean
  ) => void;
  onUpdateMeta: (
    requirementId: string,
    patch: Partial<EnhancedRequirementMeta>
  ) => void;
  onApplyRewrite: (requirementId: string, newDescription: string) => void;
  onResolveContradiction: (
    id: string,
    status: ContradictionItem["resolutionStatus"],
    note?: string
  ) => void;
  onHandleDuplicate: (
    group: DuplicateGroup,
    action: "merged" | "kept_separate" | "dismissed"
  ) => void;
  onConfirmAssumption: (id: string) => void;
  onUpdateRiskStatus: (
    id: string,
    status: "open" | "mitigated" | "accepted"
  ) => void;
  onDeleteRequirement: (requirementId: string) => void;
}

type SubView =
  | "matrix"
  | "missing_ambiguities"
  | "evidence_cards"
  | "contradictions"
  | "duplicates"
  | "assumptions_deps"
  | "risks";

export function EnhancedRequirementsPanel({
  project,
  completeness,
  onSelectEvidence,
  onUpdateMeta,
  onApplyRewrite,
  onResolveContradiction,
  onHandleDuplicate,
  onConfirmAssumption,
  onUpdateRiskStatus,
  onDeleteRequirement,
}: EnhancedRequirementsPanelProps) {
  const [subView, setSubView] = useState<SubView>("matrix");
  const [rewritingId, setRewritingId] = useState<string | null>(null);
  const [impactTarget, setImpactTarget] = useState<ChangeImpactReport | null>(
    null
  );

  const analysis = project.analysis;
  if (!analysis) {
    return (
      <div className="rounded-2xl border border-dashed border-[#c3c6d7] bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
        <p className="text-sm font-medium text-[#434655] dark:text-slate-300">
          Run a client request analysis first to inspect requirements,
          contradictions, duplicates, dependencies, and risks.
        </p>
      </div>
    );
  }

  const handleRequestRewrite = async (reqId: string) => {
    const req = analysis.requirements.find((r) => r.id === reqId);
    if (!req) return;
    setRewritingId(reqId);
    try {
      const res = await fetch("/api/requirements/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: req.title,
          description: req.description,
          originalStatement: req.evidence ?? undefined,
          category: req.category,
        }),
      });
      const json = await res.json();
      if (res.ok && json.suggestion) {
        onUpdateMeta(reqId, {
          rewrittenSuggestion: json.suggestion,
          rewrittenApproved: false,
          originalStatement: req.evidence ?? req.description,
        });
      }
    } finally {
      setRewritingId(null);
    }
  };

  const openConflicts = project.contradictions.filter(
    (c) => c.resolutionStatus === "open"
  ).length;
  const pendingDuplicates = project.duplicateGroups.filter(
    (d) => d.status === "pending"
  ).length;
  const openRisks = project.risks.filter((r) => r.status === "open").length;

  return (
    <div className="space-y-5">
      {/* Explainable Completeness Banner */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#0d1c2e] dark:text-white">
              Explainable Requirements Completeness:{" "}
              <span className="text-[#2563eb]">
                {completeness.overallPercentage}%
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-[#434655] dark:text-slate-400">
              {completeness.methodologyNote}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
              Confirmed: {completeness.confirmedCount}
            </span>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
              Unclear: {completeness.unclearCount}
            </span>
            <span className="rounded-full bg-rose-50 px-2.5 py-1 font-medium text-rose-700">
              Missing: {completeness.missingCount}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              Open Questions: {completeness.unresolvedQuestionsCount}
            </span>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-4">
          {completeness.factors.map((f) => (
            <div
              key={f.label}
              className="rounded-xl border border-[#e2e8f0] bg-[#f8f9ff] p-2.5 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-[#0d1c2e] dark:text-white">
                <span>{f.label}</span>
                <span className="tabular-nums text-[#2563eb]">
                  {f.score}/{f.maxScore}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#434655] dark:text-slate-400">
                {f.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#e2e8f0] bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          {
            id: "matrix" as const,
            label: "Engineering Matrix",
            icon: Sparkles,
            count: analysis.requirements.length,
          },
          {
            id: "missing_ambiguities" as const,
            label: "Missing & Ambiguities",
            icon: AlertTriangle,
            count:
              analysis.missingInformation.length + analysis.ambiguities.length,
          },
          {
            id: "evidence_cards" as const,
            label: "Category Cards",
            icon: CheckCircle2,
          },
          {
            id: "contradictions" as const,
            label: "Contradictions",
            icon: AlertTriangle,
            count: openConflicts,
          },
          {
            id: "duplicates" as const,
            label: "Duplicates",
            icon: CopyCheck,
            count: pendingDuplicates,
          },
          {
            id: "assumptions_deps" as const,
            label: "Assumptions & Deps",
            icon: GitBranch,
            count: project.assumptions.length + project.dependencies.length,
          },
          {
            id: "risks" as const,
            label: "Risks",
            icon: ShieldAlert,
            count: openRisks,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-[#2563eb] text-white"
                  : "text-[#434655] hover:bg-[#eff4ff] dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Change Impact Confirmation Banner */}
      {impactTarget && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <p className="font-bold">
            Change Impact Analysis: Deleting &ldquo;{impactTarget.requirementTitle}&rdquo;
          </p>
          <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
            <li>
              Affected clarification questions:{" "}
              {impactTarget.affectedQuestions.length}
            </li>
            <li>
              Affected checklist tasks: {impactTarget.affectedTasks.length}
            </li>
            <li>
              Affected user stories: {impactTarget.affectedStories.length}
            </li>
            <li>
              Affected test cases: {impactTarget.affectedTestCases.length}
            </li>
            <li>
              Dependent requirements:{" "}
              {impactTarget.dependentRequirements.length}
            </li>
          </ul>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                onDeleteRequirement(impactTarget.requirementId);
                setImpactTarget(null);
              }}
              className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700"
            >
              Confirm Remove Requirement
            </button>
            <button
              type="button"
              onClick={() => setImpactTarget(null)}
              className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {subView === "missing_ambiguities" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-[#0d1c2e] dark:text-white">
              Missing Project Details ({analysis.missingInformation.length})
            </h3>
            <p className="mt-0.5 text-xs text-[#434655] dark:text-slate-400">
              Essential gaps identified in the client request that need
              clarification.
            </p>
            <div className="mt-3 space-y-2.5">
              {analysis.missingInformation.length === 0 ? (
                <p className="text-xs text-[#64748b]">
                  No critical missing details detected.
                </p>
              ) : (
                analysis.missingInformation.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/30"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0d1c2e] dark:text-white">
                        {m.field}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          m.priority === "high"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {m.priority === "high" ? "Blocking" : m.priority}
                      </span>
                    </div>
                    <p className="mt-1 text-[#434655] dark:text-slate-300">
                      {m.reason}
                    </p>
                    <p className="mt-1 font-medium text-[#2563eb] dark:text-blue-400">
                      Ask: {m.question}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-[#0d1c2e] dark:text-white">
              Ambiguous Statements ({analysis.ambiguities.length})
            </h3>
            <p className="mt-0.5 text-xs text-[#434655] dark:text-slate-400">
              Vague terms lacking measurable criteria. Click to highlight source
              text.
            </p>
            <div className="mt-3 space-y-2.5">
              {analysis.ambiguities.length === 0 ? (
                <p className="text-xs text-[#64748b]">
                  No ambiguous wording detected.
                </p>
              ) : (
                analysis.ambiguities.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-violet-200 bg-violet-50/60 p-3 text-xs dark:border-violet-900 dark:bg-violet-950/30"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSelectEvidence(a.phrase, a.phrase, a.phraseVerified)
                      }
                      className="font-bold text-violet-900 hover:underline dark:text-violet-300"
                    >
                      &ldquo;{a.phrase}&rdquo;
                    </button>
                    <p className="mt-1 text-[#434655] dark:text-slate-300">
                      {a.issue}
                    </p>
                    <p className="mt-1 text-[#0d1c2e] dark:text-slate-200">
                      <strong>Clarification:</strong> {a.clarification}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {subView === "evidence_cards" && (
        <RequirementsTab
          requirements={analysis.requirements}
          onSelectEvidence={onSelectEvidence}
        />
      )}

      {subView === "matrix" && (
        <div className="space-y-3">
          {analysis.requirements.map((req) => {
            const meta = project.requirementMeta[req.id];
            return (
              <div
                key={req.id}
                className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#64748b]">
                        {req.id}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onSelectEvidence(
                            req.evidence,
                            req.title,
                            req.evidenceVerified
                          )
                        }
                        className="text-left text-sm font-bold text-[#0d1c2e] hover:text-[#2563eb] dark:text-white"
                      >
                        {req.title}
                      </button>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          req.status === "confirmed"
                            ? "bg-emerald-50 text-emerald-700"
                            : req.status === "unclear"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {req.status}
                      </span>
                      {meta && (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                          {meta.epistemicLabel.replace(/_/g, " ")}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#434655] dark:text-slate-300">
                      {req.description}
                    </p>
                    {req.evidence && (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectEvidence(
                            req.evidence,
                            req.title,
                            req.evidenceVerified
                          )
                        }
                        className="mt-1.5 text-left text-xs italic text-[#2563eb] hover:underline"
                      >
                        Source evidence: &ldquo;{req.evidence}&rdquo;
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Category for ${req.title}`}
                      value={meta?.classification ?? "Functional Requirements"}
                      onChange={(e) =>
                        onUpdateMeta(req.id, {
                          classification: e.target
                            .value as RequirementClassification,
                        })
                      }
                      className="rounded-lg border border-[#c3c6d7] bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {CLASSIFICATIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1">
                      <select
                        aria-label={`MoSCoW priority for ${req.title}`}
                        value={meta?.moscow ?? "should_have"}
                        onChange={(e) =>
                          onUpdateMeta(req.id, {
                            moscow: e.target.value as MoSCoWPriority,
                            moscowConfirmedByUser: true,
                          })
                        }
                        className="rounded-lg border border-[#c3c6d7] bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {Object.entries(MOSCOW_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <span
                        className={`text-[10px] font-medium ${
                          meta?.moscowConfirmedByUser
                            ? "text-emerald-700"
                            : "text-amber-700"
                        }`}
                      >
                        {meta?.moscowConfirmedByUser
                          ? "Confirmed"
                          : "AI Suggested"}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={rewritingId === req.id}
                      onClick={() => handleRequestRewrite(req.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#c3c6d7] px-2.5 py-1 text-xs font-medium text-[#0d1c2e] hover:bg-[#eff4ff] disabled:opacity-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      {rewritingId === req.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Wand2 className="h-3 w-3 text-[#2563eb]" />
                      )}
                      Rewrite
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setImpactTarget(
                          analyzeRequirementChangeImpact(project, req.id)
                        )
                      }
                      aria-label={`Inspect impact and delete ${req.title}`}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Suggested Rewrite Preview */}
                {meta?.rewrittenSuggestion && !meta.rewrittenApproved && (
                  <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs">
                    <p className="font-semibold text-indigo-900">
                      Suggested Testable Rewrite (Pending Approval):
                    </p>
                    <p className="mt-1 text-indigo-950">
                      {meta.rewrittenSuggestion}
                    </p>
                    <p className="mt-1 text-[11px] text-indigo-700">
                      Original preserved: &ldquo;
                      {meta.originalStatement ?? req.description}&rdquo;
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onApplyRewrite(req.id, meta.rewrittenSuggestion!)
                        }
                        className="rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700"
                      >
                        Approve Rewrite
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMeta(req.id, {
                            rewrittenSuggestion: undefined,
                          })
                        }
                        className="rounded-lg border border-indigo-300 bg-white px-2.5 py-1 font-medium text-indigo-900"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}

                {/* Notes */}
                <div className="mt-2.5">
                  <input
                    type="text"
                    value={meta?.notes ?? ""}
                    onChange={(e) =>
                      onUpdateMeta(req.id, { notes: e.target.value })
                    }
                    placeholder="Add engineering or client notes for this requirement..."
                    className="w-full rounded-lg border border-transparent bg-[#f8f9ff] px-2.5 py-1.5 text-xs text-[#0d1c2e] focus:border-[#c3c6d7] focus:bg-white focus:outline-none dark:bg-slate-800/50 dark:text-slate-200"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subView === "contradictions" && (
        <div className="space-y-3">
          {project.contradictions.length === 0 ? (
            <div className="rounded-2xl border border-[#e2e8f0] bg-white p-8 text-center text-sm text-[#434655]">
              No conflicting client statements detected.
            </div>
          ) : (
            project.contradictions.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-rose-700">
                    {c.resolutionStatus}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onResolveContradiction(c.id, "resolved")}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Mark Resolved
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveContradiction(c.id, "dismissed")}
                      className="rounded-lg border border-[#c3c6d7] px-2.5 py-1 text-xs font-medium text-[#434655]"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl bg-rose-50/60 p-3 text-xs">
                    <p className="font-semibold text-rose-900">Statement A</p>
                    <p className="mt-1 text-rose-950">&ldquo;{c.statementA}&rdquo;</p>
                  </div>
                  <div className="rounded-xl bg-amber-50/60 p-3 text-xs">
                    <p className="font-semibold text-amber-900">Statement B</p>
                    <p className="mt-1 text-amber-950">&ldquo;{c.statementB}&rdquo;</p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#0d1c2e]">
                  <strong>Inconsistency:</strong> {c.explanation}
                </p>
                <p className="mt-1 text-xs text-[#434655]">
                  <strong>Impact:</strong> {c.potentialImpact}
                </p>
                <p className="mt-1 text-xs text-[#2563eb]">
                  <strong>Suggested Clarification:</strong>{" "}
                  {c.suggestedQuestion}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {subView === "duplicates" && (
        <div className="space-y-3">
          {project.duplicateGroups.length === 0 ? (
            <div className="rounded-2xl border border-[#e2e8f0] bg-white p-8 text-center text-sm text-[#434655]">
              No overlapping or duplicate requirements detected.
            </div>
          ) : (
            project.duplicateGroups.map((group) => {
              const items = analysis.requirements.filter((r) =>
                group.requirementIds.includes(r.id)
              );
              return (
                <div
                  key={group.id}
                  className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#0d1c2e]">
                      {group.similarityReason}
                    </p>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                      {group.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-[#e2e8f0] p-3 text-xs"
                      >
                        <p className="font-bold text-[#0d1c2e]">
                          {item.id}: {item.title}
                        </p>
                        <p className="mt-1 text-[#434655]">{item.description}</p>
                        <p className="mt-1 italic text-[#64748b]">
                          Evidence: {item.evidence ?? "None"}
                        </p>
                      </div>
                    ))}
                  </div>
                  {group.status === "pending" && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onHandleDuplicate(group, "merged")}
                        className="rounded-lg bg-[#2563eb] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
                      >
                        Merge (Preserve All Evidence)
                      </button>
                      <button
                        type="button"
                        onClick={() => onHandleDuplicate(group, "kept_separate")}
                        className="rounded-lg border border-[#c3c6d7] px-3 py-1.5 text-xs font-medium text-[#0d1c2e]"
                      >
                        Keep Separate
                      </button>
                      <button
                        type="button"
                        onClick={() => onHandleDuplicate(group, "dismissed")}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#64748b]"
                      >
                        Dismiss False Positive
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {subView === "assumptions_deps" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0d1c2e]">
              <Lightbulb className="h-4 w-4 text-amber-600" />
              Unconfirmed Assumptions ({project.assumptions.length})
            </h3>
            <div className="mt-3 space-y-2.5">
              {project.assumptions.length === 0 ? (
                <p className="text-xs text-[#434655]">
                  All requirements are backed by verified client statements.
                </p>
              ) : (
                project.assumptions.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-[#e2e8f0] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                        {a.classification.replace(/_/g, " ")}
                      </span>
                      {!a.confirmed ? (
                        <button
                          type="button"
                          onClick={() => onConfirmAssumption(a.id)}
                          className="text-xs font-semibold text-[#2563eb] hover:underline"
                        >
                          Mark Client-Confirmed
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-emerald-700">
                          Confirmed
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 font-medium text-[#0d1c2e]">
                      {a.statement}
                    </p>
                    <p className="mt-1 text-[#434655]">{a.rationale}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0d1c2e]">
              <GitBranch className="h-4 w-4 text-[#2563eb]" />
              Requirement Dependencies ({project.dependencies.length})
            </h3>
            <div className="mt-3 space-y-2.5">
              {project.dependencies.length === 0 ? (
                <p className="text-xs text-[#434655]">
                  No cross-requirement dependencies detected yet.
                </p>
              ) : (
                project.dependencies.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-[#e2e8f0] bg-[#f8f9ff] p-3 text-xs"
                  >
                    <div className="font-mono text-[11px] font-semibold text-[#2563eb]">
                      {d.fromRequirementId} → {d.toRequirementId}
                    </div>
                    <p className="mt-1 text-[#0d1c2e]">{d.relationship}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {subView === "risks" && (
        <div className="space-y-3">
          {project.risks.length === 0 ? (
            <div className="rounded-2xl border border-[#e2e8f0] bg-white p-8 text-center text-sm text-[#434655]">
              No major project risks flagged.
            </div>
          ) : (
            project.risks.map((risk) => (
              <div
                key={risk.id}
                className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        risk.severity === "critical"
                          ? "bg-rose-100 text-rose-800"
                          : risk.severity === "high"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {risk.severity}
                    </span>
                    <h3 className="text-sm font-bold text-[#0d1c2e]">
                      {risk.title}
                    </h3>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateRiskStatus(risk.id, "mitigated")}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Mitigated
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateRiskStatus(risk.id, "accepted")}
                      className="rounded-lg border border-[#c3c6d7] px-2.5 py-1 text-xs font-medium text-[#434655]"
                    >
                      Accept
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-xs text-[#434655]">
                  {risk.explanation}
                </p>
                <p className="mt-1 text-xs text-[#2563eb]">
                  <strong>Recommended clarification:</strong>{" "}
                  {risk.recommendedClarification}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
