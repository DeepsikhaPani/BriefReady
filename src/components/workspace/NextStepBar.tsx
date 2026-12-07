"use client";

import { ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { cn } from "@/lib/cn";
import type { NextStep } from "@/lib/workspace/stages";
import { STAGE_LABELS } from "@/lib/workspace/stages";

/**
 * The one thing to do next, so no screen is a dead end. "bar" is pinned above the tab bar on
 * phones; "card" sits in the desktop sidebar.
 */
export function NextStepBar({
  step,
  currentStage,
  onAct,
  busy,
  variant = "bar",
  className,
}: {
  step: NextStep;
  currentStage: string;
  onAct: () => void;
  busy?: boolean;
  variant?: "bar" | "card";
  className?: string;
}) {
  const Icon = step.tone === "done" ? CheckCircle2 : step.tone === "waiting" ? Clock : ArrowRight;
  const elsewhere = step.stage !== currentStage;
  const buttonClass = cn(
    "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] px-4 text-[15px] font-semibold transition-colors disabled:opacity-50",
    step.tone === "action"
      ? "bg-action text-action-ink hover:bg-action-hover"
      : "border border-rule-strong bg-surface text-ink hover:bg-sunk"
  );
  const buttonContent = (
    <>
      {step.cta}
      {elsewhere && <span className="sr-only"> (goes to {STAGE_LABELS[step.stage]})</span>}
      {step.tone === "action" && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
    </>
  );

  if (variant === "card") {
    return (
      <section
        aria-label="Next step"
        className={cn("rounded-[var(--radius-panel)] border border-rule bg-paper p-3", className)}
      >
        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-graphite">
          <Icon
            className={cn(
              "h-4 w-4 shrink-0",
              step.tone === "done" ? "text-confirmed" : step.tone === "waiting" ? "text-graphite" : "text-action"
            )}
            aria-hidden="true"
          />
          Next step
        </p>
        <p className="mt-1.5 text-[15px] leading-snug font-semibold text-ink">{step.title}</p>
        {step.detail && <p className="mt-1 text-[14px] leading-snug text-graphite">{step.detail}</p>}
        <button type="button" onClick={onAct} disabled={busy} className={cn(buttonClass, "mt-3 w-full justify-center")}>
          {buttonContent}
        </button>
      </section>
    );
  }

  return (
    <div
      role="region"
      aria-label="Next step"
      className={cn(
        "border-t border-rule bg-surface/95 backdrop-blur-sm",
        className
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 sm:px-6 lg:px-10">
        <Icon
          className={cn(
            "hidden h-5 w-5 shrink-0 sm:block",
            step.tone === "done" ? "text-confirmed" : step.tone === "waiting" ? "text-graphite" : "text-action"
          )}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-ink">
            <span className="sr-only">Next step: </span>
            {step.title}
          </p>
          {step.detail && <p className="hidden truncate text-[14px] text-graphite sm:block">{step.detail}</p>}
        </div>
        <button type="button" onClick={onAct} disabled={busy} className={buttonClass}>
          {buttonContent}
        </button>
      </div>
    </div>
  );
}
