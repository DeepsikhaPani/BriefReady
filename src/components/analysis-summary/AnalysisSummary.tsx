import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Cpu,
  Bot,
  ListChecks,
  MessageSquareWarning,
} from "lucide-react";
import { AnalysisResult } from "@/types/analysis";

interface AnalysisSummaryProps {
  analysis: AnalysisResult;
}

export function AnalysisSummary({ analysis }: AnalysisSummaryProps) {
  const { summary, analysisMode, providerLabel, fallbackReason } = analysis;

  return (
    <div className="space-y-3 animate-fade-up">
      {/* Mode indicator banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ${
          analysisMode === "ai"
            ? "border-action/25 bg-sunk text-action"
            : "border-unclear/35 bg-unclear-wash/80 text-unclear"
        }`}
      >
        <div className="flex items-center gap-2">
          {analysisMode === "ai" ? (
            <Bot className="h-4 w-4 shrink-0 text-action" aria-hidden="true" />
          ) : (
            <Cpu className="h-4 w-4 shrink-0 text-unclear" aria-hidden="true" />
          )}
          <span className="font-semibold">{providerLabel}</span>
          {fallbackReason && (
            <span className="text-unclear">— {fallbackReason}</span>
          )}
        </div>
        <span className="tabular-nums text-[12px] font-medium opacity-80">
          Analysed {new Date(analysis.analyzedAt).toLocaleTimeString()}
        </span>
      </div>

      {/* Summary metric cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-rule-strong/70 bg-surface p-4 transition-shadow">
          <div className="flex items-center justify-between text-xs font-medium text-graphite">
            <span>Total Items</span>
            <ListChecks className="h-4 w-4 text-graphite" aria-hidden="true" />
          </div>
          <p className="font-display tabular-nums mt-1.5 text-[28px] leading-[34px] font-semibold tracking-tight text-ink">
            {summary.totalRequirements}
          </p>
        </div>

        <div className="rounded-xl border border-confirmed/90 bg-confirmed-wash/40 p-4 transition-shadow">
          <div className="flex items-center justify-between text-xs font-medium text-confirmed">
            <span>Confirmed</span>
            <CheckCircle2 className="h-4 w-4 text-confirmed" aria-hidden="true" />
          </div>
          <p className="font-display tabular-nums mt-1.5 text-[28px] leading-[34px] font-semibold tracking-tight text-confirmed">
            {summary.confirmedCount}
          </p>
        </div>

        <div className="rounded-xl border border-unclear/90 bg-unclear-wash/40 p-4 transition-shadow">
          <div className="flex items-center justify-between text-xs font-medium text-unclear">
            <span>Unclear</span>
            <AlertTriangle className="h-4 w-4 text-unclear" aria-hidden="true" />
          </div>
          <p className="font-display tabular-nums mt-1.5 text-[28px] leading-[34px] font-semibold tracking-tight text-unclear">
            {summary.unclearCount}
          </p>
        </div>

        <div className="rounded-xl border border-missing/90 bg-missing-wash/40 p-4 transition-shadow">
          <div className="flex items-center justify-between text-xs font-medium text-missing">
            <span>Missing Decisions</span>
            <HelpCircle className="h-4 w-4 text-missing" aria-hidden="true" />
          </div>
          <p className="font-display tabular-nums mt-1.5 text-[28px] leading-[34px] font-semibold tracking-tight text-missing">
            {summary.missingCount}
          </p>
        </div>

        <div className="col-span-2 rounded-xl border border-rule-strong/70 bg-surface p-4 transition-shadow sm:col-span-1">
          <div className="flex items-center justify-between text-xs font-medium text-graphite">
            <span>High-Priority Qs</span>
            <MessageSquareWarning className="h-4 w-4 text-missing" aria-hidden="true" />
          </div>
          <p className="font-display tabular-nums mt-1.5 text-[28px] leading-[34px] font-semibold tracking-tight text-ink">
            {summary.highPriorityQuestionsCount}
          </p>
        </div>
      </div>

      {/* Status Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-rule-strong/60 bg-surface px-4 py-2.5 text-xs text-graphite">
        <span className="font-semibold text-ink">Status Legend:</span>
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-confirmed" aria-hidden="true" />
          <strong className="text-confirmed">Confirmed:</strong> Explicitly stated with exact quote
        </span>
        <span className="inline-flex items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 text-unclear" aria-hidden="true" />
          <strong className="text-unclear">Unclear:</strong> Mentioned, but ambiguous or conditional
        </span>
        <span className="inline-flex items-center gap-1.5">
          <HelpCircle className="h-3.5 w-3.5 text-missing" aria-hidden="true" />
          <strong className="text-missing">Missing:</strong> Critical decision absent from request
        </span>
      </div>
    </div>
  );
}
