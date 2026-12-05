"use client";

import { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  ArrowUp,
  Settings2,
  Volume2,
  VolumeX,
  Sparkles,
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

const ASSISTANT_STATES = ["Idle", "Listening", "Processing", "Speaking"] as const;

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

  const activeState: (typeof ASSISTANT_STATES)[number] = isListening
    ? "Listening"
    : isProcessing
    ? "Processing"
    : isSpeaking
    ? "Speaking"
    : "Idle";

  const isWaveActive = isListening || isSpeaking;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#c3c6d7]/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_1px_2px_rgba(15,23,42,0.02)] sm:p-6">
      {/* Subtle Ambient Top-Right Glow */}
      <div className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-gradient-to-br from-[#2563eb]/15 via-[#4b41e1]/15 to-[#6a1edb]/15 blur-2xl" />

      {/* Assistant Header */}
      <div className="relative mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#dbe1ff]/70 text-[#004ac6]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-[15px] font-semibold text-[#0d1c2e]">
                {prefs.assistantName}
              </h2>
              <span className="rounded-full border border-[#c3c6d7]/60 bg-[#eff4ff] px-2 py-0.5 text-[11px] font-semibold text-[#004ac6]">
                gemini-3.8-live
              </span>
            </div>
            <p className="text-[13px] text-[#434655]">
              Voice &amp; text clarification synced to your brief
            </p>
          </div>
        </div>
      </div>

      {/* Animated Glowing AI Orb / Waveform Visualizer */}
      <div className="relative mb-4 flex flex-col items-center justify-center rounded-xl border border-[#c3c6d7]/50 bg-[#f8f9ff]/80 px-4 py-6">
        <div className="relative mb-4 flex h-28 w-28 items-center justify-center">
          {/* Outer Ambient Glow */}
          <div
            className={`orb-pulse absolute inset-0 rounded-full blur-xl transition-colors duration-500 ${
              isListening
                ? "bg-gradient-to-tr from-emerald-400/50 via-[#2563eb]/45 to-[#4b41e1]/45"
                : isProcessing
                ? "bg-gradient-to-tr from-[#4b41e1]/55 via-[#6a1edb]/50 to-[#2563eb]/50"
                : isSpeaking
                ? "bg-gradient-to-tr from-[#2563eb]/60 via-[#4b41e1]/55 to-[#6a1edb]/55"
                : "bg-gradient-to-tr from-[#2563eb]/40 via-[#4b41e1]/35 to-[#6a1edb]/40"
            }`}
          />

          {/* Core Luminous Orb */}
          <div className="orb-float relative h-20 w-20 rounded-full bg-gradient-to-br from-[#2563eb] via-[#4b41e1] to-[#6a1edb] p-[2px] shadow-md">
            <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-tr from-[#00174b] via-[#004ac6] to-[#8343f4]">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.45),transparent_60%)]" />
              {isProcessing ? (
                <Loader2
                  className="z-10 h-7 w-7 animate-spin text-white"
                  aria-hidden="true"
                />
              ) : (
                <div className="z-10 flex h-7 items-center gap-1">
                  {[
                    { h: "h-3", delay: "0s" },
                    { h: "h-6", delay: "0.15s" },
                    { h: "h-4", delay: "0.3s" },
                    { h: "h-7", delay: "0.45s" },
                    { h: "h-3.5", delay: "0.6s" },
                  ].map((bar, i) => (
                    <span
                      key={i}
                      className={`${
                        isWaveActive ? "wave-bar-active" : "wave-bar"
                      } w-1 ${bar.h} rounded-full bg-white/95`}
                      style={{ animationDelay: bar.delay }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Status Pills */}
        <div
          className="mb-4 flex flex-wrap items-center justify-center gap-1.5"
          aria-label="Assistant state"
        >
          {ASSISTANT_STATES.map((state) => {
            const isCurrent = activeState === state;
            return (
              <span
                key={state}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 ${
                  isCurrent
                    ? "bg-[#2563eb] text-white shadow-xs"
                    : "border border-[#c3c6d7]/70 bg-white text-[#434655]"
                }`}
              >
                {state}
              </span>
            );
          })}
        </div>

        {/* Dynamic Status / Interim Transcript */}
        {(isListening || isProcessing || isSpeaking || sessionNote) && (
          <p className="mb-3 max-w-xs text-center text-xs font-medium text-[#434655]">
            {isListening
              ? interimTranscript
                ? `Hearing: "${interimTranscript}"`
                : "Listening... speak naturally"
              : isProcessing
              ? "Thinking & updating brief..."
              : isSpeaking
              ? `${prefs.assistantName} is speaking...`
              : sessionNote
              ? `Session (${sessionMode}): ${sessionNote}`
              : null}
          </p>
        )}

        {/* Prominent Start Voice Conversation / Stop Mic Button */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {isListening ? (
            <button
              type="button"
              onClick={stopListening}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:bg-rose-700 hover:shadow-md active:scale-95 sm:w-auto"
            >
              <MicOff className="h-4 w-4" aria-hidden="true" />
              <span>Stop Mic</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startVoiceSession}
              disabled={isProcessing}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#4b41e1] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:shadow-[0_6px_20px_-4px_rgba(37,99,235,0.45)] active:scale-95 disabled:opacity-50 sm:w-auto"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>Start Voice Conversation</span>
            </button>
          )}

          {isSpeaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 active:scale-95"
            >
              <Square className="h-3 w-3 fill-amber-700" aria-hidden="true" />
              <span>Interrupt</span>
            </button>
          )}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
        >
          {error}
        </div>
      )}

      {/* Conversation Transcript (shown once conversation starts) */}
      {turns.length > 0 && (
        <div className="mb-3 max-h-56 space-y-2.5 overflow-y-auto rounded-xl border border-[#c3c6d7]/50 bg-[#f8f9ff]/60 p-3">
          {turns.map((t) => (
            <div
              key={t.id}
              className={`rounded-xl p-3 text-xs ${
                t.role === "user"
                  ? "ml-5 bg-[#dbe1ff]/60 text-[#00174b]"
                  : "mr-5 border border-[#c3c6d7]/60 bg-white text-[#0d1c2e] shadow-2xs"
              }`}
            >
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#434655]">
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
                <div className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] text-emerald-800">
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
          placeholder="Ask BriefReady Assistant..."
          className="w-full rounded-xl border border-[#c3c6d7]/70 bg-[#f8f9ff]/70 py-2.5 pr-11 pl-4 text-sm text-[#0d1c2e] placeholder:text-[#737686] transition-colors duration-200 focus:border-[#2563eb] focus:bg-white focus:outline-none focus:ring-0"
        />
        <button
          type="submit"
          disabled={isProcessing || !textInput.trim()}
          aria-label="Send message to BriefReady Assistant"
          className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-[#2563eb] text-white transition-all hover:bg-[#004ac6] active:scale-95 disabled:bg-slate-300"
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
          "Summarise what we have",
          "What is still missing?",
          "Add a contact form and mobile responsive design",
        ].map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={isProcessing}
            onClick={() => void sendUtterance(chip, "text")}
            className="rounded-full border border-[#c3c6d7]/60 bg-[#eff4ff]/80 px-2.5 py-1 text-[11px] font-medium text-[#434655] transition hover:border-[#2563eb]/40 hover:bg-[#dbe1ff]/60 hover:text-[#0d1c2e] disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Personalisation Settings (Expandable) */}
      {showSettings && (
        <div className="mb-4 grid gap-3 rounded-xl border border-[#c3c6d7]/60 bg-[#f8f9ff] p-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#434655]">
              Assistant Name
            </label>
            <input
              type="text"
              value={prefs.assistantName}
              onChange={(e) =>
                setPrefs({ ...prefs, assistantName: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-[#c3c6d7]/80 bg-white px-2.5 py-1.5 text-xs text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#434655]">
              Preferred Voice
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
              className="mt-1 w-full rounded-lg border border-[#c3c6d7]/80 bg-white px-2.5 py-1.5 text-xs text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none"
            >
              {["Aoede", "Charon", "Fenrir", "Kore", "Puck"].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#434655]">
              Language
            </label>
            <select
              value={prefs.preferredLanguage}
              onChange={(e) =>
                setPrefs({ ...prefs, preferredLanguage: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-[#c3c6d7]/80 bg-white px-2.5 py-1.5 text-xs text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none"
            >
              {["English", "Spanish", "French", "German", "Hindi"].map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#434655]">
              Communication Style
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
              className="mt-1 w-full rounded-lg border border-[#c3c6d7]/80 bg-white px-2.5 py-1.5 text-xs text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none"
            >
              <option value="professional">Professional</option>
              <option value="friendly">Friendly</option>
              <option value="concise">Concise</option>
              <option value="detailed">Detailed</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#434655]">
              Technical Depth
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
              className="mt-1 w-full rounded-lg border border-[#c3c6d7]/80 bg-white px-2.5 py-1.5 text-xs text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none"
            >
              <option value="beginner-friendly">Beginner-friendly</option>
              <option value="technical">Technical</option>
            </select>
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#0d1c2e]">
              <input
                type="checkbox"
                checked={prefs.multilingualMode}
                onChange={(e) =>
                  setPrefs({ ...prefs, multilingualMode: e.target.checked })
                }
                className="rounded border-[#c3c6d7] text-[#2563eb] focus:ring-[#2563eb]"
              />
              Multilingual auto-adapt
            </label>
          </div>
        </div>
      )}

      {/* Audio & Personalise Footer Controls */}
      <div className="flex items-center justify-between border-t border-[#c3c6d7]/50 pt-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceOutputEnabled(!voiceOutputEnabled)}
            title={
              voiceOutputEnabled ? "Mute voice replies" : "Enable voice replies"
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#c3c6d7]/70 bg-white px-3 py-1.5 text-xs font-medium text-[#0d1c2e] transition-all duration-200 hover:bg-[#eff4ff] active:scale-95"
          >
            {voiceOutputEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-[#2563eb]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-[#737686]" aria-hidden="true" />
            )}
            <span>Audio</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-200 active:scale-95 ${
              showSettings
                ? "border-[#2563eb]/40 bg-[#eff4ff] text-[#004ac6]"
                : "border-[#c3c6d7]/70 bg-white text-[#0d1c2e] hover:bg-[#eff4ff]"
            }`}
          >
            <Settings2 className="h-3.5 w-3.5 text-[#4b41e1]" aria-hidden="true" />
            <span>Personalise</span>
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#434655]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Live Sync
        </span>
      </div>
    </div>
  );
}
