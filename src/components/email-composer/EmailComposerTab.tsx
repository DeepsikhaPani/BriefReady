"use client";

import { useEffect, useState } from "react";
import {
  Mail,
  Copy,
  Save,
  Send,
  RefreshCw,
  Minimize2,
  Maximize2,
  ShieldAlert,
  CheckCircle2,
  X,
  Link2,
  Unlink,
  Loader2,
} from "lucide-react";
import {
  AnalysisResult,
  EditableProjectBrief,
  EmailDraft,
  EmailTemplateType,
  SentEmailRecord,
} from "@/types/analysis";
import {
  generateGroundedEmailDraft,
  validateEmailList,
} from "@/lib/email/generator";
import { copyToClipboard } from "@/lib/utils/export";

interface EmailComposerTabProps {
  analysis: AnalysisResult;
  brief: EditableProjectBrief;
  onFeedback: (type: "success" | "error", message: string) => void;
}

const TEMPLATE_LABELS: Record<EmailTemplateType, string> = {
  clarification_request: "1. Clarification Request",
  follow_up_reminder: "2. Follow-Up Reminder",
  confirmed_scope: "3. Confirmed Project Scope",
  project_summary: "4. Project Summary",
  scope_approval: "5. Scope Approval Request",
  meeting_request: "6. Meeting Request",
  custom: "7. Custom Email",
};

const DRAFT_STORAGE_KEY = "briefready_email_draft_v1";

