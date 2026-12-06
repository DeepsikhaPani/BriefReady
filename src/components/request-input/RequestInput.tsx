"use client";

import { useEffect, useState } from "react";
import {
  FileText,
  Sparkles,
  Trash2,
  Loader2,
  AlertCircle,
  Zap,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  AlertTriangle,
  ClipboardCheck,
} from "lucide-react";
import { MAX_REQUEST_LENGTH, MIN_REQUEST_LENGTH } from "@/lib/schemas/analysis";
import { SAMPLE_BAKERY_REQUEST } from "@/lib/sample-request";

interface RequestInputProps {
  value: string;
  onChange: (value: string) => void;
  onAnalyze: () => void;
  onLoadSample: () => void;
  onClear: () => void;
  isLoading: boolean;
  error: string | null;
}

const EXAMPLE_PRESETS = [
  {
    id: "website",
    label: "Website Development",
    text: SAMPLE_BAKERY_REQUEST,
  },
  {
    id: "ecommerce",
    label: "E-commerce Platform",
    text: "We need an online store for our specialty coffee roastery. Customers should be able to browse single-origin beans, select grind size and subscription frequency, and pay via Stripe or Apple Pay. We also need an admin dashboard to manage inventory and shipping labels.",
  },
  {
    id: "mobile",
    label: "Mobile Application",
    text: "Looking to build an iOS and Android fitness coaching app. Users should log daily workouts, watch short form-check videos, and message their assigned coach. We need push notifications for workout reminders and a clean dark-mode-friendly interface.",
  },
  {
    id: "bms",
    label: "Business Management System",
    text: "We want a custom internal business management system for our 40-person logistics company. It needs role-based access for dispatchers and drivers, real-time delivery status tracking, automated PDF invoicing, and a weekly revenue summary.",
  },
] as const;

const ANALYSIS_STAGES = [
  {
    id: "reading",
    label: "Reading client requirements",
    shortLabel: "Reading reqs...",
    icon: BookOpen,
    color: "text-[#2563eb]",
  },
  {
    id: "extracting",
    label: "Extracting confirmed information",
    shortLabel: "Extracting info...",
    icon: CheckCircle2,
    color: "text-[#059669]",
  },
  {
    id: "ambiguities",
    label: "Identifying ambiguous statements",
    shortLabel: "Ambiguities...",
    icon: HelpCircle,
    color: "text-[#4b41e1]",
  },
  {
    id: "missing",
    label: "Detecting missing decisions",
    shortLabel: "Missing info...",
    icon: AlertTriangle,
    color: "text-[#6a1edb]",
  },
  {
    id: "preparing",
    label: "Preparing structured brief",
    shortLabel: "Preparing brief",
    icon: ClipboardCheck,
    color: "text-[#2563eb]",
  },
] as const;

