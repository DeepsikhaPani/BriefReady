"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  RotateCcw,
  Slash,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { ClarificationQuestion, RequirementItem } from "@/types/analysis";
import {
  ProposedRequirementUpdate,
  QuestionResolutionStatus,
  QuestionStateRecord,
} from "@/types/project";

interface InteractiveQuestionsPanelProps {
  questions: ClarificationQuestion[];
  requirements: RequirementItem[];
  questionStates: Record<string, QuestionStateRecord>;
  onUpdateQuestionState: (
    questionId: string,
    next: QuestionStateRecord
  ) => void;
  onApproveProposal: (proposal: ProposedRequirementUpdate) => void;
  onRejectProposal: (questionId: string) => void;
}

function suggestQuickOptions(q: ClarificationQuestion): string[] {
  const lower = q.question.toLowerCase();
  if (lower.includes("payment") || lower.includes("gateway")) {
    return ["Stripe", "Razorpay", "PayPal", "Invoice / Offline"];
  }
  if (lower.includes("timeline") || lower.includes("deadline") || lower.includes("launch")) {
    return ["Within 4 weeks (MVP)", "6–8 weeks", "Flexible / Phased"];
  }
  if (lower.includes("budget")) {
    return ["Under $5,000", "$5,000 – $15,000", "$15,000+", "Fixed scope quote needed"];
  }
  if (lower.includes("auth") || lower.includes("login") || lower.includes("role")) {
    return ["Email + Password", "Google / OAuth SSO", "Admin + Standard User roles"];
  }
  return [];
}

function findRelatedRequirement(
  q: ClarificationQuestion,
  requirements: RequirementItem[]
): RequirementItem | undefined {
  return (
    requirements.find((r) =>
      r.category.toLowerCase().includes(q.impactArea.toLowerCase())
    ) ??
    requirements.find((r) => r.status !== "confirmed") ??
    requirements[0]
  );
}

