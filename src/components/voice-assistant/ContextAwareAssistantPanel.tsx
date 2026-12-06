"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Loader2,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { VoiceAssistantPanel } from "@/components/voice-assistant/VoiceAssistantPanel";
import { AnalysisResult, VoiceTurnEntry } from "@/types/analysis";
import { WorkspaceProject } from "@/types/project";
import { copyToClipboard } from "@/lib/utils/export";

interface ContextAwareAssistantPanelProps {
  project: WorkspaceProject;
  onAnalysisUpdated: (updated: AnalysisResult) => void;
  onUpdateVoiceHistory: (history: VoiceTurnEntry[]) => void;
  onApproveDecision: (decisionText: string) => void;
  onGenerateChecklistTasks: () => void;
}

interface PendingDecision {
  id: string;
  statement: string;
  proposedAction: string;
}

export function ContextAwareAssistantPanel({
  project,
  onAnalysisUpdated,
  onUpdateVoiceHistory,
  onApproveDecision,
  onGenerateChecklistTasks,
}: ContextAwareAssistantPanelProps) {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [pendingDecision, setPendingDecision] =
    useState<PendingDecision | null>(null);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const history = project.voiceHistory;

  const callAssistantApi = async (
    message: string,
    baseHistory: VoiceTurnEntry[]
  ) => {
    setSending(true);
    setChatError(null);
    try {
      const openQuestions = (project.analysis?.clarificationQuestions ?? []).filter(
        (q) => {
          const st = project.questionStates[q.id]?.status;
          return st !== "answered" && st !== "not_applicable";
        }
      );

      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          projectName: project.name,
          projectDescription: project.description,
          requestText: project.requestText,
          requirements: (project.analysis?.requirements ?? []).map((r) => ({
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
            .map((c) => ({
              explanation: c.explanation,
              suggestedQuestion: c.suggestedQuestion,
            })),
          risks: project.risks
            .filter((r) => r.status === "open")
            .map((r) => ({ title: r.title, severity: r.severity })),
          checklistSummary: {
            total: project.checklistTasks.length,
            completed: project.checklistTasks.filter(
              (t) => t.completed || t.status === "completed"
            ).length,
          },
          history: baseHistory.map((h) => ({ role: h.role, text: h.text })),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setChatError(json?.error ?? "Assistant request failed. Please retry.");
        return;
      }

      if (json.detectedDecision) {
        setPendingDecision({
          id: crypto.randomUUID(),
          statement: json.detectedDecision,
          proposedAction: `Record confirmed decision "${json.detectedDecision}" in the Project Brief and Audit History.`,
        });
      }

      if (Array.isArray(json.suggestedFollowUps)) {
        setFollowUps(json.suggestedFollowUps);
      }

      const assistantTurn: VoiceTurnEntry = {
        id: crypto.randomUUID(),
        role: "assistant",
        text: json.reply,
        timestamp: new Date().toISOString(),
        inputMode: "text",
      };

      onUpdateVoiceHistory([...baseHistory, assistantTurn]);
    } catch {
      setChatError("Network error while contacting BriefReady Copilot.");
    } finally {
      setSending(false);
    }
  };

  const sendPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userTurn: VoiceTurnEntry = {
      id: crypto.randomUUID(),
      role: "user",
      text: trimmed,
      timestamp: new Date().toISOString(),
      inputMode: "text",
    };

    const nextHistory = [...history, userTurn];
    onUpdateVoiceHistory(nextHistory);
    setInput("");
    await callAssistantApi(trimmed, nextHistory);
  };

  const handleRegenerate = async () => {
    if (sending) return;
    const lastUserIdx = [...history].reverse().findIndex((t) => t.role === "user");
    if (lastUserIdx === -1) return;
    const actualIdx = history.length - 1 - lastUserIdx;
    const base = history.slice(0, actualIdx + 1);
    onUpdateVoiceHistory(base);
    await callAssistantApi(history[actualIdx].text, base);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-rule bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div>
              <h2 className="text-[16px] font-semibold text-ink">
                Ask about this project
              </h2>
              <p className="text-xs text-graphite">
                Grounded in {project.analysis?.requirements.length ?? 0}{" "}
                requirements, {project.contradictions.length} conflicts, and{" "}
                {project.checklistTasks.length} checklist tasks.
              </p>
            </div>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onUpdateVoiceHistory([]);
                setFollowUps([]);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rule-strong px-2.5 py-1 text-xs font-medium text-graphite hover:bg-sunk"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear chat
            </button>
          )}
        </div>

        {/* Contextual Quick Actions */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[
            "Summarize my project",
            "Identify unresolved requirements",
            "Find conflicting statements",
            "Explain technical risks",
            "Identify the next important decision",
          ].map((action) => (
            <button
              key={action}
              type="button"
              disabled={sending}
              onClick={() => sendPrompt(action)}
              className="inline-flex items-center gap-1 rounded-md border border-rule-strong bg-surface px-3 py-1 text-xs font-medium text-ink hover:border-action disabled:opacity-50"
            >
              {action}
            </button>
          ))}
          <button
            type="button"
            onClick={onGenerateChecklistTasks}
            className="inline-flex items-center gap-1 rounded-md border border-confirmed/35 bg-confirmed-wash px-3 py-1 text-xs font-medium text-confirmed hover:bg-confirmed-wash"
          >
            <CheckCircle2 className="h-3 w-3 text-confirmed" />
            Create checklist tasks
          </button>
        </div>

        {chatError && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-xl border border-missing/35 bg-missing-wash px-3 py-2 text-xs text-missing"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{chatError}</span>
          </div>
        )}

        {pendingDecision && (
          <div className="mt-3 rounded-xl border border-action bg-action-soft p-3.5 text-xs">
            <p className="font-bold text-ink">
              Decision Detected — Approval Required
            </p>
            <p className="mt-1 text-ink">
              {pendingDecision.proposedAction}
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onApproveDecision(pendingDecision.statement);
                  setPendingDecision(null);
                }}
                className="rounded-lg bg-confirmed px-3 py-1 font-semibold text-action-ink hover:bg-confirmed"
              >
                Approve and record decision
              </button>
              <button
                type="button"
                onClick={() => setPendingDecision(null)}
                className="rounded-lg border border-action bg-surface px-3 py-1 font-medium text-ink"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {history.length > 0 && (
          <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto rounded-xl border border-rule bg-sunk p-3">
            {history.map((turn) => (
              <div
                key={turn.id}
                className={`rounded-xl p-3 text-xs ${
                  turn.role === "user"
                    ? "ml-8 bg-action text-action-ink"
                    : "mr-8 border border-rule bg-surface text-ink"
                }`}
              >
                <div className="flex items-center justify-between gap-2 opacity-75">
                  <span className="font-semibold ">
                    {turn.role === "user" ? "You" : "BriefReady Copilot"}
                  </span>
                  {turn.role === "assistant" && (
                    <button
                      type="button"
                      onClick={async () => {
                        await copyToClipboard(turn.text);
                        setCopiedId(turn.id);
                        setTimeout(() => setCopiedId(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedId === turn.id ? "Copied" : "Copy"}
                    </button>
                  )}
                </div>
                <p className="mt-1 whitespace-pre-wrap">{turn.text}</p>
              </div>
            ))}
            {sending && (
              <div className="mr-8 flex items-center gap-2 rounded-xl border border-rule bg-surface p-3 text-xs text-graphite">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-action" />
                Analyzing project context...
              </div>
            )}
          </div>
        )}

        {followUps.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {followUps.map((f) => (
              <button
                key={f}
                type="button"
                disabled={sending}
                onClick={() => sendPrompt(f)}
                className="rounded-full border border-action bg-action-soft/60 px-2.5 py-1 text-[12px] font-medium text-action hover:bg-action-soft"
              >
                {f}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="mt-3 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Ask about requirements or state a decision (e.g., "We have decided to use Razorpay for payments")...'
            aria-label="Message the assistant"
            className="flex-1 rounded-xl border border-rule-strong bg-surface px-3 py-2 text-xs text-ink focus:border-action focus:outline-none"
          />
          {history.length > 0 && (
            <button
              type="button"
              disabled={sending}
              onClick={handleRegenerate}
              title="Regenerate last response"
              aria-label="Regenerate last response"
              className="rounded-xl border border-rule-strong px-3 py-2 text-xs text-graphite hover:bg-sunk disabled:opacity-40"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="inline-flex items-center gap-1.5 rounded-xl bg-action px-4 py-2 text-xs font-semibold text-action-ink hover:bg-action-hover disabled:opacity-40"
          >
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Send
          </button>
        </form>
      </section>

      <VoiceAssistantPanel
        currentAnalysis={project.analysis}
        onAnalysisUpdated={onAnalysisUpdated}
      />
    </div>
  );
}