export function RequestInput({
  value,
  onChange,
  onAnalyze,
  onLoadSample,
  onClear,
  isLoading,
  error,
}: RequestInputProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [activeStageIdx, setActiveStageIdx] = useState<number>(-1);

  const charCount = value.length;
  const trimmedLen = value.trim().length;
  const isTooLong = charCount > MAX_REQUEST_LENGTH;
  const canSubmit =
    !isLoading && trimmedLen >= MIN_REQUEST_LENGTH && !isTooLong;

  // Reset confirmClear automatically after 3 seconds
  useEffect(() => {
    if (!confirmClear) return;
    const timer = setTimeout(() => setConfirmClear(false), 3000);
    return () => clearTimeout(timer);
  }, [confirmClear]);

  // Advance through in-progress stages honestly while backend request is in flight.
  // Never marks the final stage ("Preparing structured brief") complete before backend returns.
  useEffect(() => {
    if (!isLoading) {
      const resetTimer = setTimeout(() => setActiveStageIdx(-1), 0);
      return () => clearTimeout(resetTimer);
    }
    const startTimer = setTimeout(() => setActiveStageIdx(0), 0);
    const interval = setInterval(() => {
      setActiveStageIdx((prev) => (prev < 3 ? prev + 1 : prev));
    }, 900);
    return () => {
      clearTimeout(startTimer);
      clearInterval(interval);
    };
  }, [isLoading]);

  const handleClearClick = () => {
    if (trimmedLen > 120 && !confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    onClear();
  };

  return (
    <div className="editor-card rounded-2xl border border-[#c3c6d7]/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_1px_2px_rgba(15,23,42,0.02)] transition-all duration-300 sm:p-6">
      {/* Card Header */}
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-[#0d1c2e]">
            What does your client need?
          </h2>
          <p className="mt-0.5 text-[13px] text-[#434655]">
            Paste an email, WhatsApp thread, or rough meeting notes below.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setConfirmClear(false);
              onLoadSample();
            }}
            disabled={isLoading}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#c3c6d7]/80 bg-white px-3 py-1.5 text-xs font-medium text-[#0d1c2e] transition-all duration-200 hover:bg-[#eff4ff] active:scale-95 disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-[#2563eb]" aria-hidden="true" />
            <span>Load Sample Request</span>
          </button>
          <button
            type="button"
            onClick={handleClearClick}
            disabled={isLoading || charCount === 0}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all duration-200 active:scale-95 disabled:opacity-40 ${
              confirmClear
                ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
                : "border-[#c3c6d7]/60 bg-white text-[#434655] hover:bg-rose-50/70 hover:text-rose-700"
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{confirmClear ? "Confirm Clear?" : "Clear"}</span>
          </button>
        </div>
      </div>

      {/* Spacious Textarea */}
      <div className="relative">
        <label htmlFor="project-request-input" className="sr-only">
          Client Project Request
        </label>
        <textarea
          id="project-request-input"
          rows={8}
          value={value}
          onChange={(e) => {
            setConfirmClear(false);
            onChange(e.target.value);
          }}
          disabled={isLoading}
          maxLength={MAX_REQUEST_LENGTH}
          placeholder={`Example: "Build a modern website for our local bakery. It should have a homepage, menu page, and contact page. Customers should be able to view our products and contact us through a form. Make the design simple and attractive. We need it quickly. We will provide the product photographs."`}
          className="min-h-[210px] w-full resize-y rounded-xl border border-[#c3c6d7]/70 bg-[#f8f9ff]/70 p-4 text-sm leading-relaxed text-[#0d1c2e] placeholder:text-[#737686] transition-colors duration-200 focus:border-[#2563eb] focus:bg-white focus:outline-none focus:ring-0 disabled:opacity-60"
        />
      </div>

      {/* Footer Bar: Character Counter & Primary CTA */}
      <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span
            className={`tabular-nums font-medium ${
              isTooLong ? "text-rose-600" : "text-[#434655]"
            }`}
          >
            {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters
          </span>
          <span className="hidden h-3 w-px bg-[#c3c6d7]/60 sm:inline-block" />
          <span className="hidden items-center gap-1 font-medium text-[#434655] sm:inline-flex">
            <Zap className="h-3.5 w-3.5 text-[#2563eb]" aria-hidden="true" />
            Zero hallucination mode
          </span>
          {trimmedLen > 0 && trimmedLen < MIN_REQUEST_LENGTH && (
            <span className="font-medium text-amber-700">
              Enter at least {MIN_REQUEST_LENGTH} characters
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onAnalyze}
          disabled={!canSubmit}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#4b41e1] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:shadow-[0_6px_20px_-4px_rgba(37,99,235,0.45)] hover:opacity-95 active:scale-95 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Analysing Request...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Analyse Request</span>
            </>
          )}
        </button>
      </div>

      {/* Contextual Example Prompt Chips */}
      <div className="mt-5 border-t border-[#c3c6d7]/50 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-[#434655]">
            Try an example:
          </span>
          {EXAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={isLoading}
              onClick={() => {
                setConfirmClear(false);
                onChange(preset.text);
              }}
              className="rounded-full border border-[#c3c6d7]/60 bg-[#eff4ff] px-3 py-1 text-xs font-medium text-[#0d1c2e] transition-all duration-200 hover:border-[#2563eb]/40 hover:bg-[#dbe1ff]/70 active:scale-95 disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Analysis Pipeline Preview / Live Progress */}
      <div
        role={isLoading ? "status" : undefined}
        aria-live={isLoading ? "polite" : undefined}
        className="mt-4 rounded-xl border border-[#c3c6d7]/50 bg-[#eff4ff]/65 p-3.5 transition-colors duration-300"
      >
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#434655]">
            {isLoading ? "Live Analysis Pipeline" : "Analysis Pipeline Preview"}
          </span>
          {isLoading ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563eb]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#2563eb] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#2563eb]" />
              </span>
              Analysing...
            </span>
          ) : error ? (
            <span className="text-xs font-semibold text-rose-600">
              Attention needed
            </span>
          ) : (
            <span className="text-xs font-medium text-[#2563eb]">Ready</span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {ANALYSIS_STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const isActive = isLoading && activeStageIdx === idx;
            const isPassed = isLoading && activeStageIdx > idx;
            return (
              <div
                key={stage.id}
                title={stage.label}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-all duration-300 ${
                  isActive
                    ? "border-[#2563eb] bg-[#dbe1ff]/50 font-medium text-[#0d1c2e] shadow-xs"
                    : isPassed
                    ? "border-[#2563eb]/40 bg-white text-[#0d1c2e]"
                    : "border-[#c3c6d7]/50 bg-white text-[#434655]"
                }`}
              >
                {isActive ? (
                  <Loader2
                    className="h-3.5 w-3.5 shrink-0 animate-spin text-[#2563eb]"
                    aria-hidden="true"
                  />
                ) : (
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${stage.color}`}
                    aria-hidden="true"
                  />
                )}
                <span>{stage.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="font-semibold">Could not complete analysis</p>
            <p>{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}
