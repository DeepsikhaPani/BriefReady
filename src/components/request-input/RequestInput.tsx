"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, ClipboardPaste, FileUp, Loader2, RotateCcw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MAX_REQUEST_LENGTH, MIN_REQUEST_LENGTH } from "@/lib/schemas/analysis";
import { SAMPLE_BAKERY_REQUEST, SAMPLE_NORTHWIND_REQUEST } from "@/lib/sample-request";
import { ACCEPTED_REQUEST_FILES, MAX_REQUEST_FILE_BYTES, extractRequestText } from "@/lib/request/import-file";

interface RequestInputProps {
  value: string;
  onChange: (value: string) => void;
  onAnalyze: () => void;
  onLoadSample: () => void;
  onClear: () => void;
  isLoading: boolean;
  error: string | null;
  /** Stops an analysis that is still running. */
  onCancel?: () => void;
  /** True before the user has analyzed anything: shows how BriefReady works. */
  firstRun?: boolean;
}

const EXAMPLE_PRESETS = [
  {
    id: "redesign",
    label: "Logistics site redesign",
    text: SAMPLE_NORTHWIND_REQUEST,
  },
  {
    id: "website",
    label: "Bakery website",
    text: SAMPLE_BAKERY_REQUEST,
  },
  {
    id: "ecommerce",
    label: "Coffee shop store",
    text: "We need an online store for our specialty coffee roastery. Customers should be able to browse single-origin beans, select grind size and subscription frequency, and pay via Stripe or Apple Pay. We also need an admin dashboard to manage inventory and shipping labels.",
  },
  {
    id: "mobile",
    label: "Fitness app",
    text: "Looking to build an iOS and Android fitness coaching app. Users should log daily workouts, watch short form-check videos, and message their assigned coach. We need push notifications for workout reminders and a clean dark-mode-friendly interface.",
  },
  {
    id: "bms",
    label: "Dispatch system",
    text: "We want a custom internal business management system for our 40-person logistics company. It needs role-based access for dispatchers and drivers, real-time delivery status tracking, automated PDF invoicing, and a weekly revenue summary.",
  },
] as const;

const ANALYSIS_STAGES = [
  { id: "reading", label: "Reading the request" },
  { id: "extracting", label: "Finding confirmed requirements" },
  { id: "ambiguities", label: "Flagging vague wording" },
  { id: "missing", label: "Spotting missing decisions" },
  { id: "preparing", label: "Writing the brief" },
] as const;

