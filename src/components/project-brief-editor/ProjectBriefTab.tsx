"use client";

import { useState } from "react";
import {
  Copy,
  Download,
  Eye,
  PenLine,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  AnalysisMode,
  BriefListItem,
  BriefTextField,
  EditableProjectBrief,
} from "@/types/analysis";
import { ProvenanceBadge } from "@/components/ui/StatusBadge";
import {
  copyToClipboard,
  downloadTextFile,
  formatBriefMarkdown,
  formatBriefText,
} from "@/lib/utils/export";

interface ProjectBriefTabProps {
  brief: EditableProjectBrief;
  analysisMode: AnalysisMode;
  onChange: (updated: EditableProjectBrief) => void;
  onFeedback: (type: "success" | "error", message: string) => void;
}

type TextFieldKey =
  | "projectTitle"
  | "projectOverview"
  | "confirmedTimeline"
  | "acceptanceCriteria";

type ListFieldKey =
  | "confirmedObjectives"
  | "confirmedDeliverables"
  | "confirmedFeatures"
  | "confirmedConstraints"
  | "confirmedResponsibilities"
  | "openDecisions"
  | "scopeClarificationNotes";

export function ProjectBriefTab({
  brief,
  analysisMode,
  onChange,
  onFeedback,
}: ProjectBriefTabProps) {
  const [previewMode, setPreviewMode] = useState(false);

  const updateTextField = (key: TextFieldKey, newValue: string) => {
    const current: BriefTextField = brief[key];
    const isBackToOriginal = newValue === current.originalValue;
    const nextSource = isBackToOriginal
      ? current.isConfirmed
        ? "extracted"
        : "to_be_confirmed"
      : "user_edited";

    onChange({
      ...brief,
      [key]: {
        ...current,
        value: newValue,
        source: nextSource,
      },
    });
  };

  const revertTextField = (key: TextFieldKey) => {
    const current: BriefTextField = brief[key];
    onChange({
      ...brief,
      [key]: {
        ...current,
        value: current.originalValue,
        source: current.isConfirmed ? "extracted" : "to_be_confirmed",
      },
    });
  };

  const updateListItem = (key: ListFieldKey, id: string, newText: string) => {
    const updatedList = brief[key].map((item) => {
      if (item.id !== id) return item;
      const isBackToOriginal =
        item.originalText !== undefined && newText === item.originalText;
      return {
        ...item,
        text: newText,
        source:
          item.source === "user_added"
            ? ("user_added" as const)
            : isBackToOriginal
            ? ("extracted" as const)
            : ("user_edited" as const),
      };
    });
    onChange({ ...brief, [key]: updatedList });
  };

  const addListItem = (key: ListFieldKey) => {
    const newItem: BriefListItem = {
      id: `${key}-user-${crypto.randomUUID()}`,
      text: "",
      source: "user_added",
    };
    onChange({ ...brief, [key]: [...brief[key], newItem] });
  };

  const removeListItem = (key: ListFieldKey, id: string) => {
    onChange({
      ...brief,
      [key]: brief[key].filter((item) => item.id !== id),
    });
  };

  const handleCopyBrief = async () => {
    const md = formatBriefMarkdown(brief);
    const res = await copyToClipboard(md);
    if (res.ok) {
      onFeedback("success", "Project brief copied to clipboard.");
    } else {
      onFeedback("error", res.error ?? "Failed to copy brief.");
    }
  };

  const safeSlug = (brief.projectTitle.value || "project-brief")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  const renderTextSection = (
    key: TextFieldKey,
    label: string,
    multiline = false
  ) => {
    const field = brief[key];
    const isEmpty = field.value.trim().length === 0;
    return (
      <div className="space-y-1.5 rounded-xl border border-rule bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor={`brief-${key}`}
            className="text-[13px] font-bold text-graphite"
          >
            {label}
          </label>
          <div className="flex items-center gap-2">
            <ProvenanceBadge
              source={field.source}
              analysisMode={analysisMode}
            />
            {field.source === "user_edited" && (
              <button
                type="button"
                onClick={() => revertTextField(key)}
                title="Revert to original extracted value"
                className="inline-flex items-center gap-1 rounded border border-rule px-2 py-0.5 text-[13px] text-graphite hover:bg-sunk"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Revert
              </button>
            )}
          </div>
        </div>

        {multiline ? (
          <textarea
            id={`brief-${key}`}
            rows={3}
            value={field.value}
            onChange={(e) => updateTextField(key, e.target.value)}
            placeholder="To be confirmed"
            className="w-full rounded-lg border border-rule bg-sunk/50 px-3 py-2 text-sm text-ink focus:border-action focus:bg-surface focus:outline-none focus:ring-2 focus:ring-action/20"
          />
        ) : (
          <input
            id={`brief-${key}`}
            type="text"
            value={field.value}
            onChange={(e) => updateTextField(key, e.target.value)}
            placeholder="To be confirmed"
            className="w-full rounded-lg border border-rule bg-sunk/50 px-3 py-2 text-sm text-ink focus:border-action focus:bg-surface focus:outline-none focus:ring-2 focus:ring-action/20"
          />
        )}

        {isEmpty && (
          <p className="text-[13px] text-unclear">
            Field is empty — consider marking as &ldquo;To be confirmed&rdquo; before sharing.
          </p>
        )}
      </div>
    );
  };

  const renderListSection = (
    key: ListFieldKey,
    label: string,
    emptyText: string
  ) => {
    const items = brief[key];
    return (
      <div className="space-y-2.5 rounded-xl border border-rule bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-[13px] font-bold text-graphite">
            {label} ({items.length})
          </h4>
          <button
            type="button"
            onClick={() => addListItem(key)}
            className="inline-flex items-center gap-1 rounded-md border border-rule bg-sunk px-2.5 py-1 text-[13px] font-medium text-graphite hover:bg-sunk"
          >
            <Plus className="h-3.5 w-3.5 text-action" aria-hidden="true" />
            Add item
          </button>
        </div>

        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-rule bg-sunk px-3 py-2.5 text-[13px] italic text-graphite">
            {emptyText}
          </p>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-1.5 rounded-lg border border-rule bg-sunk/50 p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <ProvenanceBadge
                    source={item.source}
                    analysisMode={analysisMode}
                  />
                  <button
                    type="button"
                    onClick={() => removeListItem(key, item.id)}
                    aria-label="Remove item"
                    className="rounded p-1 text-graphite hover:bg-missing-wash hover:text-missing"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <input
                  type="text"
                  value={item.text}
                  onChange={(e) => updateListItem(key, item.id, e.target.value)}
                  placeholder="Enter item details..."
                  className="w-full rounded border border-rule bg-surface px-2.5 py-1.5 text-sm text-ink focus:border-action focus:outline-none focus:ring-2 focus:ring-action/20"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rule bg-surface p-4">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            Project brief
          </h3>
          <p className="text-[13px] text-graphite">
            Grounded in confirmed facts only. Manual edits are clearly tagged as{" "}
            <span className="font-medium text-action">User-Edited</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewMode(!previewMode)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3 py-1.5 text-[14px] font-medium text-ink hover:bg-sunk"
          >
            {previewMode ? (
              <>
                <PenLine className="h-3.5 w-3.5 text-action" aria-hidden="true" />
                Edit brief
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 text-action" aria-hidden="true" />
                Preview
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyBrief}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3 py-1.5 text-[14px] font-medium text-ink hover:bg-sunk"
          >
            <Copy className="h-3.5 w-3.5 text-action" aria-hidden="true" />
            Copy brief
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile(`${safeSlug || "brief"}.md`, formatBriefMarkdown(brief))
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-action px-3 py-1.5 text-[13px] font-semibold text-action-ink hover:bg-action-hover"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download .md
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile(`${safeSlug || "brief"}.txt`, formatBriefText(brief))
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3 py-1.5 text-[14px] font-medium text-ink hover:bg-sunk"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            .txt
          </button>
        </div>
      </div>

      {previewMode ? (
        <div className="rounded-xl border border-rule bg-surface p-6">
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink">
            {formatBriefMarkdown(brief)}
          </pre>
        </div>
      ) : (
        <div className="space-y-4">
          {renderTextSection("projectTitle", "1. Project Title")}
          {renderTextSection("projectOverview", "2. Project Overview", true)}
          {renderListSection(
            "confirmedObjectives",
            "3. Confirmed Objectives",
            "To be confirmed — no explicit objectives extracted."
          )}
          {renderListSection(
            "confirmedDeliverables",
            "4. Confirmed Deliverables",
            "To be confirmed — no confirmed deliverables yet."
          )}
          {renderListSection(
            "confirmedFeatures",
            "5. Confirmed Features",
            "To be confirmed — no explicit features confirmed."
          )}
          {renderListSection(
            "confirmedConstraints",
            "6. Confirmed Constraints",
            "To be confirmed — no explicit technical or budget constraints stated."
          )}
          {renderTextSection("confirmedTimeline", "7. Confirmed Timeline")}
          {renderListSection(
            "confirmedResponsibilities",
            "8. Confirmed Responsibilities",
            "To be confirmed — client and developer responsibilities not yet specified."
          )}
          {renderTextSection(
            "acceptanceCriteria",
            "9. Acceptance Criteria",
            true
          )}
          {renderListSection(
            "openDecisions",
            "10. Open Decisions",
            "No open decisions recorded."
          )}
          {renderListSection(
            "scopeClarificationNotes",
            "11. Scope Clarification Notes",
            "No scope clarification notes recorded."
          )}
        </div>
      )}
    </div>
  );
}