export function EmailComposerTab({
  analysis,
  brief,
  onFeedback,
}: EmailComposerTabProps) {
  const [draft, setDraft] = useState<EmailDraft>(() =>
    generateGroundedEmailDraft({
      template: "clarification_request",
      tone: "professional",
      analysis,
      brief,
    })
  );

  const [gmailStatus, setGmailStatus] = useState<{
    connected: boolean;
    configured: boolean;
  }>({ connected: false, configured: false });
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendHistory, setSendHistory] = useState<SentEmailRecord[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/google/status")
      .then((r) => r.json())
      .then((d) =>
        setGmailStatus({
          connected: Boolean(d.connected),
          configured: Boolean(d.configured),
        })
      )
      .catch(() => {});
  }, []);

  const regenerate = (
    template: EmailTemplateType,
    tone: EmailDraft["tone"],
    modifier: "normal" | "shorten" | "expand" = "normal"
  ) => {
    const next = generateGroundedEmailDraft({
      template,
      tone,
      analysis,
      brief,
      modifier,
    });
    setDraft((prev) => ({
      ...next,
      recipient: prev.recipient,
      cc: prev.cc,
      bcc: prev.bcc,
    }));
  };

  const handleSaveDraft = () => {
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      onFeedback("success", "Email draft saved locally.");
    } catch {
      onFeedback("error", "Could not save draft to browser storage.");
    }
  };

  const handleCopyEmail = async () => {
    const full = `To: ${draft.recipient}\n${
      draft.cc ? `CC: ${draft.cc}\n` : ""
    }${draft.bcc ? `BCC: ${draft.bcc}\n` : ""}Subject: ${draft.subject}\n\n${
      draft.body
    }`;
    const res = await copyToClipboard(full);
    if (res.ok) {
      onFeedback("success", "Email copied to clipboard.");
    } else {
      onFeedback("error", res.error ?? "Failed to copy email.");
    }
  };

  const handleOpenSendConfirm = () => {
    setValidationError(null);
    const toCheck = validateEmailList(draft.recipient);
    if (!toCheck.valid || toCheck.emails.length === 0) {
      setValidationError(
        toCheck.invalidEmail
          ? `Invalid recipient email: ${toCheck.invalidEmail}`
          : "Please enter at least one valid recipient email address."
      );
      return;
    }
    const ccCheck = validateEmailList(draft.cc);
    if (!ccCheck.valid) {
      setValidationError(`Invalid CC email: ${ccCheck.invalidEmail}`);
      return;
    }
    const bccCheck = validateEmailList(draft.bcc);
    if (!bccCheck.valid) {
      setValidationError(`Invalid BCC email: ${bccCheck.invalidEmail}`);
      return;
    }
    if (!draft.subject.trim() || !draft.body.trim()) {
      setValidationError("Subject and email body cannot be empty.");
      return;
    }
    setShowConfirmModal(true);
  };

  const handleConfirmSend = async () => {
    if (isSending) return;
    setIsSending(true);
    const idempotencyKey = crypto.randomUUID();

    try {
      const res = await fetch("/api/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient: draft.recipient,
          cc: draft.cc,
          bcc: draft.bcc,
          subject: draft.subject,
          body: draft.body,
          confirmedByUser: true,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data?.error ?? "Failed to send email via Gmail.";
        setSendHistory((prev) => [
          {
            id: idempotencyKey,
            recipient: draft.recipient,
            cc: draft.cc,
            bcc: draft.bcc,
            subject: draft.subject,
            body: draft.body,
            template: draft.template,
            sentAt: new Date().toISOString(),
            status: "failed",
            error: msg,
          },
          ...prev,
        ]);
        onFeedback("error", msg);
        setShowConfirmModal(false);
        return;
      }

      setSendHistory((prev) => [
        {
          id: idempotencyKey,
          gmailMessageId: data.gmailMessageId,
          recipient: draft.recipient,
          cc: draft.cc,
          bcc: draft.bcc,
          subject: draft.subject,
          body: draft.body,
          template: draft.template,
          sentAt: data.sentAt,
          status: "sent",
        },
        ...prev,
      ]);
      setShowConfirmModal(false);
      onFeedback(
        "success",
        `Email sent via Gmail (Message ID: ${data.gmailMessageId}).`
      );
    } catch {
      onFeedback("error", "Network error while sending email.");
    } finally {
      setIsSending(false);
    }
  };

  const handleDisconnectGmail = async () => {
    await fetch("/api/auth/google/disconnect", { method: "POST" });
    setGmailStatus((prev) => ({ ...prev, connected: false }));
    onFeedback("success", "Gmail disconnected.");
  };

  return (
    <div className="space-y-4">
      {/* Gmail Connection Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2.5">
          <Mail className="h-4 w-4 text-blue-600" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Client Email Composer &amp; Gmail
            </h3>
            <p className="text-xs text-slate-500">
              Drafts are grounded in confirmed project context. Explicit confirmation is required before sending.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {gmailStatus.connected ? (
            <>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Gmail Connected
              </span>
              <button
                type="button"
                onClick={handleDisconnectGmail}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                Disconnect
              </button>
            </>
          ) : gmailStatus.configured ? (
            <a
              href="/api/auth/google"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              Connect Gmail (OAuth)
            </a>
          ) : (
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
              Gmail OAuth not configured (Copy/Draft mode active)
            </span>
          )}
        </div>
      </div>

      {/* Template & Tone Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Email Template
            </label>
            <select
              value={draft.template}
              onChange={(e) =>
                regenerate(e.target.value as EmailTemplateType, draft.tone)
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900"
            >
              {Object.entries(TEMPLATE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Tone
            </label>
            <select
              value={draft.tone}
              onChange={(e) =>
                regenerate(
                  draft.template,
                  e.target.value as EmailDraft["tone"]
                )
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900"
            >
              <option value="professional">Professional</option>
              <option value="friendly">Friendly</option>
              <option value="concise">Concise</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => regenerate(draft.template, draft.tone, "shorten")}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            Shorten
          </button>
          <button
            type="button"
            onClick={() => regenerate(draft.template, draft.tone, "expand")}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            Expand
          </button>
          <button
            type="button"
            onClick={() => regenerate(draft.template, draft.tone, "normal")}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Regenerate
          </button>
        </div>
      </div>

      {/* Email Editor */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Recipient (To)
            </label>
            <input
              type="email"
              value={draft.recipient}
              onChange={(e) => {
                setDraft({ ...draft, recipient: e.target.value });
                setValidationError(null);
              }}
              placeholder="client@example.com"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              CC
            </label>
            <input
              type="text"
              value={draft.cc}
              onChange={(e) => setDraft({ ...draft, cc: e.target.value })}
              placeholder="optional@example.com"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              BCC
            </label>
            <input
              type="text"
              value={draft.bcc}
              onChange={(e) => setDraft({ ...draft, bcc: e.target.value })}
              placeholder="optional@example.com"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-500">
            Subject
          </label>
          <input
            type="text"
            value={draft.subject}
            onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-500">
            Email Body
          </label>
          <textarea
            rows={10}
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        {validationError && (
          <p className="text-xs font-medium text-rose-600">{validationError}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Copy className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              Copy Email
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Save Draft
            </button>
          </div>

          <button
            type="button"
            onClick={handleOpenSendConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Review &amp; Send via Gmail
          </button>
        </div>
      </div>

      {/* Communication History */}
      {sendHistory.length > 0 && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Communication History ({sendHistory.length})
          </h4>
          {sendHistory.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  To: {item.recipient} — {item.subject}
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                    item.status === "sent"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {item.status.toUpperCase()}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {new Date(item.sentAt).toLocaleString()}
                {item.gmailMessageId
                  ? ` • Gmail ID: ${item.gmailMessageId}`
                  : ""}
                {item.error ? ` • Error: ${item.error}` : ""}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Mandatory Send Confirmation Modal */}
      {showConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-send-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-amber-600" aria-hidden="true" />
                <h4
                  id="confirm-send-title"
                  className="text-sm font-bold text-slate-900"
                >
                  Confirm Email Before Sending
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
              <p>
                <strong>To:</strong> {draft.recipient}
              </p>
              {draft.cc && (
                <p>
                  <strong>CC:</strong> {draft.cc}
                </p>
              )}
              {draft.bcc && (
                <p>
                  <strong>BCC:</strong> {draft.bcc}
                </p>
              )}
              <p>
                <strong>Subject:</strong> {draft.subject}
              </p>
              <div className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap border-t border-slate-200 pt-2 font-mono text-[11px]">
                {draft.body}
              </div>
            </div>

            {!gmailStatus.connected && (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Gmail is not connected yet. Connect Gmail first, or use Copy Email to send from your mail client.
              </p>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSending || !gmailStatus.connected}
                onClick={handleConfirmSend}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300"
              >
                {isSending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Confirm &amp; Send via Gmail
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
