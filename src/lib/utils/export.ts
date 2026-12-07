import {
  AnalysisResult,
  BriefListItem,
  BriefTextField,
  ClarificationQuestion,
  ConfirmedDeliverableItem,
  EditableProjectBrief,
  UnclearDeliverableItem,
} from "@/types/analysis";

function formatFieldTag(field: BriefTextField): string {
  if (field.source === "user_edited") return " [User-Edited]";
  // Don't repeat the marker when the value already says it ("To be confirmed [To be confirmed]").
  if (field.source === "to_be_confirmed" && !/to be confirmed/i.test(field.value)) return " [To be confirmed]";
  return "";
}

/** A text field's value, or "To be confirmed" when it was left blank. */
function fieldValue(field: BriefTextField): string {
  return field.value.trim() || "To be confirmed";
}

/** Rows the user added but never filled in are not content. */
export function nonBlankItems(items: BriefListItem[]): BriefListItem[] {
  return items.filter((item) => item.text.trim().length > 0);
}

function formatListSection(allItems: BriefListItem[], emptyFallback: string): string {
  const items = nonBlankItems(allItems);
  if (items.length === 0) return `- ${emptyFallback}`;
  return items
    .map((item) => {
      const tag =
        item.source === "user_edited"
          ? " *(User-Edited)*"
          : item.source === "user_added"
          ? " *(User-Added)*"
          : "";
      return `- ${item.text}${tag}`;
    })
    .join("\n");
}

export function formatBriefMarkdown(brief: EditableProjectBrief): string {
  return `# ${fieldValue(brief.projectTitle)}${formatFieldTag(brief.projectTitle)}

## Project Overview
${fieldValue(brief.projectOverview)}${formatFieldTag(brief.projectOverview)}

## Confirmed Objectives
${formatListSection(brief.confirmedObjectives, "To be confirmed")}

## Confirmed Deliverables
${formatListSection(brief.confirmedDeliverables, "To be confirmed")}

## Confirmed Features
${formatListSection(brief.confirmedFeatures, "To be confirmed")}

## Confirmed Constraints
${formatListSection(brief.confirmedConstraints, "To be confirmed")}

## Confirmed Timeline
${fieldValue(brief.confirmedTimeline)}${formatFieldTag(brief.confirmedTimeline)}

## Confirmed Responsibilities
${formatListSection(brief.confirmedResponsibilities, "To be confirmed")}

## Acceptance Criteria
${fieldValue(brief.acceptanceCriteria)}${formatFieldTag(brief.acceptanceCriteria)}

## Open Decisions
${formatListSection(brief.openDecisions, "None identified")}

## Scope Clarification Notes
${formatListSection(brief.scopeClarificationNotes, "None identified")}
`;
}

export function formatBriefText(brief: EditableProjectBrief): string {
  return formatBriefMarkdown(brief)
    .replace(/^#+\s*/gm, "")
    .replace(/\*\(([^)]+)\)\*/g, "[$1]");
}

export function formatQuestionsText(questions: ClarificationQuestion[]): string {
  if (questions.length === 0) return "No clarification questions generated.";
  return questions
    .map(
      (q, i) =>
        `${i + 1}. [${q.priority.toUpperCase()} - ${q.impactArea}] ${q.question}\n   Why it matters: ${q.whyItMatters}`
    )
    .join("\n\n");
}

export function formatChecklistText(
  confirmed: ConfirmedDeliverableItem[],
  needsClarification: UnclearDeliverableItem[]
): string {
  const confirmedLines =
    confirmed.length > 0
      ? confirmed
          .map(
            (d) =>
              `- [${d.completed ? "x" : " "}] ${d.title}: ${d.description}${
                d.notes ? ` (Notes: ${d.notes})` : ""
              }`
          )
          .join("\n")
      : "- No confirmed deliverables yet";

  const unclearLines =
    needsClarification.length > 0
      ? `\n\nNeeds Clarification (Not Confirmed):\n` +
        needsClarification
          .map((d) => `- [?] ${d.title}: ${d.description} (${d.reason})`)
          .join("\n")
      : "";

  return `Confirmed Deliverables:\n${confirmedLines}${unclearLines}`;
}

export function formatCompleteAnalysisText(
  analysis: AnalysisResult,
  brief: EditableProjectBrief,
  confirmedDeliverables: ConfirmedDeliverableItem[],
  unclearDeliverables: UnclearDeliverableItem[]
): string {
  return `BRIEFREADY ANALYSIS REPORT
Mode: ${analysis.providerLabel}
Analyzed: ${new Date(analysis.analyzedAt).toLocaleString()}

=== ORIGINAL REQUEST ===
${analysis.originalRequest}

=== SUMMARY ===
Total Requirements: ${analysis.summary.totalRequirements}
Confirmed: ${analysis.summary.confirmedCount}
Unclear: ${analysis.summary.unclearCount}
Missing Decisions: ${analysis.summary.missingCount}
High-Priority Questions: ${analysis.summary.highPriorityQuestionsCount}

=== CLARIFICATION QUESTIONS ===
${formatQuestionsText(analysis.clarificationQuestions)}

=== DELIVERABLES CHECKLIST ===
${formatChecklistText(confirmedDeliverables, unclearDeliverables)}

=== PROJECT BRIEF ===
${formatBriefMarkdown(brief)}
`;
}

export async function copyToClipboard(
  text: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return { ok: true };
    }
    return {
      ok: false,
      error: "Clipboard API is unavailable in this browser context.",
    };
  } catch {
    return {
      ok: false,
      error: "Clipboard permission denied. Please copy manually.",
    };
  }
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
