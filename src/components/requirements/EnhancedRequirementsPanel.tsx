"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CopyCheck,
  GitBranch,
  Lightbulb,
  ShieldAlert,
  Table2,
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
      <div className="rounded-2xl border border-dashed border-rule-strong bg-surface p-10 text-center">
        <p className="text-sm font-medium text-graphite">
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
      {/* Completeness, with the factors behind the score */}
      <section className="rounded-xl border border-rule bg-surface p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          <h2 className="text-[16px] font-semibold text-ink">
            Completeness <span className="tabular-nums text-graphite">{completeness.overallPercentage}%</span>
          </h2>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-graphite">
            <span><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-confirmed" aria-hidden="true" />{completeness.confirmedCount} confirmed</span>
            <span><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-unclear" aria-hidden="true" />{completeness.unclearCount} unclear</span>
            <span><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-missing" aria-hidden="true" />{completeness.missingCount} missing</span>
            <span>{completeness.unresolvedQuestionsCount} open questions</span>
          </p>
        </div>
        <p className="mt-1 max-w-[70ch] text-[13px] text-graphite">{completeness.methodologyNote}</p>
        <dl className="mt-4 grid gap-x-6 gap-y-3 border-t border-rule pt-4 sm:grid-cols-2 2xl:grid-cols-4">
          {completeness.factors.map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="flex items-baseline justify-between gap-3 text-[14px] font-medium text-ink">
                <span>{f.label}</span>
                <span className="shrink-0 tabular-nums text-graphite">
                  {f.score}/{f.maxScore}
                </span>
              </dt>
              <dd className="mt-0.5 text-[13px] text-graphite">{f.detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-rule bg-surface p-1.5">
        {[
          {
            id: "matrix" as const,
            label: "Engineering matrix",
            icon: Table2,
            count: analysis.requirements.length,
          },
          {
            id: "missing_ambiguities" as const,
            label: "Missing and unclear",
            icon: AlertTriangle,
            count:
              analysis.missingInformation.length + analysis.ambiguities.length,
          },
          {
            id: "evidence_cards" as const,
            label: "By category",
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
            label: "Assumptions",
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
                  ? "bg-action text-action-ink"
                  : "text-graphite hover:bg-sunk"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[12px] tabular-nums ${
                    active
                      ? "bg-action-ink/20 text-action-ink"
                      : "bg-sunk text-graphite"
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
        <div className="rounded-2xl border border-unclear/35 bg-unclear-wash p-4 text-xs text-unclear">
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
              className="rounded-lg bg-missing px-3 py-1.5 font-semibold text-action-ink hover:bg-missing"
            >
              Confirm removal
            </button>
            <button
              type="button"
              onClick={() => setImpactTarget(null)}
              className="rounded-lg border border-unclear/35 bg-surface px-3 py-1.5 font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {subView === "missing_ambiguities" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-rule bg-surface p-5">
            <h3 className="text-sm font-bold text-ink">
              Missing Project Details ({analysis.missingInformation.length})
            </h3>
            <p className="mt-0.5 text-xs text-graphite">
              Essential gaps identified in the client request that need
              clarification.
            </p>
            <div className="mt-3 space-y-2.5">
              {analysis.missingInformation.length === 0 ? (
                <p className="text-xs text-graphite">
                  No critical missing details detected.
                </p>
              ) : (
                analysis.missingInformation.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-unclear/35 bg-unclear-wash/60 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-ink">
                        {m.field}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${
                          m.priority === "high"
                            ? "bg-missing-wash text-missing"
                            : "bg-unclear-wash text-unclear"
                        }`}
                      >
                        {m.priority === "high" ? "Blocking" : m.priority}
                      </span>
                    </div>
                    <p className="mt-1 text-graphite">
                      {m.reason}
                    </p>
                    <p className="mt-1 font-medium text-action">
                      Ask: {m.question}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-rule bg-surface p-5">
            <h3 className="text-sm font-bold text-ink">
              Ambiguous Statements ({analysis.ambiguities.length})
            </h3>
            <p className="mt-0.5 text-xs text-graphite">
              Vague terms lacking measurable criteria. Click to highlight source
              text.
            </p>
            <div className="mt-3 space-y-2.5">
              {analysis.ambiguities.length === 0 ? (
                <p className="text-xs text-graphite">
                  No ambiguous wording detected.
                </p>
              ) : (
                analysis.ambiguities.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-action bg-action-soft/60 p-3 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSelectEvidence(a.phrase, a.phrase, a.phraseVerified)
                      }
                      className="font-bold text-action hover:underline"
                    >
                      &ldquo;{a.phrase}&rdquo;
                    </button>
                    <p className="mt-1 text-graphite">
                      {a.issue}
                    </p>
                    <p className="mt-1 text-ink">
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
                className="rounded-2xl border border-rule bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-graphite">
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
                        className="text-left text-sm font-bold text-ink hover:text-action"
                      >
                        {req.title}
                      </button>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${
                          req.status === "confirmed"
                            ? "bg-confirmed-wash text-confirmed"
                            : req.status === "unclear"
                            ? "bg-unclear-wash text-unclear"
                            : "bg-missing-wash text-missing"
                        }`}
                      >
                        {req.status}
                      </span>
                      {meta && (
                        <span className="rounded-full bg-action-soft px-2 py-0.5 text-[12px] font-medium text-action">
                          {meta.epistemicLabel.replace(/_/g, " ")}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-graphite">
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
                        className="group mt-2 block border-l-2 border-rule-strong pl-3 text-left font-serif-display text-[15px] leading-relaxed text-ink hover:border-action"
                      >
                        <span className="sr-only">Show in the request: </span>
                        <span className="group-hover:underline group-hover:decoration-action/50">&ldquo;{req.evidence}&rdquo;</span>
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
                      className="rounded-lg border border-rule-strong bg-surface px-2 py-1 text-xs"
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
                        className="rounded-lg border border-rule-strong bg-surface px-2 py-1 text-xs"
                      >
                        {Object.entries(MOSCOW_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <span
                        className={`text-[12px] font-medium ${
                          meta?.moscowConfirmedByUser
                            ? "text-confirmed"
                            : "text-unclear"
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
                      className="inline-flex items-center gap-1 rounded-lg border border-rule-strong px-2.5 py-1 text-xs font-medium text-ink hover:bg-sunk disabled:opacity-50"
                    >
                      {rewritingId === req.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Wand2 className="h-3 w-3 text-action" />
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
                      className="rounded-lg p-1.5 text-missing hover:bg-missing-wash"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Suggested Rewrite Preview */}
                {meta?.rewrittenSuggestion && !meta.rewrittenApproved && (
                  <div className="mt-3 rounded-xl border border-action bg-action-soft/70 p-3 text-xs">
                    <p className="font-semibold text-ink">
                      Suggested Testable Rewrite (Pending Approval):
                    </p>
                    <p className="mt-1 text-ink">
                      {meta.rewrittenSuggestion}
                    </p>
                    <p className="mt-1 text-[12px] text-action">
                      Original preserved: &ldquo;
                      {meta.originalStatement ?? req.description}&rdquo;
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onApplyRewrite(req.id, meta.rewrittenSuggestion!)
                        }
                        className="rounded-lg bg-action px-2.5 py-1 font-semibold text-action-ink hover:bg-action-hover"
                      >
                        Approve rewrite
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMeta(req.id, {
                            rewrittenSuggestion: undefined,
                          })
                        }
                        className="rounded-lg border border-action bg-surface px-2.5 py-1 font-medium text-ink"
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
                    className="w-full rounded-lg border border-transparent bg-sunk px-2.5 py-1.5 text-xs text-ink focus:border-rule-strong focus:bg-surface focus:outline-none"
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
            <div className="rounded-2xl border border-rule bg-surface p-8 text-center text-sm text-graphite">
              No conflicting client statements detected.
            </div>
          ) : (
            project.contradictions.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-rule bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-full bg-missing-wash px-2.5 py-0.5 text-[12px] font-semibold text-missing">
                    {c.resolutionStatus}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onResolveContradiction(c.id, "resolved")}
                      className="rounded-lg bg-confirmed px-2.5 py-1 text-xs font-medium text-action-ink"
                    >
                      Mark resolved
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveContradiction(c.id, "dismissed")}
                      className="rounded-lg border border-rule-strong px-2.5 py-1 text-xs font-medium text-graphite"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl bg-missing-wash/60 p-3 text-xs">
                    <p className="font-semibold text-missing">Statement A</p>
                    <p className="mt-1 text-missing">&ldquo;{c.statementA}&rdquo;</p>
                  </div>
                  <div className="rounded-xl bg-unclear-wash/60 p-3 text-xs">
                    <p className="font-semibold text-unclear">Statement B</p>
                    <p className="mt-1 text-unclear">&ldquo;{c.statementB}&rdquo;</p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-ink">
                  <strong>Inconsistency:</strong> {c.explanation}
                </p>
                <p className="mt-1 text-xs text-graphite">
                  <strong>Impact:</strong> {c.potentialImpact}
                </p>
                <p className="mt-1 text-xs text-action">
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
            <div className="rounded-2xl border border-rule bg-surface p-8 text-center text-sm text-graphite">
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
                  className="rounded-2xl border border-rule bg-surface p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">
                      {group.similarityReason}
                    </p>
                    <span className="rounded-full bg-sunk px-2.5 py-0.5 text-[12px] font-semibold text-graphite">
                      {group.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-rule p-3 text-xs"
                      >
                        <p className="font-bold text-ink">
                          {item.id}: {item.title}
                        </p>
                        <p className="mt-1 text-graphite">{item.description}</p>
                        <p className="mt-1 italic text-graphite">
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
                        className="rounded-lg bg-action px-3 py-1.5 text-xs font-semibold text-action-ink hover:bg-action-hover"
                      >
                        Merge (keep all evidence)
                      </button>
                      <button
                        type="button"
                        onClick={() => onHandleDuplicate(group, "kept_separate")}
                        className="rounded-lg border border-rule-strong px-3 py-1.5 text-xs font-medium text-ink"
                      >
                        Keep separate
                      </button>
                      <button
                        type="button"
                        onClick={() => onHandleDuplicate(group, "dismissed")}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-graphite"
                      >
                        Not a duplicate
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
          <div className="rounded-2xl border border-rule bg-surface p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Lightbulb className="h-4 w-4 text-unclear" />
              Unconfirmed Assumptions ({project.assumptions.length})
            </h3>
            <div className="mt-3 space-y-2.5">
              {project.assumptions.length === 0 ? (
                <p className="text-xs text-graphite">
                  All requirements are backed by verified client statements.
                </p>
              ) : (
                project.assumptions.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-rule p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-unclear-wash px-2 py-0.5 text-[12px] font-semibold text-unclear">
                        {a.classification.replace(/_/g, " ")}
                      </span>
                      {!a.confirmed ? (
                        <button
                          type="button"
                          onClick={() => onConfirmAssumption(a.id)}
                          className="text-xs font-semibold text-action hover:underline"
                        >
                          Mark client-confirmed
                        </button>
                      ) : (
                        <span className="text-[12px] font-semibold text-confirmed">
                          Confirmed
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 font-medium text-ink">
                      {a.statement}
                    </p>
                    <p className="mt-1 text-graphite">{a.rationale}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-rule bg-surface p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <GitBranch className="h-4 w-4 text-action" />
              Requirement Dependencies ({project.dependencies.length})
            </h3>
            <div className="mt-3 space-y-2.5">
              {project.dependencies.length === 0 ? (
                <p className="text-xs text-graphite">
                  No cross-requirement dependencies detected yet.
                </p>
              ) : (
                project.dependencies.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-rule bg-sunk p-3 text-xs"
                  >
                    <div className="font-mono text-[12px] font-semibold text-action">
                      {d.fromRequirementId} → {d.toRequirementId}
                    </div>
                    <p className="mt-1 text-ink">{d.relationship}</p>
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
            <div className="rounded-2xl border border-rule bg-surface p-8 text-center text-sm text-graphite">
              No major project risks flagged.
            </div>
          ) : (
            project.risks.map((risk) => (
              <div
                key={risk.id}
                className="rounded-2xl border border-rule bg-surface p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${
                        risk.severity === "critical"
                          ? "bg-missing-wash text-missing"
                          : risk.severity === "high"
                          ? "bg-unclear-wash text-unclear"
                          : "bg-action-soft text-action"
                      }`}
                    >
                      {risk.severity}
                    </span>
                    <h3 className="text-sm font-bold text-ink">
                      {risk.title}
                    </h3>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateRiskStatus(risk.id, "mitigated")}
                      className="rounded-lg bg-confirmed px-2.5 py-1 text-xs font-medium text-action-ink"
                    >
                      Mitigated
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateRiskStatus(risk.id, "accepted")}
                      className="rounded-lg border border-rule-strong px-2.5 py-1 text-xs font-medium text-graphite"
                    >
                      Accept
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-xs text-graphite">
                  {risk.explanation}
                </p>
                <p className="mt-1 text-xs text-action">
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
