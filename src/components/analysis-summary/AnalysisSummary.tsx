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
            ? "border-[#2563eb]/25 bg-[#eff4ff] text-[#00174b]"
            : "border-amber-200 bg-amber-50/80 text-amber-900"
        }`}
      >
        <div className="flex items-center gap-2">
          {analysisMode === "ai" ? (
            <Bot className="h-4 w-4 shrink-0 text-[#2563eb]" aria-hidden="true" />
          ) : (
            <Cpu className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          )}
          <span className="font-semibold">{providerLabel}</span>
          {fallbackReason && (
            <span className="text-amber-800">— {fallbackReason}</span>
          )}
        </div>
        <span className="tabular-nums text-[11px] font-medium opacity-80">
          Analysed {new Date(analysis.analyzedAt).toLocaleTimeString()}
        </span>
      </div>

      {/* Summary metric cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-[#c3c6d7]/70 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-[#434655]">
            <span>Total Items</span>
            <ListChecks className="h-4 w-4 text-[#737686]" aria-hidden="true" />
          </div>
          <p className="font-display tabular-nums mt-1.5 text-[28px] leading-[34px] font-semibold tracking-tight text-[#0d1c2e]">
            {summary.totalRequirements}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/40 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
            <span>Confirmed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="font-display tabular-nums mt-1.5 text-[28px] leading-[34px] font-semibold tracking-tight text-emerald-900">
            {summary.confirmedCount}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200/90 bg-amber-50/40 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-amber-800">
            <span>Unclear</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="font-display tabular-nums mt-1.5 text-[28px] leading-[34px] font-semibold tracking-tight text-amber-900">
            {summary.unclearCount}
          </p>
        </div>

        <div className="rounded-xl border border-rose-200/90 bg-rose-50/40 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-rose-800">
            <span>Missing Decisions</span>
            <HelpCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
          </div>
          <p className="font-display tabular-nums mt-1.5 text-[28px] leading-[34px] font-semibold tracking-tight text-rose-900">
            {summary.missingCount}
          </p>
        </div>

        <div className="col-span-2 rounded-xl border border-[#c3c6d7]/70 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-md sm:col-span-1">
          <div className="flex items-center justify-between text-xs font-medium text-[#434655]">
            <span>High-Priority Qs</span>
            <MessageSquareWarning className="h-4 w-4 text-rose-500" aria-hidden="true" />
          </div>
          <p className="font-display tabular-nums mt-1.5 text-[28px] leading-[34px] font-semibold tracking-tight text-[#0d1c2e]">
            {summary.highPriorityQuestionsCount}
          </p>
        </div>
      </div>

      {/* Status Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-[#c3c6d7]/60 bg-white px-4 py-2.5 text-xs text-[#434655]">
        <span className="font-semibold text-[#0d1c2e]">Status Legend:</span>
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          <strong className="text-emerald-800">Confirmed:</strong> Explicitly stated with exact quote
        </span>
        <span className="inline-flex items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          <strong className="text-amber-800">Unclear:</strong> Mentioned, but ambiguous or conditional
        </span>
        <span className="inline-flex items-center gap-1.5">
          <HelpCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
          <strong className="text-rose-800">Missing:</strong> Critical decision absent from request
        </span>
      </div>
    </div>
  );
}
