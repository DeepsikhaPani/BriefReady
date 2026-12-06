"use client";

import { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  ArrowUp,
  Settings2,
  Volume2,
  VolumeX,
  Loader2,
  Square,
} from "lucide-react";
import {
  AnalysisResult,
  AssistantPreferences,
  VoiceTurnEntry,
} from "@/types/analysis";
import { DEFAULT_ASSISTANT_PREFERENCES } from "@/lib/voice/preferences";

interface VoiceAssistantPanelProps {
  currentAnalysis: AnalysisResult | null;
  onAnalysisUpdated: (updated: AnalysisResult) => void;
}

const PREFS_STORAGE_KEY = "briefready_assistant_prefs_v1";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev?: unknown) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type AssistantState = "Idle" | "Listening" | "Processing" | "Speaking";

export function VoiceAssistantPanel({
  currentAnalysis,
  onAnalysisUpdated,
}: VoiceAssistantPanelProps) {
  const [prefs, setPrefs] = useState<AssistantPreferences>(() => {
    if (typeof window === "undefined") return DEFAULT_ASSISTANT_PREFERENCES;
    try {
      const saved = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_ASSISTANT_PREFERENCES, ...JSON.parse(saved) };
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_ASSISTANT_PREFERENCES;
  });

  const [showSettings, setShowSettings] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);
  const [sessionMode, setSessionMode] = useState<"idle" | "live" | "simulated">(
    "idle"
  );
  const [sessionNote, setSessionNote] = useState<string | null>(null);
  const [textInput, setTextInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [turns, setTurns] = useState<VoiceTurnEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }
  }, [prefs]);

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const speakText = (text: string) => {
    if (
      !voiceOutputEnabled ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) {
      return;
    }
    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang =
      prefs.preferredLanguage === "Spanish"
        ? "es-ES"
        : prefs.preferredLanguage === "French"
        ? "fr-FR"
        : prefs.preferredLanguage === "German"
        ? "de-DE"
        : "en-US";
    utterance.lang = targetLang;
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const noveltyNames = new Set([
      "albert",
      "bad news",
      "bahh",
      "bells",
      "boing",
      "bubbles",
      "cellos",
      "deranged",
      "fred",
      "good news",
      "hysterical",
      "junior",
      "pipe organ",
      "trinoids",
      "whisper",
      "wobble",
      "zarvox",
    ]);
    const preferredOrder = [
      "samantha",
      "google us english",
      "google uk english female",
      "daniel",
      "karen",
      "moira",
      "alex",
    ];
    const langPrefix = targetLang.slice(0, 2).toLowerCase();
    const cleanVoices = voices.filter(
      (v) =>
        v.lang.toLowerCase().startsWith(langPrefix) &&
        !noveltyNames.has(v.name.toLowerCase())
    );
    const chosen =
      cleanVoices.find((v) =>
        preferredOrder.some((p) => v.name.toLowerCase().includes(p))
      ) ?? cleanVoices[0];
    if (chosen) {
      utterance.voice = chosen;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const sendUtterance = async (
    utterance: string,
    inputMode: "voice" | "text"
  ) => {
    const trimmed = utterance.trim();
    if (!trimmed || isProcessing) return;

    setError(null);
    setIsProcessing(true);

    const userTurn: VoiceTurnEntry = {
      id: `turn-u-${crypto.randomUUID()}`,
      role: "user",
      text: trimmed,
      timestamp: new Date().toISOString(),
      inputMode,
    };
    setTurns((prev) => [...prev, userTurn]);

    try {
      const res = await fetch("/api/voice/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          utterance: trimmed,
          currentAnalysis,
          preferences: prefs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg =
          typeof data?.error === "string"
            ? data.error
            : data?.error?.message ?? "Failed to process voice turn.";
        setError(msg);
        return;
      }

      const assistantTurn: VoiceTurnEntry = {
        id: `turn-a-${crypto.randomUUID()}`,
        role: "assistant",
        text: data.assistantReply,
        timestamp: new Date().toISOString(),
        inputMode,
        extractedUpdates: data.extractedUpdates,
      };
      setTurns((prev) => [...prev, assistantTurn]);
      onAnalysisUpdated(data.updatedAnalysis);
      speakText(data.assistantReply);
    } catch {
      setError("Network error while updating project brief from voice.");
    } finally {
      setIsProcessing(false);
    }
  };

  const startVoiceSession = async () => {
    setError(null);
    setInterimTranscript("");
    stopSpeaking();

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setError(
        "Microphone speech recognition is not supported in this browser. You can still type in the assistant input below."
      );
      return;
    }

    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang =
      prefs.preferredLanguage === "Spanish"
        ? "es-ES"
        : prefs.preferredLanguage === "French"
        ? "fr-FR"
        : prefs.preferredLanguage === "German"
        ? "de-DE"
        : "en-US";

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? "";
        if (res.isFinal) {
          if (text.trim()) {
            setInterimTranscript("");
            void sendUtterance(text, "voice");
          }
        } else {
          interim += text;
        }
      }
      if (interim) {
        setInterimTranscript(interim);
      }
    };
    recognition.onerror = (ev?: unknown) => {
      const errCode = (ev as { error?: string } | undefined)?.error;
      setIsListening(false);
      setInterimTranscript("");
      if (errCode === "not-allowed" || errCode === "service-not-allowed") {
        setError(
          "Microphone permission was denied. Please allow microphone access in your browser settings or type below."
        );
      } else if (errCode === "no-speech") {
        setError(
          "No speech detected. Click Start Voice Conversation and speak clearly, or type below."
        );
      } else if (errCode && errCode !== "aborted") {
        setError(
          `Voice recognition error (${errCode}). You can continue using the text input below.`
        );
      }
    };
    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript("");
    };

    try {
      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setError(
        "Could not start microphone. Please check browser permissions or type below."
      );
      setIsListening(false);
      return;
    }

    try {
      const res = await fetch("/api/voice/session", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setSessionMode(data.mode === "live" ? "live" : "simulated");
        setSessionNote(
          data.mode === "live"
            ? `Connected to ${data.model} (ephemeral token)`
            : data.reason ?? "Browser Speech + Server Extraction active"
        );
      }
    } catch {
      setSessionMode("simulated");
      setSessionNote("Browser Speech + Server Extraction active");
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  const activeState: AssistantState = isListening
    ? "Listening"
    : isProcessing
    ? "Processing"
    : isSpeaking
    ? "Speaking"
    : "Idle";

  return (
    <div className="rounded-xl border border-rule bg-surface p-5 sm:p-6">
      <div className="mb-5">
        <h2 className="text-[17px] font-semibold text-ink">{prefs.assistantName}</h2>
        <p className="mt-0.5 text-[14px] text-graphite">
          Talk or type. Changes it suggests wait for your approval before they reach the brief.
        </p>
      </div>

      <div className="mb-4 rounded-lg border border-rule bg-sunk px-4 py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="flex items-center gap-2 text-[14px] font-medium text-ink">
            {isListening ? (
              <span className="recording-dot h-2.5 w-2.5 rounded-full bg-missing" aria-hidden="true" />
            ) : isProcessing ? (
              <Loader2 className="h-4 w-4 animate-spin text-action" aria-hidden="true" />
            ) : (
              <span
                className={`h-2.5 w-2.5 rounded-full ${isSpeaking ? "bg-action" : "bg-rule-strong"}`}
                aria-hidden="true"
              />
            )}
            {activeState === "Idle" ? "Ready" : activeState}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {isSpeaking && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3 text-[14px] font-semibold text-ink hover:bg-sunk"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                Stop speaking
              </button>
            )}
            {isListening ? (
              <button
                type="button"
                onClick={stopListening}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-missing/40 bg-surface px-4 text-[14px] font-semibold text-missing hover:bg-missing-wash"
              >
                <MicOff className="h-4 w-4" aria-hidden="true" />
                Stop listening
              </button>
            ) : (
              <button
                type="button"
                onClick={startVoiceSession}
                disabled={isProcessing}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-action px-4 text-[14px] font-semibold text-action-ink hover:bg-action-hover disabled:opacity-50"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                Start talking
              </button>
            )}
          </div>
        </div>

        {(isListening || isProcessing || isSpeaking || sessionNote) && (
          <p className="mt-3 text-[14px] text-graphite">
            {isListening
              ? interimTranscript
                ? <span className="font-serif-display text-[16px] text-ink">&ldquo;{interimTranscript}&rdquo;</span>
                : "Listening. Speak naturally."
              : isProcessing
              ? "Working out what changed…"
              : isSpeaking
              ? `${prefs.assistantName} is speaking.`
              : sessionNote
              ? `Session (${sessionMode}): ${sessionNote}`
              : null}
          </p>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="mb-3 rounded-xl border border-missing/35 bg-missing-wash px-3.5 py-2.5 text-xs text-missing"
        >
          {error}
        </div>
      )}

      {/* Conversation Transcript (shown once conversation starts) */}
      {turns.length > 0 && (
        <div className="mb-3 max-h-56 space-y-2.5 overflow-y-auto rounded-xl border border-rule-strong/50 bg-sunk/60 p-3">
          {turns.map((t) => (
            <div
              key={t.id}
              className={`rounded-xl p-3 text-xs ${
                t.role === "user"
                  ? "ml-5 bg-action-soft/60 text-action"
                  : "mr-5 border border-rule-strong/60 bg-surface text-ink"
              }`}
            >
              <div className="mb-1 flex items-center justify-between text-[12px] font-semibold text-graphite">
                <span>
                  {t.role === "user"
                    ? `You (${t.inputMode})`
                    : prefs.assistantName}
                </span>
                <span className="tabular-nums">
                  {new Date(t.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <p className="leading-relaxed">{t.text}</p>
              {t.extractedUpdates && t.extractedUpdates.length > 0 && (
                <div className="mt-2 rounded-lg bg-confirmed-wash px-2.5 py-1 text-[12px] text-confirmed">
                  <strong>Brief synced:</strong>{" "}
                  {t.extractedUpdates.join(" • ")}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Text Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const val = textInput;
          setTextInput("");
          void sendUtterance(val, "text");
        }}
        className="relative mb-3"
      >
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          disabled={isProcessing}
          placeholder="Ask the assistant"
          className="w-full rounded-xl border border-rule-strong/70 bg-sunk/70 py-2.5 pr-11 pl-4 text-sm text-ink placeholder:text-graphite transition-colors duration-200 focus:border-action focus:bg-surface focus:outline-none focus:ring-0"
        />
        <button
          type="submit"
          disabled={isProcessing || !textInput.trim()}
          aria-label="Send message to the assistant"
          className="absolute top-1/2 right-2 flex h-8 w-8/2 items-center justify-center rounded-lg bg-action text-action-ink transition-all hover:bg-action disabled:bg-rule-strong"
        >
          {isProcessing ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </form>

      {/* Quick Prompts */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {[
          "Summarize what we have",
          "What is still missing?",
          "Add a contact form and mobile responsive design",
        ].map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={isProcessing}
            onClick={() => void sendUtterance(chip, "text")}
            className="rounded-full border border-rule-strong/60 bg-sunk/80 px-2.5 py-1 text-[12px] font-medium text-graphite transition hover:border-action/40 hover:bg-action-soft/60 hover:text-ink disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Personalisation Settings (Expandable) */}
      {showSettings && (
        <div className="mb-4 grid gap-3 rounded-xl border border-rule-strong/60 bg-sunk p-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-[12px] font-semibold text-graphite">
              Assistant name
            </label>
            <input
              type="text"
              value={prefs.assistantName}
              onChange={(e) =>
                setPrefs({ ...prefs, assistantName: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-rule-strong/80 bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-action focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-graphite">
              Voice
            </label>
            <select
              value={prefs.preferredVoice}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  preferredVoice: e.target
                    .value as AssistantPreferences["preferredVoice"],
                })
              }
              className="mt-1 w-full rounded-lg border border-rule-strong/80 bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-action focus:outline-none"
            >
              {["Aoede", "Charon", "Fenrir", "Kore", "Puck"].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-graphite">
              Language
            </label>
            <select
              value={prefs.preferredLanguage}
              onChange={(e) =>
                setPrefs({ ...prefs, preferredLanguage: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-rule-strong/80 bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-action focus:outline-none"
            >
              {["English", "Spanish", "French", "German", "Hindi"].map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-graphite">
              Communication style
            </label>
            <select
              value={prefs.communicationStyle}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  communicationStyle: e.target
                    .value as AssistantPreferences["communicationStyle"],
                })
              }
              className="mt-1 w-full rounded-lg border border-rule-strong/80 bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-action focus:outline-none"
            >
              <option value="professional">Professional</option>
              <option value="friendly">Friendly</option>
              <option value="concise">Concise</option>
              <option value="detailed">Detailed</option>
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-graphite">
              Technical depth
            </label>
            <select
              value={prefs.technicalDepth}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  technicalDepth: e.target
                    .value as AssistantPreferences["technicalDepth"],
                })
              }
              className="mt-1 w-full rounded-lg border border-rule-strong/80 bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-action focus:outline-none"
            >
              <option value="beginner-friendly">Beginner-friendly</option>
              <option value="technical">Technical</option>
            </select>
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={prefs.multilingualMode}
                onChange={(e) =>
                  setPrefs({ ...prefs, multilingualMode: e.target.checked })
                }
                className="rounded border-rule-strong text-action focus:ring-action"
              />
              Multilingual auto-adapt
            </label>
          </div>
        </div>
      )}

      {/* Audio & personalize footer Controls */}
      <div className="flex items-center justify-between border-t border-rule-strong/50 pt-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceOutputEnabled(!voiceOutputEnabled)}
            title={
              voiceOutputEnabled ? "Mute voice replies" : "Enable voice replies"
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong/70 bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-all duration-200 hover:bg-sunk"
          >
            {voiceOutputEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-action" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-graphite" aria-hidden="true" />
            )}
            <span>Audio</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
              showSettings
                ? "border-action/40 bg-sunk text-action"
                : "border-rule-strong/70 bg-surface text-ink hover:bg-sunk"
            }`}
          >
            <Settings2 className="h-3.5 w-3.5 text-action" aria-hidden="true" />
            <span>Personalize</span>
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-graphite">
          <span className="h-1.5 w-1.5 rounded-full bg-confirmed" />
          Live sync
        </span>
      </div>
    </div>
  );
}