export function RequestInput({
  value,
  onChange,
  onAnalyze,
  onLoadSample,
  onClear,
  isLoading,
  error,
  onCancel,
  firstRun,
}: RequestInputProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [fileNote, setFileNote] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const importFile = async (file: File) => {
    if (file.size > MAX_REQUEST_FILE_BYTES) {
      setFileNote({ ok: false, text: "That file is over 512 KB. Paste the relevant part instead." });
      return;
    }
    const result = extractRequestText(file.name, await file.text());
    if (!result.ok) {
      setFileNote({ ok: false, text: result.error });
      return;
    }
    onChange(result.text);
    setFileNote({ ok: true, text: `Loaded ${file.name}. Check it, then analyze.` });
  };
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
    <section
      aria-labelledby="request-heading"
      className="editor-card rounded-xl border border-rule bg-surface p-5 transition-colors sm:p-6"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        const file = e.dataTransfer.files?.[0];
        if (!file) return;
        e.preventDefault();
        void importFile(file);
      }}
    >
      {firstRun && (
        <ol aria-label="How it works" className="mb-5 grid gap-2 border-b border-rule pb-5 text-[14px] sm:grid-cols-3">
          {[
            ["Paste the client's message", "Email, chat or call notes, as you got them."],
            ["See what's unclear", "Each requirement is checked against their words."],
            ["Ask, then get sign-off", "Send the questions and a review link to approve."],
          ].map(([title, text], i) => (
            <li key={title} className="flex gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sunk text-[14px] font-semibold text-ink tabular-nums">
                {i + 1}
              </span>
              <span>
                <span className="block font-semibold text-ink">{title}</span>
                <span className="text-graphite">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 id="request-heading" className="text-[22px] font-semibold tracking-[-0.015em] text-ink">
            What did the client ask for?
          </h1>
          <p className="mt-1 text-[15px] text-graphite">
            Paste the email, chat thread or call notes exactly as you received them, or upload a .txt, .md or .eml file.
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
        <Button variant="quiet" size="sm" onClick={() => fileRef.current?.click()} disabled={isLoading} className="text-graphite">
          <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
          Upload
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPTED_REQUEST_FILES}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importFile(file);
          }}
        />
        <Button
          variant="quiet"
          size="sm"
          onClick={handleClearClick}
          disabled={isLoading || charCount === 0}
          className={confirmClear ? "text-missing hover:bg-missing-wash" : "text-graphite"}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          {confirmClear ? "Click again to clear" : "Clear"}
        </Button>
        </div>
      </div>
      {fileNote && (
        <p role="status" className={`mb-3 text-[14px] ${fileNote.ok ? "text-confirmed" : "text-missing"}`}>
          {fileNote.text}
        </p>
      )}

      <label htmlFor="project-request-input" className="sr-only">
        Client request
      </label>
      <textarea
        id="project-request-input"
        rows={9}
        value={value}
        onChange={(e) => {
          setConfirmClear(false);
          onChange(e.target.value);
        }}
        disabled={isLoading}
        aria-describedby="request-count"
        placeholder="Hi! We need a website for our bakery with a menu and a contact form. Something modern. We need it quickly..."
        className="font-serif-display min-h-[230px] w-full resize-y rounded-lg border border-rule-strong bg-surface p-4 text-[17px] leading-[1.65] text-ink placeholder:text-graphite transition-colors focus:border-action focus:ring-3 focus:ring-action-soft focus:outline-none disabled:opacity-60"
      />

      <div className="mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p id="request-count" className="text-[14px] text-graphite">
          <span className={`tabular-nums ${isTooLong ? "font-semibold text-missing" : ""}`}>
            {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters
          </span>
          {isTooLong && (
            <span role="alert" className="ml-2 text-missing">
              {(charCount - MAX_REQUEST_LENGTH).toLocaleString()} over the limit. Trim signatures or quoted replies before analyzing.
            </span>
          )}
          {trimmedLen > 0 && trimmedLen < MIN_REQUEST_LENGTH && (
            <span className="ml-2 text-unclear">Add at least {MIN_REQUEST_LENGTH} characters.</span>
          )}
        </p>
        <div className="flex shrink-0 gap-2">
          {isLoading && onCancel && (
            <Button variant="secondary" onClick={onCancel}>
              <X className="h-4 w-4" aria-hidden="true" />
              Cancel
            </Button>
          )}
          <Button onClick={onAnalyze} disabled={!canSubmit} loading={isLoading} size="md">
            {isLoading ? "Analyzing request" : "Analyze request"}
          </Button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-1 gap-y-2 border-t border-rule pt-4 text-[14px]">
        <span className="mr-2 inline-flex items-center gap-1.5 text-graphite">
          <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
          No message handy? Try a sample:
        </span>
        {EXAMPLE_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            disabled={isLoading}
            onClick={() => {
              setConfirmClear(false);
              if (preset.id === "website") onLoadSample();
              else onChange(preset.text);
            }}
            className="rounded-md px-2 py-1 font-medium text-action underline decoration-action/30 underline-offset-4 hover:decoration-action disabled:opacity-50"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {isLoading && (
        <ol role="status" aria-live="polite" className="mt-4 space-y-1.5 border-t border-rule pt-4 text-[14px]">
          {ANALYSIS_STAGES.map((stage, idx) => {
            const isActive = activeStageIdx === idx;
            const isPassed = activeStageIdx > idx;
            return (
              <li
                key={stage.id}
                className={`flex items-center gap-2.5 ${isActive ? "text-ink" : isPassed ? "text-graphite" : "text-graphite/80"}`}
              >
                <span className="flex h-4 w-4 items-center justify-center" aria-hidden="true">
                  {isActive ? (
                    <Loader2 className="h-4 w-4 animate-spin text-action" />
                  ) : isPassed ? (
                    <Check className="h-4 w-4 text-confirmed" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-rule-strong" />
                  )}
                </span>
                {stage.label}
              </li>
            );
          })}
        </ol>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-missing/35 bg-missing-wash px-4 py-3 text-[14px] text-missing"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="flex-1 space-y-0.5">
            <p className="font-semibold">The analysis didn&apos;t finish</p>
            <p>{error}</p>
            <p className="text-ink">Your text is still here, so nothing is lost.</p>
          </div>
          {canSubmit && (
            <Button size="sm" variant="secondary" onClick={onAnalyze} className="shrink-0">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Try again
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
