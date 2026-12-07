"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Copy, LayoutList, Mail, RotateCcw, Square } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { copyToClipboard } from "@/lib/utils/export";
import { formatQuestionsForClient } from "@/lib/projects/workspace-actions";
import type { ClarificationQuestion, PriorityLevel, RequirementItem } from "@/types/analysis";
import type { ProposedRequirementUpdate, QuestionStateRecord } from "@/types/project";
import { EmptyState, Meter, scrollBehavior } from "./parts";

type QuestionTab = "open" | "answered" | "skipped";
type QuestionView = "focus" | "list";

const VIEW_KEY = "briefready_questions_view";

function readView(): QuestionView {
  if (typeof window === "undefined") return "focus";
  try {
    return window.localStorage.getItem(VIEW_KEY) === "list" ? "list" : "focus";
  } catch {
    return "focus";
  }
}

interface ClientQuestionsProps {
  questions: ClarificationQuestion[];
  requirements: RequirementItem[];
  questionStates: Record<string, QuestionStateRecord>;
  highlightIds: string[];
  emailComposer: React.ReactNode;
  onAnswer: (questionId: string, answer: string) => void;
  onSetStatus: (questionId: string, status: "open" | "deferred" | "not_applicable") => void;
  onApproveProposal: (proposal: ProposedRequirementUpdate) => void;
  onRejectProposal: (questionId: string) => void;
  /** The client answered differently on the review link: take theirs, or keep the recorded one. */
  onUseClientAnswer: (questionId: string) => void;
  onKeepOwnAnswer: (questionId: string) => void;
  onOpenRequirement: (id: string) => void;
  onFeedback: (type: "success" | "error", message: string) => void;
}

const GROUPS: Array<{ priority: PriorityLevel; label: string }> = [
  { priority: "high", label: "Ask first" },
  { priority: "medium", label: "Then ask" },
  { priority: "low", label: "If there's time" },
];

function statusOf(states: Record<string, QuestionStateRecord>, id: string) {
  return states[id]?.status ?? "open";
}

