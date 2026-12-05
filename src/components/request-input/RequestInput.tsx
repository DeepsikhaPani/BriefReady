"use client";

import {
  FileText,
  Sparkles,
  Trash2,
  Loader2,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { MAX_REQUEST_LENGTH, MIN_REQUEST_LENGTH } from "@/lib/schemas/analysis";

interface RequestInputProps {
  value: string;
  onChange: (value: string) => void;
  onAnalyze: () => void;
  onLoadSample: () => void;
  onClear: () => void;
  isLoading: boolean;
  error: string | null;
}

export function RequestInput({
  value,
  onChange,
  onAnalyze,
  onLoadSample,
  onClear,
  isLoading,
  error,
}: RequestInputProps) {
  const charCount = value.length;
  const trimmedLen = value.trim().length;
  const isTooLong = charCount > MAX_REQUEST_LENGTH;
  const canSubmit =
    !isLoading && trimmedLen >= MIN_REQUEST_LENGTH && !isTooLong;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-2 text-center sm:text-left">
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Evidence-Linked Requirements Analysis
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Turn vague client requests into clear, actionable briefs
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
          Paste an email, WhatsApp message, or project note below. BriefReady
          separates <strong className="font-semibold text-slate-800">confirmed facts</strong> from{" "}
          <strong className="font-semibold text-slate-800">unclear wording</strong> and{" "}
          <strong className="font-semibold text-slate-800">missing decisions</strong>—without inventing requirements.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="project-request-input"
            className="text-sm font-semibold text-slate-800"
          >
            Client Project Request
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onLoadSample}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              Load Sample Request
            </button>
            <button
              type="button"
              onClick={onClear}
              disabled={isLoading || charCount === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        </div>

        <textarea
          id="project-request-input"
          rows={8}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={isLoading}
          placeholder={`Example: "Build a modern website for our local bakery. It should have a homepage, menu page, and contact page. Customers should be able to view our products and contact us through a form. Make the design simple and attractive. We need it quickly. We will provide the product photographs."`}
          className="w-full resize-y rounded-lg border border-slate-300 bg-slate-50/50 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60"
        />

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <span
              className={
                isTooLong
                  ? "font-medium text-rose-600"
                  : "text-slate-500"
              }
            >
              {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters
            </span>
            {trimmedLen > 0 && trimmedLen < MIN_REQUEST_LENGTH && (
              <span className="text-amber-700">
                Enter at least {MIN_REQUEST_LENGTH} characters to analyse
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onAnalyze}
            disabled={!canSubmit}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Analysing Request...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Analyse Request
              </>
            )}
          </button>
        </div>

        {isLoading && (
          <div
            role="status"
            className="mt-4 flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">Analysing client request...</p>
              <p className="text-blue-700">
                Extracting stated requirements, verifying verbatim evidence quotations, detecting ambiguous wording, and prioritising clarification questions.
              </p>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">Could not complete analysis</p>
              <p>{error}</p>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white/80 p-4 text-xs text-slate-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-slate-700">Privacy &amp; Data Handling:</strong>{" "}
          No account is required and submitted requests are not stored in a database or exposed in URLs.
          If an external AI provider is configured on the server, your request text is sent to that provider solely to generate the analysis; otherwise, BriefReady runs locally in Heuristic Fallback Mode. Use{" "}
          <span className="font-medium text-slate-700">Clear</span> or{" "}
          <span className="font-medium text-slate-700">New Analysis</span> at any time to wipe the current session.
        </p>
      </div>
    </div>
  );
}
