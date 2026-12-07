"use client";

import { useState } from "react";
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  Copy,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import {
  ConfirmedDeliverableItem,
  UnclearDeliverableItem,
} from "@/types/analysis";
import { copyToClipboard, formatChecklistText } from "@/lib/utils/export";

interface DeliverablesChecklistTabProps {
  confirmed: ConfirmedDeliverableItem[];
  needsClarification: UnclearDeliverableItem[];
  onChangeConfirmed: (items: ConfirmedDeliverableItem[]) => void;
  onFeedback: (type: "success" | "error", message: string) => void;
}

export function DeliverablesChecklistTab({
  confirmed,
  needsClarification,
  onChangeConfirmed,
  onFeedback,
}: DeliverablesChecklistTabProps) {
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");

  const completedCount = confirmed.filter((d) => d.completed).length;

  const toggleComplete = (id: string) => {
    onChangeConfirmed(
      confirmed.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
  };

  const updateField = (
    id: string,
    field: "title" | "description" | "notes",
    value: string
  ) => {
    onChangeConfirmed(
      confirmed.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  };

  const removeItem = (id: string) => {
    onChangeConfirmed(confirmed.filter((item) => item.id !== id));
  };

  const handleAddItem = () => {
    const title = newTitle.trim();
    if (!title) return;
    const item: ConfirmedDeliverableItem = {
      id: `del-user-${Date.now()}`,
      title,
      description: newDescription.trim() || "Added manually by user.",
      completed: false,
      notes: "",
      evidence: null,
      evidenceVerified: false,
      source: "user",
    };
    onChangeConfirmed([...confirmed, item]);
    setNewTitle("");
    setNewDescription("");
  };

  const handleCopy = async () => {
    const text = formatChecklistText(confirmed, needsClarification);
    const res = await copyToClipboard(text);
    if (res.ok) {
      onFeedback("success", "Deliverables checklist copied to clipboard.");
    } else {
      onFeedback("error", res.error ?? "Failed to copy checklist.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rule bg-surface p-4">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            Confirmed Deliverables ({completedCount}/{confirmed.length} completed)
          </h3>
          <p className="text-[13px] text-graphite">
            Only verified, confirmed deliverables appear as project commitments.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-sunk px-3 py-1.5 text-[13px] font-semibold text-graphite hover:bg-sunk"
        >
          <Copy className="h-3.5 w-3.5 text-action" aria-hidden="true" />
          Copy Checklist
        </button>
      </div>

      {/* Confirmed Deliverables List */}
      <div className="space-y-2.5">
        {confirmed.length === 0 ? (
          <div className="rounded-xl border border-dashed border-rule-strong bg-surface p-5 text-center text-sm text-graphite">
            No confirmed deliverables were extracted from this request. Add items manually below once confirmed with the client.
          </div>
        ) : (
          confirmed.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border p-4 transition ${
                item.completed
                  ? "border-confirmed/35 bg-confirmed-wash/30"
                  : "border-rule bg-surface"
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleComplete(item.id)}
                  aria-label={
                    item.completed
                      ? `Mark ${item.title} incomplete`
                      : `Mark ${item.title} complete`
                  }
                  className="mt-0.5 text-action hover:text-action"
                >
                  {item.completed ? (
                    <CheckSquare className="h-5 w-5 text-confirmed" aria-hidden="true" />
                  ) : (
                    <Square className="h-5 w-5 text-graphite" aria-hidden="true" />
                  )}
                </button>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) =>
                        updateField(item.id, "title", e.target.value)
                      }
                      aria-label="Deliverable title"
                      className={`w-full max-w-md rounded border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold focus:border-rule-strong focus:bg-surface focus:outline-none ${
                        item.completed
                          ? "text-graphite line-through"
                          : "text-ink"
                      }`}
                    />
                    <div className="flex items-center gap-2">
                      {item.source === "extracted" ? (
                        <span className="inline-flex items-center gap-1 rounded bg-confirmed-wash px-2 py-0.5 text-[13px] font-medium text-confirmed">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Confirmed
                        </span>
                      ) : (
                        <span className="rounded bg-action-soft px-2 py-0.5 text-[13px] font-medium text-action">
                          User-Added
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.title}`}
                        className="rounded p-1 text-graphite hover:bg-missing-wash hover:text-missing"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) =>
                      updateField(item.id, "description", e.target.value)
                    }
                    aria-label="Deliverable description"
                    className="w-full rounded border border-transparent bg-transparent px-1.5 py-0.5 text-[13px] text-graphite focus:border-rule-strong focus:bg-surface focus:outline-none"
                  />

                  <input
                    type="text"
                    value={item.notes}
                    onChange={(e) =>
                      updateField(item.id, "notes", e.target.value)
                    }
                    placeholder="Add optional notes..."
                    aria-label="Deliverable notes"
                    className="w-full rounded-lg border border-rule bg-sunk/60 px-2.5 py-1.5 text-[13px] text-graphite placeholder:text-graphite focus:border-action focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Deliverable Form */}
      <div className="rounded-xl border border-rule bg-surface p-4">
        <h4 className="text-[13px] font-bold text-graphite">
          Add Deliverable Item
        </h4>
        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Deliverable title (e.g., Responsive Homepage)"
            className="flex-1 rounded-lg border border-rule bg-sunk/50 px-3 py-2 text-[13px] text-ink focus:border-action focus:bg-surface focus:outline-none"
          />
          <input
            type="text"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Short description (optional)"
            className="flex-1 rounded-lg border border-rule bg-sunk/50 px-3 py-2 text-[13px] text-ink focus:border-action focus:bg-surface focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddItem}
            disabled={!newTitle.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-action px-4 py-2 text-[13px] font-semibold text-action-ink hover:bg-action-hover disabled:bg-rule-strong"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        </div>
      </div>

      {/* Needs Clarification Section (Separate from confirmed commitments) */}
      {needsClarification.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-unclear" aria-hidden="true" />
            <h4 className="text-sm font-semibold text-ink">
              Needs Clarification ({needsClarification.length}) — Not Confirmed Commitments
            </h4>
          </div>
          <div className="space-y-2">
            {needsClarification.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-unclear/35 bg-unclear-wash/40 p-3.5 text-[13px]"
              >
                <p className="font-semibold text-unclear">{item.title}</p>
                <p className="mt-0.5 text-unclear">{item.description}</p>
                <p className="mt-1.5 text-unclear">
                  <strong>Why unconfirmed:</strong> {item.reason}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
