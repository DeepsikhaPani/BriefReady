import {
  AnalysisResult,
  EditableProjectBrief,
  EmailDraft,
  EmailTemplateType,
} from "@/types/analysis";

const EMAIL_REGEX = /^[^\s@<>,;"()[\]\\]{1,64}@[^\s@<>,;"()[\]\\]+\.[^\s@<>,;"()[\]\\]+$/;

export function validateEmailList(raw: string): {
  valid: boolean;
  emails: string[];
  invalidEmail?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, emails: [] };

  const parts = trimmed
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const email of parts) {
    if (email.length > 254 || !EMAIL_REGEX.test(email)) {
      return { valid: false, emails: [], invalidEmail: email };
    }
  }
  return { valid: true, emails: parts };
}

export function generateGroundedEmailDraft(params: {
  template: EmailTemplateType;
  tone: "professional" | "friendly" | "concise";
  analysis: AnalysisResult;
  brief: EditableProjectBrief;
  modifier?: "normal" | "shorten" | "expand";
}): EmailDraft {
  const { template, tone, analysis, brief, modifier = "normal" } = params;
  const title = brief.projectTitle.value || analysis.projectTitle;

  const confirmedDeliverables =
    brief.confirmedDeliverables.length > 0
      ? brief.confirmedDeliverables.map((d) => `- ${d.text}`).join("\n")
      : "- To be confirmed";

  const topQuestions =
    analysis.clarificationQuestions.length > 0
      ? analysis.clarificationQuestions
          .slice(0, 6)
          .map((q, i) => `${i + 1}. ${q.question}`)
          .join("\n")
      : "No open questions at this time.";

  const greeting =
    tone === "friendly"
      ? "Hi there,\n\nHope you're having a great week!"
      : tone === "concise"
      ? "Hello,"
      : "Hello,\n\nThank you for sharing the details for this project.";

  const signOff =
    tone === "friendly"
      ? "Looking forward to hearing from you!\n\nBest regards,"
      : tone === "concise"
      ? "Best regards,"
      : "Please let me know your thoughts so we can finalise the next steps.\n\nBest regards,";

  let subject = `${title} — Project Update`;
  let coreBody = "";

  switch (template) {
    case "clarification_request":
      subject = `Clarification Questions: ${title}`;
      coreBody = `I have reviewed your request for "${title}" and summarised what is confirmed so far:\n${confirmedDeliverables}\n\nBefore we finalise the scope and timeline, could you please clarify the following items?\n\n${topQuestions}`;
      break;
    case "follow_up_reminder":
      subject = `Follow-Up: Open Questions for ${title}`;
      coreBody = `Just following up on our earlier note regarding "${title}". Whenever you have a moment, please share your answers to these remaining questions so we can lock in the schedule:\n\n${topQuestions}`;
      break;
    case "confirmed_scope":
      subject = `Confirmed Project Scope: ${title}`;
      coreBody = `Here is the confirmed scope for "${title}" based on our discussions:\n\nOverview:\n${brief.projectOverview.value}\n\nConfirmed Deliverables:\n${confirmedDeliverables}\n\nTimeline: ${brief.confirmedTimeline.value}\nAcceptance Criteria: ${brief.acceptanceCriteria.value}`;
      break;
    case "project_summary":
      subject = `Project Brief Summary: ${title}`;
      coreBody = `Below is a summary of "${title}":\n\n${brief.projectOverview.value}\n\nConfirmed Deliverables:\n${confirmedDeliverables}\n\nOpen Decisions:\n${
        brief.openDecisions.length > 0
          ? brief.openDecisions.map((d) => `- ${d.text}`).join("\n")
          : "- None"
      }`;
      break;
    case "scope_approval":
      subject = `Scope Approval Request: ${title}`;
      coreBody = `Please review and reply to confirm your approval of the following agreed scope for "${title}":\n\nConfirmed Deliverables:\n${confirmedDeliverables}\n\nTimeline: ${brief.confirmedTimeline.value}\nAcceptance Criteria: ${brief.acceptanceCriteria.value}\n\nOnce approved, we will proceed with implementation.`;
      break;
    case "meeting_request":
      subject = `Quick Alignment Call: ${title}`;
      coreBody = `I would love to schedule a brief 15–20 minute call to align on "${title}" and walk through a few open items:\n\n${topQuestions}\n\nPlease let me know a couple of times that work well for you.`;
      break;
    case "custom":
      subject = `${title}`;
      coreBody = `Regarding "${title}":\n\n${brief.projectOverview.value}`;
      break;
  }

  let body = `${greeting}\n\n${coreBody}\n\n${signOff}`;

  if (modifier === "shorten") {
    body = `${greeting}\n\n${coreBody
      .split("\n")
      .slice(0, 8)
      .join("\n")}\n\n${signOff}`;
  } else if (modifier === "expand") {
    body = `${greeting}\n\n${coreBody}\n\nTimeline Status: ${brief.confirmedTimeline.value}\nAcceptance Criteria: ${brief.acceptanceCriteria.value}\n\n${signOff}`;
  }

  return {
    template,
    recipient: "",
    cc: "",
    bcc: "",
    subject,
    body,
    tone,
  };
}
