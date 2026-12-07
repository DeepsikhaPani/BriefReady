"use client";

import { Check, Circle, Clock } from "lucide-react";
import { cn } from "@/lib/cn";
import type { WorkspaceProject } from "@/types/project";
import { relativeTime } from "@/lib/workspace/stages";

interface Step {
  label: string;
  detail?: string;
  state: "done" | "current" | "todo" | "attention";
}

/** Where the client review stands: shared → answered → approved or changes requested. */
export function shareSteps(project: WorkspaceProject): Step[] {
  const questions = project.analysis?.clarificationQuestions ?? [];
  const answered = questions.filter((q) => project.questionStates[q.id]?.status === "answered").length;
  const fromClient = questions.filter((q) => project.questionStates[q.id]?.answeredBy === "client").length;
  const shared = Boolean(project.shareToken);
  const review = project.clientReview;

  const sharedStep: Step = shared
    ? { label: "Shared with the client", detail: review?.syncedAt ? `Last checked ${relativeTime(review.syncedAt)}` : undefined, state: "done" }
    : { label: "Share the review link", detail: "The client answers and signs off there. No account needed.", state: "current" };

  const answeredStep: Step = {
    label: `Questions answered: ${answered} of ${questions.length}`,
    detail: fromClient > 0 ? `${fromClient} answered by the client on the link` : undefined,
    state: !shared ? "todo" : questions.length === 0 || answered === questions.length ? "done" : "current",
  };

  let final: Step;
  if (project.status === "approved") final = { label: "Client approved the brief", state: "done", detail: review?.reviewerName ? `Signed off by ${review.reviewerName}` : undefined };
  else if (project.status === "changes_requested") final = { label: "Client asked for changes", state: "attention", detail: "See their requests above." };
  else final = { label: "Client sign-off", detail: shared ? "Waiting for the client." : undefined, state: shared ? "current" : "todo" };

  return [sharedStep, answeredStep, final];
}

export function ShareTimeline({ project }: { project: WorkspaceProject }) {
  const steps = shareSteps(project);
  return (
    <ol aria-label="Client review progress" className="grid gap-3 sm:grid-cols-3">
      {steps.map((s, i) => (
        <li
          key={i}
          aria-current={s.state === "current" ? "step" : undefined}
          className={cn(
            "flex gap-3 rounded-[var(--radius-panel)] border bg-surface p-3.5",
            s.state === "attention" ? "border-unclear/50" : s.state === "current" ? "border-action/40" : "border-rule"
          )}
        >
          <span
            className={cn(
              "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
              s.state === "done" && "bg-confirmed-wash text-confirmed",
              s.state === "current" && "bg-action-soft text-action",
              s.state === "attention" && "bg-unclear-wash text-unclear",
              s.state === "todo" && "bg-sunk text-graphite"
            )}
            aria-hidden="true"
          >
            {s.state === "done" ? <Check className="h-3.5 w-3.5" /> : s.state === "todo" ? <Circle className="h-3 w-3" /> : <Clock className="h-3.5 w-3.5" />}
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-ink">
              <span className="sr-only">
                {s.state === "done" ? "Done: " : s.state === "attention" ? "Needs you: " : s.state === "current" ? "In progress: " : "Not yet: "}
              </span>
              {s.label}
            </span>
            {s.detail && <span className="mt-0.5 block text-[14px] text-graphite">{s.detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