export function ClientQuestions({
  questions,
  requirements,
  questionStates,
  highlightIds,
  emailComposer,
  onAnswer,
  onSetStatus,
  onApproveProposal,
  onRejectProposal,
  onUseClientAnswer,
  onKeepOwnAnswer,
  onOpenRequirement,
  onFeedback,
}: ClientQuestionsProps) {
  const [tab, setTab] = useState<QuestionTab>("open");
  const [view, setViewState] = useState<QuestionView>(readView);
  const [showEmail, setShowEmail] = useState(false);
  const setView = (v: QuestionView) => {
    setViewState(v);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* private mode: the choice just isn't remembered */
    }
  };

  const byTab = useMemo(() => {
    const open: ClarificationQuestion[] = [];
    const answered: ClarificationQuestion[] = [];
    const skipped: ClarificationQuestion[] = [];
    for (const q of questions) {
      const st = statusOf(questionStates, q.id);
      if (st === "open") open.push(q);
      else if (st === "answered") answered.push(q);
      else skipped.push(q);
    }
    const rank: Record<PriorityLevel, number> = { high: 0, medium: 1, low: 2 };
    open.sort((a, b) => rank[a.priority] - rank[b.priority]);
    return { open, answered, skipped };
  }, [questions, questionStates]);

  const pendingProposals = useMemo(
    () =>
      questions
        .map((q) => ({ q, state: questionStates[q.id] }))
        .filter(({ state }) => state?.status === "answered" && state.proposedUpdate?.status === "pending"),
    [questions, questionStates]
  );

  // Opening a specific question from elsewhere switches to the tab it lives on.
  const highlightKey = highlightIds.join(",");
  useEffect(() => {
    if (!highlightKey) return;
    const first = highlightKey.split(",")[0];
    const st = statusOf(questionStates, first);
    const t = setTimeout(() => {
      setTab(st === "open" ? "open" : st === "answered" ? "answered" : "skipped");
      if (st !== "open" && view === "focus") setViewState("list");
      document.getElementById(`question-${first}`)?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
    }, 60);
    return () => clearTimeout(t);
    // Only re-run when a new set of questions is requested.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightKey]);

  if (questions.length === 0) {
    return <EmptyState title="No questions yet">Analyze a request to get questions you can send to the client.</EmptyState>;
  }

  const answeredCount = byTab.answered.length;
  const tabs: Array<{ id: QuestionTab; label: string; count: number }> = [
    { id: "open", label: "To ask", count: byTab.open.length },
    { id: "answered", label: "Answered", count: byTab.answered.length },
    { id: "skipped", label: "Set aside", count: byTab.skipped.length },
  ];
  const list = byTab[tab];

  return (
    <div className="space-y-6">
      <div className="rounded-[var(--radius-panel)] border border-rule bg-surface p-4 sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 flex-1 xl:max-w-xs">
            <p className="flex items-baseline justify-between gap-3 text-[14px] text-graphite">
              <span>Answered by the client</span>
              <span className="font-semibold tabular-nums text-ink">
                {answeredCount} of {questions.length}
              </span>
            </p>
            <Meter className="mt-2" value={answeredCount / questions.length} label="Questions answered" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={byTab.open.length === 0}
              onClick={async () => {
                const res = await copyToClipboard(formatQuestionsForClient(byTab.open));
                onFeedback(
                  res.ok ? "success" : "error",
                  res.ok ? `Copied ${byTab.open.length} questions.` : (res.error ?? "Copy failed.")
                );
              }}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy questions
            </Button>
            <Button size="sm" onClick={() => setShowEmail((s) => !s)} aria-expanded={showEmail}>
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              {showEmail ? "Close email draft" : "Draft an email"}
            </Button>
          </div>
        </div>
      </div>

      {showEmail && <div className="ws-enter">{emailComposer}</div>}

      {pendingProposals.length > 0 && (
        <section
          aria-labelledby="pending-updates"
          className="fade-in rounded-[var(--radius-panel)] border border-action/35 bg-action-soft/50 p-4 sm:p-5"
        >
          <h2 id="pending-updates" className="text-[15px] font-semibold text-ink">
            {pendingProposals.length === 1
              ? "1 answer can update the brief"
              : `${pendingProposals.length} answers can update the brief`}
          </h2>
          <ul className="mt-3 space-y-3">
            {pendingProposals.map(({ q, state }) => {
              const proposal = state!.proposedUpdate!;
              return (
                <li key={q.id} className="rounded-[var(--radius-control)] border border-rule bg-surface p-3">
                  <p className="text-[14px] text-graphite">
                    Answer to “{q.question}”: <span className="font-medium text-ink">{state!.answer}</span>
                  </p>
                  <p className="mt-1.5 text-[14px] font-semibold text-ink">
                    {proposal.targetRequirementId ? `Update "${proposal.targetTitle}"` : "Add to the brief"}
                  </p>
                  <p className="mt-0.5 text-[14px] leading-relaxed text-graphite">{proposal.proposedDescription}</p>
                  <div className="mt-2.5 flex gap-2">
                    <Button size="sm" onClick={() => onApproveProposal(proposal)}>
                      {proposal.targetRequirementId ? "Update requirement" : "Add to brief"}
                    </Button>
                    <Button size="sm" variant="quiet" onClick={() => onRejectProposal(q.id)}>
                      Not now
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-rule">
      <div role="tablist" aria-label="Questions" className="-mb-px flex gap-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`qtab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="qtab-panel"
            onClick={() => setTab(t.id)}
            className={cn(
              "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-[15px] font-medium transition-colors",
              tab === t.id ? "border-ink text-ink" : "border-transparent text-graphite hover:text-ink"
            )}
          >
            {t.label}
            <span className="tabular-nums text-[14px] text-graphite">{t.count}</span>
          </button>
        ))}
      </div>
        {tab === "open" && byTab.open.length > 0 && (
          <div role="group" aria-label="Layout" className="mb-1.5 inline-flex rounded-[var(--radius-control)] border border-rule bg-surface p-0.5">
            {(
              [
                { id: "focus", label: "One at a time", Icon: Square },
                { id: "list", label: "List", Icon: LayoutList },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => setView(id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[calc(var(--radius-control)-2px)] px-2.5 py-1 text-[14px] font-medium transition-colors",
                  view === id ? "bg-ink text-paper" : "text-graphite hover:text-ink"
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div id="qtab-panel" role="tabpanel" aria-labelledby={`qtab-${tab}`} key={tab} className="ws-enter">
        {list.length === 0 ? (
          <EmptyState title={tab === "open" ? "All questions handled" : "Nothing here yet"}>
            {tab === "open"
              ? "Every question is answered or skipped. Review the brief and send it for sign-off."
              : tab === "answered"
                ? "Answers you save will appear here."
                : "Questions you set aside or mark as not relevant appear here."}
          </EmptyState>
        ) : tab === "open" && view === "focus" ? (
          <QuestionFocus
            questions={list}
            requirements={requirements}
            highlightId={highlightIds.find((id) => list.some((q) => q.id === id))}
            onAnswer={onAnswer}
            onSetStatus={onSetStatus}
            onOpenRequirement={onOpenRequirement}
          />
        ) : tab === "open" ? (
          <div className="space-y-7">
            {GROUPS.map((g) => {
              const items = list.filter((q) => q.priority === g.priority);
              if (items.length === 0) return null;
              return (
                <section key={g.priority} aria-label={g.label}>
                  <h2 className="mb-2.5 text-[14px] font-semibold text-graphite">
                    {g.label} <span className="tabular-nums font-normal">({items.length})</span>
                  </h2>
                  <ul className="ws-stagger space-y-3">
                    {items.map((q, i) => (
                      <QuestionCard
                        key={q.id}
                        index={i}
                        q={q}
                        requirements={requirements}
                        state={questionStates[q.id]}
                        highlighted={highlightIds.includes(q.id)}
                        onAnswer={(a) => onAnswer(q.id, a)}
                        onSetStatus={(s) => onSetStatus(q.id, s)}
                        onApproveProposal={onApproveProposal}
                        onRejectProposal={() => onRejectProposal(q.id)}
                        onUseClientAnswer={() => onUseClientAnswer(q.id)}
                        onKeepOwnAnswer={() => onKeepOwnAnswer(q.id)}
                        onOpenRequirement={onOpenRequirement}
                      />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        ) : (
          <ul className="ws-stagger space-y-3">
            {list.map((q, i) => (
              <QuestionCard
                key={q.id}
                index={i}
                q={q}
                requirements={requirements}
                state={questionStates[q.id]}
                highlighted={highlightIds.includes(q.id)}
                onAnswer={(a) => onAnswer(q.id, a)}
                onSetStatus={(s) => onSetStatus(q.id, s)}
                onApproveProposal={onApproveProposal}
                onRejectProposal={() => onRejectProposal(q.id)}
                onUseClientAnswer={() => onUseClientAnswer(q.id)}
                onKeepOwnAnswer={() => onKeepOwnAnswer(q.id)}
                onOpenRequirement={onOpenRequirement}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function QuestionCard({
  q,
  index,
  requirements,
  state,
  highlighted,
  onAnswer,
  onSetStatus,
  onApproveProposal,
  onRejectProposal,
  onUseClientAnswer,
  onKeepOwnAnswer,
  onOpenRequirement,
}: {
  q: ClarificationQuestion;
  index: number;
  requirements: RequirementItem[];
  state?: QuestionStateRecord;
  highlighted: boolean;
  onAnswer: (answer: string) => void;
  onSetStatus: (s: "open" | "deferred" | "not_applicable") => void;
  onApproveProposal: (p: ProposedRequirementUpdate) => void;
  onRejectProposal: () => void;
  onUseClientAnswer: () => void;
  onKeepOwnAnswer: () => void;
  onOpenRequirement: (id: string) => void;
}) {
  const status = state?.status ?? "open";
  const [draft, setDraft] = useState(state?.answer ?? "");
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const related = requirements.filter((r) => q.relatedRequirementIds?.includes(r.id));
  const proposal = state?.proposedUpdate;
  const showForm = status === "open" || editing;

  return (
    <li
      id={`question-${q.id}`}
      style={{ "--i": index } as React.CSSProperties}
      className={cn(
        "scroll-mt-24 rounded-[var(--radius-panel)] border bg-surface p-4 transition-shadow sm:p-5",
        highlighted ? "border-action ring-3 ring-action-soft" : "border-rule"
      )}
    >
      <p className="text-[16px] leading-snug font-semibold text-ink">{q.question}</p>
      <p className="mt-1.5 text-[14px] leading-relaxed text-graphite">{q.whyItMatters}</p>

      {related.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[14px] text-graphite">
          Answers
          {related.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onOpenRequirement(r.id)}
              className="rounded-full border border-rule-strong px-2 py-0.5 font-medium text-ink hover:bg-sunk"
            >
              {r.title}
            </button>
          ))}
        </p>
      )}

      {status === "answered" && !editing && (
        <div className="mt-3 rounded-[var(--radius-control)] bg-confirmed-wash px-3 py-2.5">
          <p className="flex items-start gap-2 text-[15px] text-ink">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-confirmed" aria-hidden="true" />
            <span>
              <span className="sr-only">Client answer: </span>
              {state?.answer}
            </span>
          </p>
          {state?.answeredBy === "client" && (
            <p className="mt-1 pl-6 text-[14px] text-graphite">From the client, on the review link</p>
          )}
          {state?.followUpQuestion && <p className="mt-1.5 pl-6 text-[14px] text-unclear">{state.followUpQuestion}</p>}
        </div>
      )}

      {state?.clientAnswer && !editing && (
        <div className="fade-in mt-3 rounded-[var(--radius-control)] border border-unclear/40 bg-unclear-wash/40 p-3">
          <p className="text-[14px] font-semibold text-ink">The client answered differently on the review link</p>
          <p className="font-serif-display mt-1 text-[16px] leading-snug text-ink">“{state.clientAnswer}”</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button size="sm" onClick={onUseClientAnswer}>
              Use the client&apos;s answer
            </Button>
            <Button size="sm" variant="quiet" onClick={onKeepOwnAnswer}>
              Keep mine
            </Button>
          </div>
        </div>
      )}

      {status !== "open" && status !== "answered" && (
        <p className="mt-3 text-[14px] text-graphite">
          {status === "deferred" ? "Set aside to ask later." : "Marked as not relevant."}
        </p>
      )}

      {proposal && proposal.status === "pending" && status === "answered" && !editing && (
        <div className="fade-in mt-3 rounded-[var(--radius-control)] border border-action/35 bg-action-soft/60 p-3">
          <p className="text-[14px] font-semibold text-ink">
            {proposal.targetRequirementId ? `Update "${proposal.targetTitle}" with this answer?` : "Add this answer to the brief?"}
          </p>
          <p className="mt-1 text-[14px] leading-relaxed text-graphite">{proposal.proposedDescription}</p>
          <div className="mt-2.5 flex gap-2">
            <Button size="sm" onClick={() => onApproveProposal(proposal)}>
              {proposal.targetRequirementId ? "Update requirement" : "Add to brief"}
            </Button>
            <Button size="sm" variant="quiet" onClick={onRejectProposal}>
              Not now
            </Button>
          </div>
        </div>
      )}
      {proposal?.status === "approved" && status === "answered" && !editing && (
        <p className="mt-2 text-[14px] text-confirmed">
          {proposal.targetRequirementId ? `"${proposal.targetTitle}" updated.` : "Added to the brief."}
        </p>
      )}

      {showForm && (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            onAnswer(draft.trim());
            setEditing(false);
          }}
        >
          {q.answerOptions && q.answerOptions.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-1.5" aria-label="Common answers">
              {q.answerOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setDraft(opt);
                    inputRef.current?.focus();
                  }}
                  aria-pressed={draft === opt}
                  className={cn(
                    "rounded-full border px-3 py-1 text-[14px] font-medium transition-colors",
                    draft === opt ? "border-action bg-action-soft text-action" : "border-rule-strong text-ink hover:bg-sunk"
                  )}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}
          <label htmlFor={`answer-${q.id}`} className="sr-only">
            Client&apos;s answer
          </label>
          <textarea
            id={`answer-${q.id}`}
            ref={inputRef}
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type the client's answer, or pick one above"
            className="w-full resize-y rounded-[var(--radius-control)] border border-rule-strong bg-surface px-3 py-2 text-[15px] leading-relaxed text-ink placeholder:text-graphite focus:border-action focus:ring-3 focus:ring-action-soft focus:outline-none"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" disabled={!draft.trim()}>
              Save
            </Button>
            {editing ? (
              <Button size="sm" variant="quiet" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            ) : (
              <>
                <Button size="sm" variant="quiet" className="text-graphite" onClick={() => onSetStatus("deferred")}>
                  Ask later
                </Button>
                <Button size="sm" variant="quiet" className="text-graphite" onClick={() => onSetStatus("not_applicable")}>
                  Not relevant
                </Button>
              </>
            )}
          </div>
        </form>
      )}

      {status !== "open" && !editing && (
        <div className="mt-3 flex gap-2">
          {status === "answered" && (
            <Button size="sm" variant="quiet" onClick={() => setEditing(true)}>
              Change answer
            </Button>
          )}
          <Button size="sm" variant="quiet" className="text-graphite" onClick={() => onSetStatus("open")}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Move back to To ask
          </Button>
        </div>
      )}
    </li>
  );
}

/** One question at a time, with keys for everything: the fastest way through a call with the client. */
function QuestionFocus({
  questions,
  requirements,
  highlightId,
  onAnswer,
  onSetStatus,
  onOpenRequirement,
}: {
  questions: ClarificationQuestion[];
  requirements: RequirementItem[];
  highlightId?: string;
  onAnswer: (questionId: string, answer: string) => void;
  onSetStatus: (questionId: string, status: "open" | "deferred" | "not_applicable") => void;
  onOpenRequirement: (id: string) => void;
}) {
  const [currentId, setCurrentId] = useState<string | undefined>(highlightId);
  const [lastHighlight, setLastHighlight] = useState(highlightId);
  if (highlightId !== lastHighlight) {
    setLastHighlight(highlightId);
    if (highlightId) setCurrentId(highlightId);
  }

  // Answered questions leave the list, so keep the position by index when the current one disappears.
  const [lastIndex, setLastIndex] = useState(0);
  let index = currentId ? questions.findIndex((q) => q.id === currentId) : -1;
  if (index < 0) index = Math.min(lastIndex, questions.length - 1);
  if (index !== lastIndex) setLastIndex(index);
  const q = questions[index];
  if (!q) return null;

  const go = (delta: number) => {
    const next = questions[(index + delta + questions.length) % questions.length];
    setCurrentId(next?.id);
  };
  const moveOn = () => {
    // The current question is about to leave the open list; the next one slides into this index.
    const next = questions[index + 1] ?? questions[index - 1];
    setCurrentId(next?.id);
  };

  return (
    <FocusCard
      key={q.id}
      q={q}
      position={index + 1}
      total={questions.length}
      requirements={requirements}
      onPrev={() => go(-1)}
      onNext={() => go(1)}
      onAnswer={(a) => {
        moveOn();
        onAnswer(q.id, a);
      }}
      onSetStatus={(st) => {
        moveOn();
        onSetStatus(q.id, st);
      }}
      onOpenRequirement={onOpenRequirement}
    />
  );
}

function FocusCard({
  q,
  position,
  total,
  requirements,
  onPrev,
  onNext,
  onAnswer,
  onSetStatus,
  onOpenRequirement,
}: {
  q: ClarificationQuestion;
  position: number;
  total: number;
  requirements: RequirementItem[];
  onPrev: () => void;
  onNext: () => void;
  onAnswer: (answer: string) => void;
  onSetStatus: (s: "deferred" | "not_applicable") => void;
  onOpenRequirement: (id: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const cardRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const related = requirements.filter((r) => q.relatedRequirementIds?.includes(r.id));
  const options = q.answerOptions ?? [];

  useEffect(() => {
    // Keep keyboard focus on the card as the user moves through questions, without scrolling the page.
    if (cardRef.current && cardRef.current.contains(document.activeElement) === false) {
      const active = document.activeElement as HTMLElement | null;
      const typingElsewhere = active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName);
      if (!typingElsewhere) cardRef.current.focus({ preventScroll: true });
    }
  }, []);

  const save = () => {
    if (draft.trim()) onAnswer(draft.trim());
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const inField = (e.target as HTMLElement).tagName === "TEXTAREA";
    if (inField) {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        save();
      } else if (e.key === "Escape") {
        e.preventDefault();
        cardRef.current?.focus({ preventScroll: true });
      }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) {
      if (e.key === "Enter") {
        e.preventDefault();
        save();
      }
      return;
    }
    const digit = Number(e.key);
    if (Number.isInteger(digit) && digit >= 1 && digit <= Math.min(9, options.length)) {
      e.preventDefault();
      setDraft(options[digit - 1]);
      return;
    }
    switch (e.key) {
      case "ArrowRight":
      case "j":
        e.preventDefault();
        onNext();
        break;
      case "ArrowLeft":
      case "k":
        e.preventDefault();
        onPrev();
        break;
      case "Enter":
        if ((e.target as HTMLElement) === cardRef.current) {
          e.preventDefault();
          save();
        }
        break;
      case "a":
      case "/":
        e.preventDefault();
        inputRef.current?.focus();
        break;
      case "l":
        e.preventDefault();
        onSetStatus("deferred");
        break;
      case "n":
        e.preventDefault();
        onSetStatus("not_applicable");
        break;
    }
  };

  return (
    <div
      ref={cardRef}
      id={`question-${q.id}`}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      aria-label={`Question ${position} of ${total}`}
      className="ws-enter scroll-mt-24 rounded-[var(--radius-panel)] border border-rule bg-surface p-5 outline-none focus-visible:border-action focus-visible:ring-3 focus-visible:ring-action-soft sm:p-7"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] font-medium text-graphite">
          Question <span className="tabular-nums text-ink">{position}</span> of{" "}
          <span className="tabular-nums">{total}</span>
          <span className="mx-1.5" aria-hidden="true">
            ·
          </span>
          {q.priority === "high" ? "Ask first" : q.priority === "medium" ? "Then ask" : "If there's time"}
        </p>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous question"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] border border-rule text-graphite hover:bg-sunk hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next question"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] border border-rule text-graphite hover:bg-sunk hover:text-ink"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <Meter className="mt-3" value={(position - 1) / total} label="Position in open questions" />

      <h2 className="font-serif-display mt-5 text-[22px] leading-snug text-ink sm:text-[26px]">{q.question}</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-graphite">{q.whyItMatters}</p>

      {related.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[14px] text-graphite">
          Answers
          {related.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onOpenRequirement(r.id)}
              className="rounded-full border border-rule-strong px-2 py-0.5 font-medium text-ink hover:bg-sunk"
            >
              {r.title}
            </button>
          ))}
        </p>
      )}

      <form
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {options.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2" aria-label="Common answers">
            {options.map((opt, i) => (
              <button
                key={opt}
                type="button"
                onClick={() => setDraft(opt)}
                aria-pressed={draft === opt}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[14px] font-medium transition-colors",
                  draft === opt ? "border-action bg-action-soft text-action" : "border-rule-strong text-ink hover:bg-sunk"
                )}
              >
                {i < 9 && (
                  <kbd className="hidden rounded border border-rule bg-sunk px-1 font-mono text-[13px] text-graphite sm:inline">
                    {i + 1}
                  </kbd>
                )}
                {opt}
              </button>
            ))}
          </div>
        )}
        <label htmlFor={`focus-answer-${q.id}`} className="sr-only">
          Client&apos;s answer
        </label>
        <textarea
          id={`focus-answer-${q.id}`}
          ref={inputRef}
          rows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={options.length ? "Pick an answer above or type what the client said" : "Type what the client said"}
          className="w-full resize-y rounded-[var(--radius-control)] border border-rule-strong bg-surface px-3 py-2 text-[15px] leading-relaxed text-ink placeholder:text-graphite focus:border-action focus:ring-3 focus:ring-action-soft focus:outline-none"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={!draft.trim()}>
            <Check className="h-4 w-4" aria-hidden="true" />
            Save and next
          </Button>
          <Button variant="quiet" className="text-graphite" onClick={() => onSetStatus("deferred")}>
            Ask later
          </Button>
          <Button variant="quiet" className="text-graphite" onClick={() => onSetStatus("not_applicable")}>
            Not relevant
          </Button>
        </div>
      </form>
      <p className="mt-4 hidden text-[14px] text-graphite sm:block">
        Keys: <kbd className="font-mono">1</kbd>–<kbd className="font-mono">{Math.max(1, Math.min(9, options.length))}</kbd> pick ·{" "}
        <kbd className="font-mono">A</kbd> type · <kbd className="font-mono">Ctrl/⌘ Enter</kbd> save ·{" "}
        <kbd className="font-mono">J</kbd>/<kbd className="font-mono">K</kbd> next/previous · <kbd className="font-mono">L</kbd> later ·{" "}
        <kbd className="font-mono">N</kbd> not relevant
      </p>
    </div>
  );
}
