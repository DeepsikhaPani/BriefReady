"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ClipboardList,
  MessageSquareText,
  Scale,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { AnalysisResult, KeyFact, NextAction, NextActionKind } from "@/types/analysis";
import type { QuestionStateRecord } from "@/types/project";
import { Meter, StatusDot, type WorkspaceSection } from "./parts";
import { RequirementsPieChart } from "./RequirementsPieChart";

interface ProjectSummaryProps {
  analysis: AnalysisResult;
  questionStates: Record<string, QuestionStateRecord>;
  doneActionIds: string[];
  onToggleAction: (id: string) => void;
  onRecordDecision: (text: string, actionId: string) => void;
  onOpenQuestions: (questionIds: string[]) => void;
  onOpenRequirements: (filter: "unclear" | "missing" | "confirmed") => void;
  onNavigate: (section: WorkspaceSection) => void;
}

const KIND: Record<NextActionKind, { label: string; icon: typeof MessageSquareText }> = {
  ask_client: { label: "Ask the client", icon: MessageSquareText },
  decide: { label: "Your decision", icon: Scale },
  prepare: { label: "Prepare", icon: ClipboardList },
  plan: { label: "Plan", icon: ClipboardList },
};

const FACT_STATUS = {
  stated: "confirmed",
  unclear: "unclear",
  not_stated: "missing",
} as const;

