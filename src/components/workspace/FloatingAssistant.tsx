"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, Check, Mic, Sparkles, Square, Volume2, VolumeX, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { AnalysisResult, VoiceTurnEntry } from "@/types/analysis";
import type { WorkspaceProject } from "@/types/project";
import { STAGE_LABELS, toStage } from "@/lib/workspace/stages";
import { isSafeToSend, prefillFor } from "@/lib/assistant/follow-ups";

export type AssistantAction =
  | { type: "answer_question"; questionId: string; answer: string }
  | { type: "record_decision"; text: string }
  | { type: "add_requirement"; title: string; description: string }
  | { type: "update_requirement"; requirementId: string; title?: string; description: string }
  /** The server still speaks the older section names; toStage() maps them. */
  | { type: "open_section"; section: string }
  | { type: "start_project"; name: string; requestText: string }
  | { type: "set_request"; text: string; mode?: "replace" | "append" }
  | { type: "analyze_request" };

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  actions?: Array<{ action: AssistantAction; state: "pending" | "applied" | "dismissed" }>;
  followUps?: string[];
}

interface FloatingAssistantProps {
  project: WorkspaceProject;
  analysis: AnalysisResult | null;
  /** Applies an approved action and returns a short confirmation. */
  onApply: (action: AssistantAction) => string | Promise<string>;
  onHistoryChange: (history: VoiceTurnEntry[]) => void;
  /** A floating panel opened from the round button in the corner. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Lifts the button and panel above the next-step bar, which is only pinned on phones. */
  aboveNextBar?: boolean;
  isAnalyzing?: boolean;
  analysisError?: string | null;
}

// Minimal Web Speech typings: the API is not in TypeScript's DOM lib yet.
interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionCtor = new () => Recognition;

function getRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface Starter {
  text: string;
  /** Put this in the box for the user to finish instead of sending it. */
  prefill?: string;
}
const STARTERS_WITH_ANALYSIS: Starter[] = [
  { text: "What should I do next?" },
  { text: "Which questions matter most?" },
  { text: "What are the biggest risks?" },
  { text: "Tell me what the client said…", prefill: "The client said " },
];
const STARTERS_EMPTY: Starter[] = [
  { text: "I need a website for my restaurant" },
  { text: "How does BriefReady work?" },
  { text: "What should I paste in?" },
];

/** Stop listening when nobody speaks for this long, so the mic is never left open by accident. */
const VOICE_IDLE_MS = 8000;
/** After some speech, a pause this long ends the turn. */
const VOICE_PAUSE_MS = 2500;

function describe(action: AssistantAction, analysis: AnalysisResult | null): string {
  switch (action.type) {
    case "answer_question": {
      const q = analysis?.clarificationQuestions.find((x) => x.id === action.questionId);
      return `Save answer "${action.answer}"${q ? ` to: ${q.question}` : ""}`;
    }
    case "record_decision":
      return `Record decision: ${action.text}`;
    case "add_requirement":
      return `Add requirement: ${action.title}`;
    case "update_requirement": {
      const r = analysis?.requirements.find((x) => x.id === action.requirementId);
      return `Rewrite "${r?.title ?? action.title ?? "requirement"}" as: ${action.description}`;
    }
    case "open_section":
      return `Open ${STAGE_LABELS[toStage(action.section) ?? "review"]}`;
    case "start_project":
      return `Start new project: "${action.name}"`;
    case "set_request":
      return action.mode === "append"
        ? "Added to the request"
        : "Set the request";
    case "analyze_request":
      return "Analyze the request";
  }
}