export function InteractiveQuestionsPanel({
  questions,
  requirements,
  questionStates,
  onUpdateQuestionState,
  onApproveProposal,
  onRejectProposal,
}: InteractiveQuestionsPanelProps) {
  const [filter, setFilter] = useState<QuestionResolutionStatus | "all">("all");
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      const st = questionStates[q.id]?.status ?? "open";
      return filter === "all" || st === filter;
    });
  }, [questions, questionStates, filter]);

  const counts = useMemo(() => {
    const res = { open: 0, answered: 0, deferred: 0, not_applicable: 0 };
    for (const q of questions) {
      const st = questionStates[q.id]?.status ?? "open";
      res[st]++;
    }
    return res;
  }, [questions, questionStates]);

  const handleMarkAnswered = (q: ClarificationQuestion) => {
    const answer = (
      draftAnswers[q.id] ??
      questionStates[q.id]?.answer ??
      ""
    ).trim();
    if (!answer) return;

    const related = findRelatedRequirement(q, requirements);
    const isAmbiguous =
      answer.length < 6 ||
      /\b(maybe|not sure|tbd|later|depends|idk)\b/i.test(answer);

    const proposal: ProposedRequirementUpdate | undefined =
      related && !isAmbiguous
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
        : undefined;

    onUpdateQuestionState(q.id, {
      questionId: q.id,
      status: "answered",
      answer,
      relatedRequirementId: related?.id,
      answeredAt: new Date().toISOString(),
      followUpQuestion: isAmbiguous
        ? `The answer "${answer}" is still open-ended. Can you confirm a concrete decision or target constraint?`
        : undefined,
      proposedUpdate: proposal,
    });
  };

  if (questions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#c3c6d7] bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
        <HelpCircle className="mx-auto h-8 w-8 text-[#64748b]" />
        <p className="mt-2 text-sm font-medium text-[#434655] dark:text-slate-300">
          No clarification questions yet. Run an analysis to generate prioritized
          questions.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold text-[#0d1c2e] dark:text-white">
            Interactive Clarification System
          </h2>
          <p className="text-xs text-[#434655] dark:text-slate-400">
            Answer questions to generate proposed requirement updates. Confirmed
            Brief &amp; Checklist records only update after your approval.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", `All (${questions.length})`],
              ["open", `Open (${counts.open})`],
              ["answered", `Answered (${counts.answered})`],
              ["deferred", `Deferred (${counts.deferred})`],
              ["not_applicable", `N/A (${counts.not_applicable})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                filter === key
                  ? "bg-[#2563eb] text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((q) => {
          const state = questionStates[q.id];
          const status = state?.status ?? "open";
          const related = findRelatedRequirement(q, requirements);
          const quickOptions = suggestQuickOptions(q);
          const currentDraft =
            draftAnswers[q.id] ?? state?.answer ?? "";

          return (
            <div
              key={q.id}
              className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        q.priority === "high"
                          ? "bg-rose-50 text-rose-700"
                          : q.priority === "medium"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {q.priority}
                    </span>
                    <span className="text-xs font-medium text-[#2563eb]">
                      {q.impactArea}
                    </span>
                    {related && (
                      <span className="text-[11px] text-[#64748b]">
                        Related: {related.id} ({related.title})
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-[#0d1c2e] dark:text-white">
                    {q.question}
                  </h3>
                  <p className="text-xs text-[#434655] dark:text-slate-400">
                    <strong>Why it matters:</strong> {q.whyItMatters}
                  </p>
                </div>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                    status === "answered"
                      ? "bg-emerald-50 text-emerald-700"
                      : status === "deferred"
                      ? "bg-amber-50 text-amber-800"
                      : status === "not_applicable"
                      ? "bg-slate-100 text-slate-600"
                      : "bg-blue-50 text-blue-700"
                  }`}
                >
                  {status.replace("_", " ")}
                </span>
              </div>

              {quickOptions.length > 0 && status === "open" && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {quickOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setDraftAnswers((prev) => ({ ...prev, [q.id]: opt }))
                      }
                      className="rounded-full border border-[#c3c6d7] bg-[#f8f9ff] px-2.5 py-1 text-xs text-[#0d1c2e] hover:border-[#2563eb] hover:bg-[#eff4ff] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={currentDraft}
                  onChange={(e) =>
                    setDraftAnswers((prev) => ({
                      ...prev,
                      [q.id]: e.target.value,
                    }))
                  }
                  placeholder="Enter client answer or decision..."
                  aria-label={`Answer for ${q.question}`}
                  className="flex-1 rounded-xl border border-[#c3c6d7] px-3 py-2 text-xs text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={!currentDraft.trim()}
                    onClick={() => handleMarkAnswered(q)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#2563eb] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Answer
                  </button>
                  {status === "open" ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuestionState(q.id, {
                            questionId: q.id,
                            status: "deferred",
                            answer: currentDraft,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-[#c3c6d7] px-2.5 py-2 text-xs font-medium text-[#434655] hover:bg-slate-50"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        Defer
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuestionState(q.id, {
                            questionId: q.id,
                            status: "not_applicable",
                            answer: currentDraft,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-[#c3c6d7] px-2.5 py-2 text-xs font-medium text-[#434655] hover:bg-slate-50"
                      >
                        <Slash className="h-3.5 w-3.5" />
                        N/A
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQuestionState(q.id, {
                          questionId: q.id,
                          status: "open",
                          answer: state?.answer ?? "",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-[#c3c6d7] px-2.5 py-2 text-xs font-medium text-[#0d1c2e] hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reopen
                    </button>
                  )}
                </div>
              </div>

              {state?.followUpQuestion && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <strong>Follow-up needed:</strong> {state.followUpQuestion}
                </div>
              )}

              {state?.proposedUpdate &&
                state.proposedUpdate.status === "pending" && (
                  <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-indigo-900">
                      <Sparkles className="h-3.5 w-3.5" />
                      Proposed Sync Update for &ldquo;
                      {state.proposedUpdate.targetTitle}&rdquo;
                    </div>
                    <p className="mt-1 text-indigo-950">
                      {state.proposedUpdate.proposedDescription}
                    </p>
                    <p className="mt-1 text-[11px] text-indigo-700">
                      {state.proposedUpdate.rationale}
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onApproveProposal(state.proposedUpdate!)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        Approve &amp; Sync Brief
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectProposal(q.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 font-medium text-indigo-900"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                        Reject Proposal
                      </button>
                    </div>
                  </div>
                )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
