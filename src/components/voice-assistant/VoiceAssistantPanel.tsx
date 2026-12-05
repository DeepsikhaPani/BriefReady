"use client";

import { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Send,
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
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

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

    // Pick a natural, human-sounding voice and avoid macOS novelty/robotic voices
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
        setError("No speech detected. Click Start Voice and speak clearly, or type below.");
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
      setError("Could not start microphone. Please check browser permissions or type below.");
      setIsListening(false);
      return;
    }

    // Initialize server session metadata in parallel without blocking user gesture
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

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              {prefs.assistantName}
            </h3>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800">
              gemini-3.8-live
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Describe your project by voice or text. Updates sync directly into the shared Brief, Questions &amp; Checklist.
          </p>
          {sessionNote && (
            <p className="mt-1 text-[11px] font-medium text-slate-600">
              Session ({sessionMode}): {sessionNote}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceOutputEnabled(!voiceOutputEnabled)}
            title={voiceOutputEnabled ? "Mute voice replies" : "Enable voice replies"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {voiceOutputEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
            Audio
          </button>

          {isSpeaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <Square className="h-3 w-3 fill-amber-700" aria-hidden="true" />
              Interrupt
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            Personalise
          </button>

          {isListening ? (
            <button
              type="button"
              onClick={stopListening}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-rose-700"
            >
              <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
              Stop Mic
            </button>
          ) : (
            <button
              type="button"
              onClick={startVoiceSession}
              disabled={isProcessing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:bg-slate-300"
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              Start Voice
            </button>
          )}
        </div>
      </div>

      {/* Personalisation Settings */}
      {showSettings && (
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Assistant Name
            </label>
            <input
              type="text"
              value={prefs.assistantName}
              onChange={(e) =>
                setPrefs({ ...prefs, assistantName: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Preferred Voice
            </label>
            <select
              value={prefs.preferredVoice}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  preferredVoice: e.target.value as AssistantPreferences["preferredVoice"],
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            >
              {["Aoede", "Charon", "Fenrir", "Kore", "Puck"].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Language
            </label>
            <select
              value={prefs.preferredLanguage}
              onChange={(e) =>
                setPrefs({ ...prefs, preferredLanguage: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            >
              {["English", "Spanish", "French", "German", "Hindi"].map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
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
              className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            >
              <option value="professional">Professional</option>
              <option value="friendly">Friendly</option>
              <option value="concise">Concise</option>
              <option value="detailed">Detailed</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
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
              className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            >
              <option value="beginner-friendly">Beginner-friendly</option>
              <option value="technical">Technical</option>
            </select>
          </div>

          <div className="flex items-end pb-1.5">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={prefs.multilingualMode}
                onChange={(e) =>
                  setPrefs({ ...prefs, multilingualMode: e.target.checked })
                }
                className="rounded border-slate-300"
              />
              Multilingual auto-adapt
            </label>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Live Status & Talk Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div
            className={`relative flex h-10 w-10 items-center justify-center rounded-full transition ${
              isListening
                ? "bg-emerald-100 text-emerald-700 ring-4 ring-emerald-200/70 animate-pulse"
                : isSpeaking
                ? "bg-blue-100 text-blue-700 ring-4 ring-blue-200/70"
                : isProcessing
                ? "bg-amber-100 text-amber-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {isProcessing ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : isListening ? (
              <Mic className="h-5 w-5" aria-hidden="true" />
            ) : isSpeaking ? (
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Mic className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900">
              {isListening
                ? interimTranscript
                  ? `Hearing: "${interimTranscript}"`
                  : "Listening... speak naturally"
                : isProcessing
                ? "Thinking & updating brief..."
                : isSpeaking
                ? `${prefs.assistantName} is speaking...`
                : "Ready for Live Talk"}
            </p>
            <p className="text-[11px] text-slate-500">
              Voice: {prefs.preferredVoice} • {prefs.preferredLanguage} •{" "}
              {prefs.communicationStyle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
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
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation Transcript */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        {turns.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            Click <strong>Start Voice</strong> or type below to describe your project, answer open questions, or request a summary.
          </p>
        ) : (
          <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
            {turns.map((t) => (
              <div
                key={t.id}
                className={`rounded-lg p-3 text-xs ${
                  t.role === "user"
                    ? "ml-6 bg-blue-50 text-blue-950"
                    : "mr-6 border border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase text-slate-500">
                  <span>
                    {t.role === "user"
                      ? `You (${t.inputMode})`
                      : prefs.assistantName}
                  </span>
                  <span>{new Date(t.timestamp).toLocaleTimeString()}</span>
                </div>
                <p className="leading-relaxed">{t.text}</p>
                {t.extractedUpdates && t.extractedUpdates.length > 0 && (
                  <div className="mt-2 rounded bg-emerald-50 px-2 py-1 text-[11px] text-emerald-800">
                    <strong>Brief synced:</strong>{" "}
                    {t.extractedUpdates.join(" • ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Voice <-> Text fallback / hybrid input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = textInput;
            setTextInput("");
            void sendUtterance(val, "text");
          }}
          className="flex gap-2 border-t border-slate-100 pt-3"
        >
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            disabled={isProcessing}
            placeholder="Type or speak a follow-up (e.g., 'The deadline is April 10 and we need prices on the menu')..."
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={isProcessing || !textInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300"
          >
            {isProcessing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
