"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BellRing, Check, ChevronDown, Lightbulb, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type {
  AnalysisResult,
  ClarificationQuestion,
  ImpliedNeed,
  RequirementItem,
  RequirementStatus,
} from "@/types/analysis";
import type { ClientRequirementDecision, QuestionStateRecord } from "@/types/project";
import { EmptyState, QuoteInContext, StatusDot } from "./parts";

/** "client": requirements the client asked to change on the review link. */
export type RequirementFilter = "all" | RequirementStatus | "client";

interface RequirementsReviewProps {
  analysis: AnalysisResult;
  questionStates: Record<string, QuestionStateRecord>;
  filter: RequirementFilter;
  onFilterChange: (f: RequirementFilter) => void;
  focusId: string | null;
  handledNeedIds: string[];
  clientDecisions: Record<string, ClientRequirementDecision>;
  onMarkChangeHandled: (id: string) => void;
  onUpdate: (
    id: string,
    patch: Partial<Pick<RequirementItem, "title" | "description" | "status">>,
  ) => void;
  onDelete: (id: string) => void;
  onAdd: (input: {
    title: string;
    description: string;
    reason?: string;
  }) => void;
  onAskAboutNeed: (need: ImpliedNeed) => void;
  onAddNeed: (need: ImpliedNeed) => void;
  onOpenQuestions: (ids: string[]) => void;
}

const ORDER: Record<RequirementStatus, number> = {
  unclear: 0,
  missing: 1,
  confirmed: 2,
};

const FILTERS: Array<{ id: RequirementFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "unclear", label: "Unclear" },
  { id: "missing", label: "Missing" },
  { id: "confirmed", label: "Confirmed" },
  { id: "client", label: "Client changes" },
];