export function ProjectSummary({
  analysis,
  questionStates,
  doneActionIds,
  onToggleAction,
  onRecordDecision,
  onOpenQuestions,
  onOpenRequirements,
  onNavigate,
}: ProjectSummaryProps) {
  const { summary } = analysis;
  const questions = analysis.clarificationQuestions;
  const answered = questions.filter((q) => questionStates[q.id]?.status === "answered").length;
  const open = questions.filter((q) => (questionStates[q.id]?.status ?? "open") === "open").length;
  const actions = analysis.nextActions ?? [];
  const facts = analysis.keyFacts ?? [];
  const risks = analysis.risks ?? [];
  const missingFacts = facts.filter((f) => f.status === "not_stated").length;

  const counts = [
    {
      label: "Confirmed",
      hint: "Clear enough to build",
      value: summary.confirmedCount,
      status: "confirmed" as const,
      onClick: () => onOpenRequirements("confirmed"),
    },
    {
      label: "Unclear",
      hint: "Wanted, but not defined",
      value: summary.unclearCount,
      status: "unclear" as const,
      onClick: () => onOpenRequirements("unclear"),
    },
    {
      label: "Missing",
      hint: "Decisions nobody mentioned",
      value: analysis.missingInformation.length,
      status: "missing" as const,
      onClick: () => onOpenRequirements("missing"),
    },
  ];

  return (
    <div className="space-y-8">
      {/* What this project is, and how far along the clarifying is */}
      <section aria-labelledby="summary-title" className="rounded-[var(--radius-panel)] border border-rule bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-[60ch]">
            <h2 id="summary-title" className="text-[21px] leading-snug font-semibold tracking-[-0.01em] text-ink">
              {analysis.projectTitle}
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-graphite">{analysis.projectSummary}</p>
            {analysis.analysisMode === "fallback" && (
              <p className="mt-3 rounded-[var(--radius-control)] bg-unclear-wash px-3 py-2 text-[13px] text-ink">
                Rule-based analysis ran{analysis.fallbackReason ? ` (${analysis.fallbackReason})` : ""}. Results are
                simpler than an AI analysis.
              </p>
            )}
          </div>
          <div className="w-full shrink-0 lg:w-64">
            <p className="flex items-baseline justify-between text-[14px] text-graphite">
              <span>Questions answered</span>
              <span className="font-semibold tabular-nums text-ink">
                {answered} of {questions.length}
              </span>
            </p>
            <Meter className="mt-2" value={questions.length ? answered / questions.length : 0} label="Questions answered" />
            <Button
              variant="secondary"
              size="sm"
              className="mt-3 w-full"
              onClick={() => onNavigate("questions")}
              disabled={questions.length === 0}
            >
              {open > 0 ? `Answer ${open} open question${open === 1 ? "" : "s"}` : "Review answers"}
            </Button>
          </div>
        </div>

        <ul className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-[var(--radius-control)] border border-rule bg-rule sm:grid-cols-3">
          {counts.map((c) => (
            <li key={c.label} className="bg-surface">
              <button
                type="button"
                onClick={c.onClick}
                className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-sunk"
              >
                <span>
                  <span className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                    <StatusDot status={c.status} />
                    {c.label}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-graphite">{c.hint}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[26px] leading-none font-semibold tabular-nums text-ink">{c.value}</span>
                  <ArrowRight
                    className="h-4 w-4 text-graphite opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Interactive Requirements Analysis Donut Chart */}
      <RequirementsPieChart
        analysis={analysis}
        onSelectCategory={(category) => onOpenRequirements(category)}
      />

      {/* The work: what the freelancer should do, in order */}
      <section aria-labelledby="next-title">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="next-title" className="text-[18px] font-semibold text-ink">
            What to do next
          </h2>
          {actions.length > 0 && (
            <span className="text-[13px] tabular-nums text-graphite">
              {actions.filter((a) => doneActionIds.includes(a.id)).length} of {actions.length} done
            </span>
          )}
        </div>
        {actions.length === 0 ? (
          <p className="text-[15px] text-graphite">Nothing to do yet. Re-analyze the request to get next steps.</p>
        ) : (
          <ol className="ws-stagger space-y-2">
            {actions.map((action, i) => (
              <ActionRow
                key={action.id}
                index={i}
                action={action}
                done={doneActionIds.includes(action.id)}
                onToggle={() => onToggleAction(action.id)}
                onDecide={(text) => onRecordDecision(text, action.id)}
                onOpenQuestions={() => onOpenQuestions(action.questionIds)}
              />
            ))}
          </ol>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-5">
        {/* Facts needed for a quote */}
        <section aria-labelledby="facts-title" className="lg:col-span-3">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="facts-title" className="text-[18px] font-semibold text-ink">
              What you need to quote
            </h2>
            {missingFacts > 0 && (
              <span className="text-[13px] text-graphite">{missingFacts} not stated by the client</span>
            )}
          </div>
          <dl className="divide-y divide-rule rounded-[var(--radius-panel)] border border-rule bg-surface">
            {facts.map((fact) => (
              <FactRow key={fact.id} fact={fact} />
            ))}
          </dl>
        </section>

        {/* What could go wrong */}
        <section aria-labelledby="risks-title" className="lg:col-span-2">
          <h2 id="risks-title" className="mb-3 text-[18px] font-semibold text-ink">
            Watch out for
          </h2>
          {risks.length === 0 ? (
            <p className="text-[15px] text-graphite">No specific risks found in this request.</p>
          ) : (
            <ul className="space-y-3">
              {risks.map((risk) => (
                <li key={risk.id} className="rounded-[var(--radius-panel)] border border-rule bg-surface p-4">
                  <p className="flex items-start gap-2 text-[15px] font-semibold text-ink">
                    <AlertTriangle
                      className={cn(
                        "mt-0.5 h-4 w-4 shrink-0",
                        risk.severity === "high" ? "text-missing" : risk.severity === "medium" ? "text-unclear" : "text-graphite"
                      )}
                      aria-hidden="true"
                    />
                    <span>
                      {risk.title}
                      <span className="sr-only"> ({risk.severity} risk)</span>
                    </span>
                  </p>
                  <p className="mt-1 text-[14px] leading-relaxed text-graphite">{risk.detail}</p>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink">
                    <span className="font-semibold">Prevent it: </span>
                    {risk.mitigation}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Detailed Missing & Unclear Breakdown */}
      {(analysis.missingInformation.length > 0 ||
        analysis.requirements.some((r) => r.status === "unclear") ||
        analysis.ambiguities.length > 0) && (
        <section aria-labelledby="gaps-detail-title" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="gaps-detail-title" className="text-[18px] font-semibold text-ink">
              Detailed Missing &amp; Unclear Information
            </h2>
            <span className="text-[13px] text-graphite">
              {analysis.missingInformation.length} missing ·{" "}
              {analysis.requirements.filter((r) => r.status === "unclear").length} unclear
            </span>
          </div>

          <div className="space-y-3">
            {analysis.missingInformation.map((item) => {
              const matchingQ = questions.find(
                (q) =>
                  q.question.toLowerCase() === item.question.toLowerCase() ||
                  q.impactArea.toLowerCase().includes(item.field.toLowerCase())
              );
              const examples =
                item.examples && item.examples.length > 0
                  ? item.examples
                  : matchingQ?.answerOptions ?? [];
              const followUpQuestions =
                item.questions && item.questions.length > 0
                  ? item.questions
                  : [item.question];

              return (
                <article
                  key={item.id}
                  className="rounded-[var(--radius-panel)] border border-rule bg-surface p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusDot status="missing" />
                      <h3 className="text-[15px] font-semibold text-ink">{item.field}</h3>
                    </div>
                    <span className="rounded-full bg-missing-wash px-2.5 py-0.5 text-[12px] font-semibold capitalize text-missing">
                      {item.priority} priority · Missing
                    </span>
                  </div>

                  <dl className="mt-3 space-y-2 text-[14px] leading-relaxed">
                    {item.evidence && (
                      <div>
                        <dt className="inline font-semibold text-ink">Evidence: </dt>
                        <dd className="inline font-serif-display text-graphite">
                          &ldquo;{item.evidence}&rdquo;
                        </dd>
                      </div>
                    )}
                    {item.whyUnclear && (
                      <div>
                        <dt className="inline font-semibold text-ink">Why it is unclear: </dt>
                        <dd className="inline text-graphite">{item.whyUnclear}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="inline font-semibold text-ink">Why it matters: </dt>
                      <dd className="inline text-graphite">
                        {item.reason}
                        {item.impact ? ` ${item.impact}` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-ink">
                        Clarification {followUpQuestions.length > 1 ? "questions" : "question"}:
                      </dt>
                      <dd className="mt-1">
                        {followUpQuestions.length === 1 ? (
                          <span className="text-ink">{followUpQuestions[0]}</span>
                        ) : (
                          <ol className="list-decimal space-y-1 pl-5 text-ink">
                            {followUpQuestions.map((qText, idx) => (
                              <li key={idx}>{qText}</li>
                            ))}
                          </ol>
                        )}
                      </dd>
                    </div>
                    {examples.length > 0 && (
                      <div>
                        <dt className="inline font-semibold text-ink">Possible scenarios: </dt>
                        <dd className="inline text-graphite">{examples.join(" · ")}</dd>
                      </div>
                    )}
                    {item.riskIfUnresolved && (
                      <div>
                        <dt className="inline font-semibold text-missing">Potential risk: </dt>
                        <dd className="inline text-graphite">{item.riskIfUnresolved}</dd>
                      </div>
                    )}
                  </dl>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        matchingQ ? onOpenQuestions([matchingQ.id]) : onNavigate("questions")
                      }
                    >
                      Answer in Questions
                    </Button>
                  </div>
                </article>
              );
            })}

            {analysis.requirements
              .filter((r) => r.status === "unclear")
              .map((req) => {
                const matchingAmb = analysis.ambiguities.find(
                  (a) =>
                    req.evidence &&
                    a.phrase &&
                    req.evidence.toLowerCase().includes(a.phrase.toLowerCase())
                );
                const matchingQ = questions.find((q) =>
                  q.relatedRequirementIds?.includes(req.id)
                );
                const examples =
                  matchingAmb?.examples && matchingAmb.examples.length > 0
                    ? matchingAmb.examples
                    : matchingQ?.answerOptions ?? [];
                const unclearQuestions =
                  matchingAmb?.questions && matchingAmb.questions.length > 0
                    ? matchingAmb.questions
                    : matchingQ?.question || matchingAmb?.question
                    ? [matchingQ?.question ?? matchingAmb?.question ?? ""]
                    : [];

                return (
                  <article
                    key={req.id}
                    className="rounded-[var(--radius-panel)] border border-rule bg-surface p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <StatusDot status="unclear" />
                        <h3 className="text-[15px] font-semibold text-ink">
                          {req.title}
                        </h3>
                        <span className="text-[13px] text-graphite">({req.category})</span>
                      </div>
                      <span className="rounded-full bg-unclear-wash px-2.5 py-0.5 text-[12px] font-semibold capitalize text-unclear">
                        {req.priority} priority · Unclear
                      </span>
                    </div>

                    <dl className="mt-3 space-y-2 text-[14px] leading-relaxed">
                      <div>
                        <dt className="inline font-semibold text-ink">What is stated: </dt>
                        <dd className="inline text-graphite">
                          {req.description}
                          {req.evidence ? ` ("${req.evidence}")` : ""}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-semibold text-ink">What is unclear &amp; why it matters: </dt>
                        <dd className="inline text-graphite">
                          {req.reason || matchingAmb?.issue || "Needs concrete criteria before quoting or building."}
                        </dd>
                      </div>
                      {unclearQuestions.length > 0 && (
                        <div>
                          <dt className="font-semibold text-ink">
                            Clarification {unclearQuestions.length > 1 ? "questions" : "question"}:
                          </dt>
                          <dd className="mt-1">
                            {unclearQuestions.length === 1 ? (
                              <span className="text-ink">{unclearQuestions[0]}</span>
                            ) : (
                              <ol className="list-decimal space-y-1 pl-5 text-ink">
                                {unclearQuestions.map((qText, idx) => (
                                  <li key={idx}>{qText}</li>
                                ))}
                              </ol>
                            )}
                          </dd>
                        </div>
                      )}
                      {examples.length > 0 && (
                        <div>
                          <dt className="inline font-semibold text-ink">Possible scenarios: </dt>
                          <dd className="inline text-graphite">{examples.join(" · ")}</dd>
                        </div>
                      )}
                      {matchingAmb?.riskIfUnresolved && (
                        <div>
                          <dt className="inline font-semibold text-missing">Potential risk: </dt>
                          <dd className="inline text-graphite">{matchingAmb.riskIfUnresolved}</dd>
                        </div>
                      )}
                    </dl>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenRequirements("unclear")}
                      >
                        Inspect in Requirements
                      </Button>
                      {matchingQ && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onOpenQuestions([matchingQ.id])}
                        >
                          Answer in Questions
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            {analysis.ambiguities
              .filter(
                (amb) =>
                  !analysis.requirements.some(
                    (r) =>
                      r.status === "unclear" &&
                      r.evidence &&
                      amb.phrase &&
                      r.evidence.toLowerCase().includes(amb.phrase.toLowerCase())
                  )
              )
              .map((amb) => {
                const matchingQ = questions.find(
                  (q) =>
                    q.question.toLowerCase() === amb.question.toLowerCase() ||
                    (amb.phrase &&
                      q.question.toLowerCase().includes(amb.phrase.toLowerCase()))
                );
                const ambQuestions =
                  amb.questions && amb.questions.length > 0
                    ? amb.questions
                    : [amb.question];
                const examples =
                  amb.examples && amb.examples.length > 0
                    ? amb.examples
                    : matchingQ?.answerOptions ?? [];

                return (
                  <article
                    key={amb.id}
                    className="rounded-[var(--radius-panel)] border border-rule bg-surface p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <StatusDot status="unclear" />
                        <h3 className="text-[15px] font-semibold text-ink">
                          Ambiguous phrase: &ldquo;{amb.phrase}&rdquo;
                        </h3>
                      </div>
                      <span className="rounded-full bg-unclear-wash px-2.5 py-0.5 text-[12px] font-semibold capitalize text-unclear">
                        {amb.priority} priority · Ambiguity
                      </span>
                    </div>

                    <dl className="mt-3 space-y-2 text-[14px] leading-relaxed">
                      <div>
                        <dt className="inline font-semibold text-ink">Evidence: </dt>
                        <dd className="inline font-serif-display text-graphite">
                          &ldquo;{amb.phrase}&rdquo;
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-semibold text-ink">Why it is unclear: </dt>
                        <dd className="inline text-graphite">{amb.issue}</dd>
                      </div>
                      <div>
                        <dt className="inline font-semibold text-ink">Decision needed: </dt>
                        <dd className="inline text-graphite">{amb.clarification}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-ink">
                          Clarification {ambQuestions.length > 1 ? "questions" : "question"}:
                        </dt>
                        <dd className="mt-1">
                          {ambQuestions.length === 1 ? (
                            <span className="text-ink">{ambQuestions[0]}</span>
                          ) : (
                            <ol className="list-decimal space-y-1 pl-5 text-ink">
                              {ambQuestions.map((qText, idx) => (
                                <li key={idx}>{qText}</li>
                              ))}
                            </ol>
                          )}
                        </dd>
                      </div>
                      {examples.length > 0 && (
                        <div>
                          <dt className="inline font-semibold text-ink">Possible scenarios: </dt>
                          <dd className="inline text-graphite">{examples.join(" · ")}</dd>
                        </div>
                      )}
                      {amb.riskIfUnresolved && (
                        <div>
                          <dt className="inline font-semibold text-missing">Potential risk: </dt>
                          <dd className="inline text-graphite">{amb.riskIfUnresolved}</dd>
                        </div>
                      )}
                    </dl>

                    {matchingQ && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onOpenQuestions([matchingQ.id])}
                        >
                          Answer in Questions
                        </Button>
                      </div>
                    )}
                  </article>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
}

function ActionRow({
  action,
  index,
  done,
  onToggle,
  onDecide,
  onOpenQuestions,
}: {
  action: NextAction;
  index: number;
  done: boolean;
  onToggle: () => void;
  onDecide: (text: string) => void;
  onOpenQuestions: () => void;
}) {
  const [deciding, setDeciding] = useState(false);
  const [decision, setDecision] = useState("");
  const kind = KIND[action.kind];
  const Icon = kind.icon;

  return (
    <li
      style={{ "--i": index } as React.CSSProperties}
      className={cn(
        "rounded-[var(--radius-panel)] border bg-surface p-4 transition-colors",
        done ? "border-rule opacity-70" : action.priority === "high" ? "border-rule-strong" : "border-rule"
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={done}
          aria-label={done ? `Mark "${action.title}" as not done` : `Mark "${action.title}" as done`}
          className={cn(
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
            done ? "border-confirmed bg-confirmed text-surface" : "border-rule-strong hover:border-ink"
          )}
        >
          {done && <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn("text-[15px] font-semibold text-ink", done && "line-through decoration-graphite/60")}>
              {action.title}
            </span>
            {action.priority === "high" && !done && (
              <span className="rounded-full bg-missing-wash px-2 py-0.5 text-[12px] font-semibold text-missing">Do first</span>
            )}
          </p>
          <p className="mt-1 text-[14px] leading-relaxed text-graphite">{action.detail}</p>
          {!done && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-[13px] text-graphite">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {kind.label}
              </span>
              {action.kind === "ask_client" ? (
                <Button size="sm" variant="secondary" onClick={onOpenQuestions}>
                  {action.questionIds.length > 0
                    ? `Review ${action.questionIds.length} question${action.questionIds.length === 1 ? "" : "s"}`
                    : "Open questions"}
                </Button>
              ) : action.kind === "decide" ? (
                <Button size="sm" variant="secondary" onClick={() => setDeciding((d) => !d)} aria-expanded={deciding}>
                  Record your decision
                </Button>
              ) : (
                <Button size="sm" variant="secondary" onClick={onToggle}>
                  Mark done
                </Button>
              )}
            </div>
          )}
          {done && (
            <button
              type="button"
              onClick={onToggle}
              className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-graphite hover:text-ink"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Undo
            </button>
          )}
          <div className="expand" data-open={deciding && !done} inert={!(deciding && !done)}>
            <div>
              <form
                className="mt-3 flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!decision.trim()) return;
                  onDecide(decision.trim());
                  setDecision("");
                  setDeciding(false);
                }}
              >
                <label className="sr-only" htmlFor={`decision-${action.id}`}>
                  Your decision
                </label>
                <input
                  id={`decision-${action.id}`}
                  value={decision}
                  onChange={(e) => setDecision(e.target.value)}
                  placeholder="e.g. Fixed price, paid 50% upfront"
                  tabIndex={deciding ? 0 : -1}
                  className="h-9 min-w-0 flex-1 rounded-[var(--radius-control)] border border-rule-strong bg-surface px-3 text-[14px] text-ink placeholder:text-graphite/70 focus:border-action focus:ring-3 focus:ring-action-soft focus:outline-none"
                />
                <Button type="submit" size="sm" disabled={!decision.trim()} tabIndex={deciding ? 0 : -1}>
                  Save to brief
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

function FactRow({ fact }: { fact: KeyFact }) {
  const status = FACT_STATUS[fact.status];
  return (
    <div className="grid grid-cols-[minmax(0,10rem)_1fr] gap-3 px-4 py-3 text-[14px]">
      <dt className="flex items-center gap-2 font-medium text-graphite">
        <StatusDot status={status} />
        {fact.label}
      </dt>
      <dd className="min-w-0 text-ink">
        {fact.status === "not_stated" ? (
          <span className="text-missing">Not stated</span>
        ) : (
          <>
            <span className={fact.status === "unclear" ? "mark mark-unclear" : undefined}>{fact.value ?? "Mentioned"}</span>
            {fact.status === "unclear" && <span className="sr-only"> (unclear)</span>}
            {fact.evidence && fact.evidenceVerified && fact.evidence !== fact.value && (
              <span className="font-serif-display mt-0.5 block truncate text-[14px] text-graphite" title={fact.evidence}>
                &ldquo;{fact.evidence}&rdquo;
              </span>
            )}
          </>
        )}
      </dd>
    </div>
  );
}