export function FloatingAssistant({
  project,
  analysis,
  onApply,
  onHistoryChange,
  open,
  onOpenChange,
  aboveNextBar = false,
  isAnalyzing = false,
  analysisError = null,
}: FloatingAssistantProps) {
  const [turns, setTurns] = useState<ChatTurn[]>(() =>
    project.voiceHistory.slice(-12).map((h) => ({ id: h.id, role: h.role, text: h.text }))
  );
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  // Off by default: speaking replies aloud should be an explicit choice.
  const [readAloud, setReadAloud] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);

  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const transcriptRef = useRef("");
  const projectIdRef = useRef(project.id);

  useEffect(() => {
    const t = setTimeout(() => setVoiceSupported(getRecognition() !== null), 0);
    return () => clearTimeout(t);
  }, []);

  // Each project has its own conversation.
  useEffect(() => {
    if (projectIdRef.current === project.id) return;
    projectIdRef.current = project.id;
    const t = setTimeout(() => {
      setTurns(project.voiceHistory.slice(-12).map((h) => ({ id: h.id, role: h.role, text: h.text })));
      setError(null);
    }, 0);
    return () => clearTimeout(t);
  }, [project.id, project.voiceHistory]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, busy]);

  const fabRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef(false);
  useEffect(() => {
    if (open) inputRef.current?.focus();
    else if (restoreFocusRef.current) {
      restoreFocusRef.current = false;
      fabRef.current?.focus();
    }
  }, [open]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  useEffect(() => () => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    recognitionRef.current?.abort();
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const speak = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.02;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  };

  const close = () => {
    onOpenChange(false);
    recognitionRef.current?.abort();
    stopSpeaking();
    restoreFocusRef.current = true;
  };

  const send = async (raw: string, mode: "voice" | "text") => {
    const message = raw.trim();
    if (!message || busy) return;
    setError(null);
    setInput("");
    const userTurn: ChatTurn = { id: crypto.randomUUID(), role: "user", text: message };
    const history = turns.slice(-8).map((t) => ({ role: t.role, text: t.text }));
    setTurns((prev) => [...prev, userTurn]);
    setBusy(true);

    const openQuestions = (analysis?.clarificationQuestions ?? []).filter(
      (q) => (project.questionStates[q.id]?.status ?? "open") === "open"
    );

    try {
      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: message.slice(0, 4000),
          projectName: project.name || "Untitled project",
          projectDescription: (analysis?.projectSummary ?? project.description).slice(0, 2000),
          requestText: project.requestText.slice(0, 15000),
          requirements: (analysis?.requirements ?? []).map((r) => ({
            id: r.id,
            title: r.title,
            status: r.status,
            category: r.category,
            description: r.description,
          })),
          openQuestions: openQuestions.map((q) => ({
            id: q.id,
            question: q.question,
            priority: q.priority,
            impactArea: q.impactArea,
          })),
          contradictions: project.contradictions
            .filter((c) => c.resolutionStatus === "open")
            .map((c) => ({ explanation: c.explanation, suggestedQuestion: c.suggestedQuestion })),
          risks: (analysis?.risks ?? []).map((r) => ({ title: r.title, severity: r.severity })),
          checklistSummary: {
            total: project.checklistTasks.length,
            completed: project.checklistTasks.filter((t) => t.completed || t.status === "completed").length,
          },
          keyFacts: (analysis?.keyFacts ?? []).map((f) => ({ label: f.label, value: f.value, status: f.status })),
          nextActions: (analysis?.nextActions ?? [])
            .filter((a) => !(project.doneActionIds ?? []).includes(a.id))
            .map((a) => a.title.slice(0, 200)),
          history,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(typeof json?.error === "string" ? json.error : "The assistant couldn't answer. Try again.");
        return;
      }
      const actions: AssistantAction[] = Array.isArray(json.actions) ? json.actions : [];
      const assistantTurn: ChatTurn = {
        id: crypto.randomUUID(),
        role: "assistant",
        text: String(json.reply ?? ""),
        followUps: Array.isArray(json.suggestedFollowUps) ? json.suggestedFollowUps.slice(0, 3) : [],
        actions: [],
      };
      // Navigation, request updates and analysis run straight away; edits to requirements,
      // decisions and questions wait for the user to approve them.
      const immediate: AssistantAction[] = [];
      for (const action of actions) {
        if (action.type === "open_section" || action.type === "set_request" || action.type === "analyze_request") {
          if (action.type === "analyze_request" && isAnalyzing) {
            assistantTurn.actions!.push({ action, state: "dismissed" });
            continue;
          }
          immediate.push(action);
          assistantTurn.actions!.push({ action, state: "applied" });
        } else {
          assistantTurn.actions!.push({ action, state: "pending" });
        }
      }
      setTurns((prev) => [...prev, assistantTurn]);
      if (mode === "voice" && readAloud && assistantTurn.text) speak(assistantTurn.text);

      const now = new Date().toISOString();
      onHistoryChange(
        [
          ...project.voiceHistory,
          { id: userTurn.id, role: "user" as const, text: message, timestamp: now, inputMode: mode },
          { id: assistantTurn.id, role: "assistant" as const, text: assistantTurn.text, timestamp: now, inputMode: mode },
        ].slice(-40)
      );

      // Show the reply first: an analysis can take a while and reports its own progress.
      for (const action of immediate) {
        if (action.type === "analyze_request") void onApply(action);
        else await onApply(action);
      }
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const Ctor = getRecognition();
    if (!Ctor) return;
    stopSpeaking();
    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = typeof navigator !== "undefined" ? navigator.language || "en-US" : "en-US";
    transcriptRef.current = "";
    const armIdle = (ms: number, noSpeech: boolean) => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        if (noSpeech) setError("Didn't hear anything, so the mic is off. Tap it to try again.");
        rec.stop();
      }, ms);
    };
    armIdle(VOICE_IDLE_MS, true);
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      transcriptRef.current = text;
      setInput(text);
      armIdle(VOICE_PAUSE_MS, false);
    };
    rec.onerror = (e) => {
      if (e?.error === "not-allowed" || e?.error === "service-not-allowed") {
        setError("Microphone access is blocked. Allow it in your browser's site settings, or type instead.");
      } else if (e?.error && e.error !== "aborted" && e.error !== "no-speech") {
        setError("Voice input stopped. Try again or type instead.");
      }
    };
    rec.onend = () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      setListening(false);
      recognitionRef.current = null;
      const said = transcriptRef.current.trim();
      if (said) void send(said, "voice");
    };
    recognitionRef.current = rec;
    setError(null);
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const resolveAction = (turnId: string, index: number, apply: boolean) => {
    const turn = turns.find((t) => t.id === turnId);
    const entry = turn?.actions?.[index];
    if (!entry || entry.state !== "pending") return;
    if (apply) onApply(entry.action);
    setTurns((prev) =>
      prev.map((t) =>
        t.id === turnId
          ? {
            ...t,
            actions: t.actions?.map((a, i) => (i === index ? { ...a, state: apply ? "applied" : "dismissed" } : a)),
          }
          : t
      )
    );
  };

  const prefill = (text: string) => {
    setInput(text);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(text.length, text.length);
    });
  };

  const starters = analysis ? STARTERS_WITH_ANALYSIS : STARTERS_EMPTY;
  const lastAssistant = [...turns].reverse().find((t) => t.role === "assistant");

  return (
    <>
      {!open && (
        <button
          ref={fabRef}
          type="button"
          onClick={() => onOpenChange(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls="assistant-panel"
          aria-label="Ask the assistant"
          className={cn(
            "group fixed right-4 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-ink px-3 text-[15px] font-semibold text-paper shadow-overlay transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action sm:right-6 sm:pr-5 sm:pl-4",
            aboveNextBar ? "bottom-[136px] md:bottom-6" : "bottom-[84px] md:bottom-6"
          )}
        >
          <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-action text-action-ink">
            <Mic className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="hidden sm:inline">Ask the assistant</span>
        </button>
      )}

      {open && (
        <div
          id="assistant-panel"
          role="dialog"
          aria-label="Project assistant"
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
          className={cn(
            "assistant-pop fixed right-3 z-50 flex w-[min(420px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[14px] border border-rule bg-surface shadow-overlay sm:right-6",
            aboveNextBar
              ? "bottom-[132px] h-[min(600px,calc(100dvh-150px))] md:bottom-6 md:h-[min(600px,calc(100dvh-6rem))]"
              : "bottom-[80px] h-[min(600px,calc(100dvh-100px))] md:bottom-6 md:h-[min(600px,calc(100dvh-6rem))]"
          )}
        >
          <div className="flex items-center justify-between border-b border-rule px-4 py-3">
            <div>
              <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                <Sparkles className="h-4 w-4 text-action" aria-hidden="true" />
                Assistant
              </p>
              <p className="text-[14px] text-graphite">
                {analysis ? `Knows "${analysis.projectTitle}"` : "Analyze a request to give it context"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setReadAloud((r) => !r);
                  if (readAloud) stopSpeaking();
                }}
                aria-pressed={readAloud}
                aria-label={readAloud ? "Stop reading voice replies aloud" : "Read voice replies aloud"}
                title={readAloud ? "Voice replies are read aloud" : "Voice replies are silent"}
                className="rounded-[var(--radius-control)] p-2 text-graphite hover:bg-sunk hover:text-ink"
              >
                {readAloud ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
              </button>
              <button
                type="button"
                onClick={close}
                aria-label="Close assistant"
                className="rounded-[var(--radius-control)] p-2 text-graphite hover:bg-sunk hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
            {turns.length === 0 && (
              <div className="fade-in">
                <p className="text-[15px] leading-relaxed text-ink">
                  Ask about this project, or tell me what the client said. I can save answers, record decisions and add
                  scope, and you approve each change.
                </p>
                <div className="mt-4 flex flex-col items-start gap-2">
                  {starters.map((s) => (
                    <button
                      key={s.text}
                      type="button"
                      onClick={() => (s.prefill ? prefill(s.prefill) : void send(s.text, "text"))}
                      className="rounded-full border border-rule-strong px-3 py-1.5 text-left text-[14px] text-ink transition-colors hover:bg-sunk"
                    >
                      {s.text}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {turns.map((turn) => (
              <div key={turn.id} className={cn("ws-enter flex", turn.role === "user" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[88%]", turn.role === "user" && "text-right")}>
                  <p
                    className={cn(
                      "inline-block rounded-[12px] px-3.5 py-2.5 text-left text-[15px] leading-relaxed whitespace-pre-line",
                      turn.role === "user" ? "bg-ink text-paper" : "bg-sunk text-ink"
                    )}
                  >
                    {turn.text}
                  </p>
                  {turn.actions && turn.actions.length > 0 && (
                    <ul className="mt-2 space-y-2">
                      {turn.actions.map((a, i) => (
                        <li key={i} className="rounded-[var(--radius-control)] border border-rule bg-surface p-2.5 text-[14px]">
                          <p className="text-ink">{describe(a.action, analysis)}</p>
                          {a.state === "pending" ? (
                            <div className="mt-2 flex gap-2">
                              <button
                                type="button"
                                onClick={() => resolveAction(turn.id, i, true)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] bg-action px-3 text-[14px] font-semibold text-action-ink hover:bg-action-hover"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                Apply
                              </button>
                              <button
                                type="button"
                                onClick={() => resolveAction(turn.id, i, false)}
                                className="inline-flex h-8 items-center rounded-[var(--radius-control)] px-3 text-[14px] font-medium text-graphite hover:bg-sunk"
                              >
                                Dismiss
                              </button>
                            </div>
                          ) : (
                            <p className={cn("mt-1 text-[14px]", a.state === "applied" ? "text-confirmed" : "text-graphite")}>
                              {a.state === "applied" ? "Done" : "Dismissed"}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex items-center gap-1.5 px-1 text-graphite" role="status">
                <span className="sr-only">Assistant is thinking</span>
                {[0, 1, 2].map((i) => (
                  <span key={i} className="voice-bar h-3 w-1 rounded-full bg-graphite/60" style={{ "--i": i } as React.CSSProperties} />
                ))}
              </div>
            )}

            {!busy && lastAssistant?.followUps && lastAssistant.followUps.length > 0 && turns.at(-1) === lastAssistant && (
              <div className="flex flex-wrap gap-1.5">
                {lastAssistant.followUps.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => (isSafeToSend(f) ? void send(f, "text") : prefill(prefillFor(f)))}
                    title={isSafeToSend(f) ? undefined : "Puts this in the box so you can finish it"}
                    className="rounded-full border border-rule-strong px-3 py-1 text-[14px] text-ink hover:bg-sunk"
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}

            {isAnalyzing && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-[var(--radius-control)] border border-rule bg-sunk px-3 py-2 text-[13px] text-ink"
              >
                <span className="h-2 w-2 animate-pulse rounded-full bg-action" aria-hidden="true" />
                <span>Analyzing your request… Review opens when it finishes.</span>
              </div>
            )}

            {(error || analysisError) && (
              <p role="alert" className="rounded-[var(--radius-control)] bg-missing-wash px-3 py-2 text-[14px] text-missing">
                {error ?? analysisError}
              </p>
            )}
          </div>

          <form
            className="border-t border-rule p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send(input, "text");
            }}
          >
            {(listening || speaking) && (
              <div className="mb-2 flex items-center justify-between rounded-[var(--radius-control)] bg-sunk px-3 py-1.5 text-[14px] text-ink">
                <span className="flex items-center gap-2">
                  <span className="flex h-4 items-center gap-0.5" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <span
                        key={i}
                        className={cn("voice-bar h-4 w-[3px] rounded-full", listening ? "bg-missing" : "bg-action")}
                        style={{ "--i": i } as React.CSSProperties}
                      />
                    ))}
                  </span>
                  {listening ? "Listening… speak, then pause" : "Reading the reply"}
                </span>
                {speaking && (
                  <button type="button" onClick={stopSpeaking} className="font-medium text-graphite hover:text-ink">
                    Stop
                  </button>
                )}
              </div>
            )}
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={toggleListening}
                disabled={!voiceSupported || busy}
                aria-pressed={listening}
                aria-label={listening ? "Stop listening" : "Speak to the assistant"}
                title={voiceSupported ? undefined : "Voice input isn't supported in this browser. Try Chrome or Edge."}
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  listening ? "voice-pulse bg-missing text-surface" : "bg-sunk text-ink hover:bg-rule"
                )}
              >
                {listening ? <Square className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
              </button>
              <label htmlFor="assistant-input" className="sr-only">
                Message the assistant
              </label>
              <textarea
                id="assistant-input"
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send(input, "text");
                  }
                }}
                placeholder={listening ? "Listening…" : "Ask, or tell me what the client said"}
                maxLength={4000}
                className="max-h-32 min-h-10 flex-1 resize-none rounded-[20px] border border-rule-strong bg-surface px-4 py-2 text-[15px] leading-snug text-ink [field-sizing:content] placeholder:text-graphite focus:border-action focus:ring-3 focus:ring-action-soft focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim() || busy}
                aria-label="Send"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-action text-action-ink transition-colors hover:bg-action-hover disabled:opacity-40"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