export function RequirementsReview({
  analysis,
  questionStates,
  filter,
  onFilterChange,
  focusId,
  handledNeedIds,
  clientDecisions,
  onMarkChangeHandled,
  onUpdate,
  onDelete,
  onAdd,
  onAskAboutNeed,
  onAddNeed,
  onOpenQuestions,
}: RequirementsReviewProps) {
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");

  const requirements = useMemo(
    () =>
      [...analysis.requirements].sort(
        (a, b) => ORDER[a.status] - ORDER[b.status],
      ),
    [analysis.requirements],
  );

  const questionsFor = (reqId: string) =>
    analysis.clarificationQuestions.filter((q) =>
      q.relatedRequirementIds?.includes(reqId),
    );

  const missingQuestion = (field: string, question: string) =>
    analysis.clarificationQuestions.find((q) => q.question === question) ??
    analysis.clarificationQuestions.find((q) =>
      q.question.toLowerCase().includes(field.toLowerCase()),
    );

  const counts: Record<RequirementFilter, number> = {
    all: requirements.length + analysis.missingInformation.length,
    unclear: requirements.filter((r) => r.status === "unclear").length,
    missing:
      analysis.missingInformation.length +
      requirements.filter((r) => r.status === "missing").length,
    confirmed: requirements.filter((r) => r.status === "confirmed").length,
    client: requirements.filter(
      (r) => clientDecisions[r.id]?.decision === "changes_requested",
    ).length,
  };

  const visible =
    filter === "client"
      ? requirements
          .filter((r) => clientDecisions[r.id]?.decision === "changes_requested")
          .sort(
            (a, b) =>
              Number(!!clientDecisions[a.id]?.handled) -
              Number(!!clientDecisions[b.id]?.handled),
          )
      : requirements.filter((r) => filter === "all" || r.status === filter);
  const showMissing = filter === "all" || filter === "missing";
  const filters = FILTERS.filter(
    (f) => f.id !== "client" || counts.client > 0 || filter === "client",
  );
  const needs = (analysis.impliedNeeds ?? []).filter(
    (n) => !handledNeedIds.includes(n.id),
  );

  return (
    <div className="space-y-8">
      <div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="radiogroup"
            aria-label="Show requirements"
            className="flex flex-wrap gap-1.5"
          >
            {filters.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onFilterChange(f.id)}
                  className={cn(
                    "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[14px] font-medium transition-colors",
                    active
                      ? "border-ink bg-ink text-paper"
                      : "border-rule-strong bg-surface text-ink hover:bg-sunk",
                  )}
                >
                  {f.id === "client" ? (
                    <BellRing
                      className={cn("h-3.5 w-3.5", !active && "text-unclear")}
                      aria-hidden="true"
                    />
                  ) : (
                    f.id !== "all" && <StatusDot status={f.id} />
                  )}
                  {f.label}
                  <span
                    className={cn(
                      "tabular-nums",
                      active ? "text-paper/75" : "text-graphite",
                    )}
                  >
                    {counts[f.id]}
                  </span>
                </button>
              );
            })}
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setAdding((a) => !a)}
            aria-expanded={adding}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add requirement
          </Button>
        </div>

        <div className="expand" data-open={adding} inert={!adding}>
          <div className="pt-3">
            <form
              className="grid gap-2 rounded-[var(--radius-panel)] border border-rule bg-surface p-4 sm:grid-cols-[1fr_2fr_auto]"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTitle.trim()) return;
                onAdd({ title: newTitle, description: newDesc });
                setNewTitle("");
                setNewDesc("");
                setAdding(false);
              }}
            >
              <label className="sr-only" htmlFor="new-req-title">
                Title
              </label>
              <input
                id="new-req-title"
                value={newTitle}
                tabIndex={adding ? 0 : -1}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Title, e.g. Online booking"
                className={inputCls}
              />
              <label className="sr-only" htmlFor="new-req-desc">
                Description
              </label>
              <input
                id="new-req-desc"
                value={newDesc}
                tabIndex={adding ? 0 : -1}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="What must be built (optional)"
                className={inputCls}
              />
              <Button
                type="submit"
                size="sm"
                className="h-10"
                disabled={!newTitle.trim()}
                tabIndex={adding ? 0 : -1}
              >
                Add as unclear
              </Button>
            </form>
          </div>
        </div>
      </div>

      <section aria-label="Requirements">
        {visible.length === 0 &&
        !(showMissing && analysis.missingInformation.length > 0) ? (
          <EmptyState title="Nothing here">
            No requirements match this filter.
          </EmptyState>
        ) : (
          <ul
            key={filter}
            className="ws-stagger divide-y divide-rule overflow-hidden rounded-[var(--radius-panel)] border border-rule bg-surface"
          >
            {visible.map((req, i) => (
              <RequirementRow
                key={req.id}
                index={i}
                req={req}
                source={analysis.originalRequest}
                questions={questionsFor(req.id)}
                questionStates={questionStates}
                clientDecision={clientDecisions[req.id]}
                onMarkChangeHandled={() => onMarkChangeHandled(req.id)}
                autoOpen={focusId === req.id}
                onUpdate={(patch) => onUpdate(req.id, patch)}
                onDelete={() => onDelete(req.id)}
                onOpenQuestions={onOpenQuestions}
              />
            ))}
            {showMissing &&
              analysis.missingInformation.map((m, i) => {
                const q = missingQuestion(m.field, m.question);
                return (
                  <li
                    key={m.id}
                    style={{ "--i": visible.length + i } as React.CSSProperties}
                    className="px-4 py-3.5 sm:px-5"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2.5 text-[15px] font-semibold text-ink">
                          <StatusDot status="missing" />
                          {m.field}
                          <span className="sr-only">(missing)</span>
                        </p>
                        <p className="mt-1 pl-[18px] text-[14px] leading-relaxed text-graphite">
                          {m.reason}
                        </p>
                      </div>
                      {q && (
                        <Button
                          size="sm"
                          variant="quiet"
                          className="self-start text-action sm:ml-4"
                          onClick={() => onOpenQuestions([q.id])}
                        >
                          {questionStates[q.id]?.status === "answered"
                            ? "See answer"
                            : "Ask the client"}
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
          </ul>
        )}
      </section>

      {needs.length > 0 && filter !== "client" && (
        <section aria-labelledby="needs-title">
          <h2
            id="needs-title"
            className="flex items-center gap-2 text-[18px] font-semibold text-ink"
          >
            <Lightbulb className="h-4 w-4 text-graphite" aria-hidden="true" />
            Not mentioned, but usually needed
          </h2>
          <p className="mt-1 max-w-[62ch] text-[14px] text-graphite">
            The client didn&apos;t ask for these. Check with them before you add
            any to the quote.
          </p>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {needs.map((need) => (
              <li
                key={need.id}
                className="fade-in flex flex-col rounded-[var(--radius-panel)] border border-dashed border-rule-strong bg-surface p-4"
              >
                <p className="text-[15px] font-semibold text-ink">
                  {need.title}
                </p>
                <p className="mt-1 flex-1 text-[14px] leading-relaxed text-graphite">
                  {need.why}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onAskAboutNeed(need)}
                  >
                    Ask the client
                  </Button>
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={() => onAddNeed(need)}
                  >
                    Add to scope
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const inputCls =
  "h-10 min-w-0 rounded-[var(--radius-control)] border border-rule-strong bg-surface px-3 text-[14px] text-ink placeholder:text-graphite/70 focus:border-action focus:ring-3 focus:ring-action-soft focus:outline-none";

function RequirementRow({
  req,
  index,
  source,
  questions,
  questionStates,
  clientDecision,
  onMarkChangeHandled,
  autoOpen,
  onUpdate,
  onDelete,
  onOpenQuestions,
}: {
  req: RequirementItem;
  index: number;
  source: string;
  questions: ClarificationQuestion[];
  questionStates: Record<string, QuestionStateRecord>;
  clientDecision?: ClientRequirementDecision;
  onMarkChangeHandled: () => void;
  autoOpen: boolean;
  onUpdate: (
    patch: Partial<Pick<RequirementItem, "title" | "description" | "status">>,
  ) => void;
  onDelete: () => void;
  onOpenQuestions: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(autoOpen);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(req.title);
  const [desc, setDesc] = useState(req.description);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const rowRef = useRef<HTMLLIElement>(null);
  const panelId = `req-panel-${req.id}`;

  useEffect(() => {
    if (!autoOpen) return;
    const t = setTimeout(() => {
      setOpen(true);
      rowRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 0);
    return () => clearTimeout(t);
  }, [autoOpen]);

  useEffect(() => {
    if (!confirmDelete) return;
    const t = setTimeout(() => setConfirmDelete(false), 3000);
    return () => clearTimeout(t);
  }, [confirmDelete]);

  const openQuestions = questions.filter(
    (q) => (questionStates[q.id]?.status ?? "open") === "open",
  );
  const changeOpen =
    clientDecision?.decision === "changes_requested" && !clientDecision.handled;

  return (
    <li
      ref={rowRef}
      style={{ "--i": index } as React.CSSProperties}
      className={cn(open && "bg-paper/50")}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-sunk/60 sm:px-5"
      >
        <StatusDot status={req.status} className="mt-[7px]" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink">
            {req.title}
            <span className="sr-only"> ({req.status})</span>
          </span>
          <span
            className={cn(
              "mt-0.5 block text-[14px] text-graphite",
              !open && "line-clamp-1",
            )}
          >
            {req.status === "unclear"
              ? req.reason || req.description
              : req.description}
          </span>
        </span>
        <span className="mt-0.5 flex shrink-0 items-center gap-2">
          {changeOpen && (
            <span className="inline-flex items-center gap-1 rounded-full bg-unclear-wash px-2 py-0.5 text-[12px] font-semibold text-unclear">
              <BellRing className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Client asked for a change</span>
              <span className="sm:hidden">Change</span>
            </span>
          )}
          {clientDecision?.decision === "approved" && (
            <span className="hidden items-center gap-1 rounded-full bg-confirmed-wash px-2 py-0.5 text-[12px] font-semibold text-confirmed sm:inline-flex">
              <Check className="h-3 w-3" aria-hidden="true" />
              Client approved
            </span>
          )}
          {openQuestions.length > 0 && !changeOpen && (
            <span className="hidden rounded-full bg-unclear-wash px-2 py-0.5 text-[12px] font-semibold text-unclear sm:inline">
              {openQuestions.length} open question
              {openQuestions.length === 1 ? "" : "s"}
            </span>
          )}
          <ChevronDown
            className={cn(
              "h-4 w-4 text-graphite transition-transform duration-300",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </span>
      </button>

      <div id={panelId} className="expand" data-open={open} inert={!open}>
        <div>
          <div className="space-y-4 px-4 pb-5 pl-[38px] sm:px-5 sm:pl-[42px]">
            {clientDecision?.decision === "changes_requested" && (
              <div
                className={cn(
                  "rounded-[var(--radius-control)] border p-3",
                  changeOpen
                    ? "border-unclear/40 bg-unclear-wash/40"
                    : "border-rule bg-paper",
                )}
              >
                <p className="text-[13px] font-semibold text-graphite">
                  {changeOpen ? "The client asked for a change" : "Client change, handled"}
                </p>
                <p className="font-serif-display mt-1 text-[16px] leading-snug text-ink">
                  {clientDecision.note ? (
                    `“${clientDecision.note}”`
                  ) : (
                    <span className="font-sans text-[14px] text-graphite">
                      They didn&apos;t say what. Ask them before you change it.
                    </span>
                  )}
                </p>
                {changeOpen && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit requirement
                    </Button>
                    <Button size="sm" variant="quiet" onClick={onMarkChangeHandled}>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark handled
                    </Button>
                  </div>
                )}
              </div>
            )}
            {editing ? (
              <form
                className="space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!title.trim()) return;
                  onUpdate({ title: title.trim(), description: desc.trim() });
                  // Editing in answer to the client's request settles it.
                  if (changeOpen) onMarkChangeHandled();
                  setEditing(false);
                }}
              >
                <label
                  className="block text-[13px] font-medium text-graphite"
                  htmlFor={`t-${req.id}`}
                >
                  Title
                </label>
                <input
                  id={`t-${req.id}`}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={cn(inputCls, "w-full")}
                />
                <label
                  className="block text-[13px] font-medium text-graphite"
                  htmlFor={`d-${req.id}`}
                >
                  What must be built
                </label>
                <textarea
                  id={`d-${req.id}`}
                  value={desc}
                  rows={3}
                  onChange={(e) => setDesc(e.target.value)}
                  className={cn(inputCls, "h-auto w-full py-2 leading-relaxed")}
                />
                <div className="flex gap-2">
                  <Button type="submit" size="sm">
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={() => {
                      setTitle(req.title);
                      setDesc(req.description);
                      setEditing(false);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <>
                {req.status === "unclear" && req.description && req.reason && (
                  <p className="text-[14px] leading-relaxed text-ink">
                    {req.description}
                  </p>
                )}
                {req.evidence ? (
                  <div>
                    <p className="mb-1.5 text-[13px] font-medium text-graphite">
                      The client wrote
                    </p>
                    <QuoteInContext
                      source={source}
                      quote={req.evidence}
                      status={req.status}
                    />
                  </div>
                ) : (
                  <p className="text-[14px] text-graphite">
                    No quote from the client backs this up.
                  </p>
                )}
                {req.status === "confirmed" && req.reason && (
                  <p className="text-[14px] text-graphite">
                    <span className="font-semibold text-ink">
                      Why confirmed:{" "}
                    </span>
                    {req.reason}
                  </p>
                )}
              </>
            )}

            {questions.length > 0 && (
              <div>
                <p className="mb-1.5 text-[13px] font-medium text-graphite">
                  Settled by
                </p>
                <ul className="space-y-1.5">
                  {questions.map((q) => {
                    const st = questionStates[q.id];
                    return (
                      <li key={q.id}>
                        <button
                          type="button"
                          onClick={() => onOpenQuestions([q.id])}
                          className="text-left text-[14px] text-action underline decoration-action/30 underline-offset-4 hover:decoration-action"
                        >
                          {q.question}
                        </button>
                        {st?.status === "answered" && (
                          <span className="ml-2 text-[13px] text-confirmed">
                            Answered: {st.answer}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {!editing && (
              <div className="flex flex-wrap gap-2 pt-1">
                {req.status !== "confirmed" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onUpdate({ status: "confirmed" })}
                  >
                    Mark confirmed
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onUpdate({ status: "unclear" })}
                  >
                    Mark unclear
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="quiet"
                  onClick={() => setEditing(true)}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="quiet"
                  className={
                    confirmDelete
                      ? "text-missing hover:bg-missing-wash"
                      : "text-graphite"
                  }
                  onClick={() =>
                    confirmDelete ? onDelete() : setConfirmDelete(true)
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {confirmDelete ? "Click again to remove" : "Remove"}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
