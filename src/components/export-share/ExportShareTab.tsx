"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  FileText,
  FlaskConical,
  Link2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  downloadDocxFile,
  downloadTextFile,
  ExportFormat,
  ExportScope,
  generateExportContent,
  openPrintablePDFView,
} from "@/lib/export/document-generator";
import { copyToClipboard } from "@/lib/utils/export";
import { TestCaseItem, UserStoryItem, WorkspaceProject } from "@/types/project";

interface ExportShareTabProps {
  project: WorkspaceProject;
  onUpdateDevPrep: (
    userStories: UserStoryItem[],
    testCases: TestCaseItem[]
  ) => void;
  onUpdateShareToken: (token: string) => void;
  onSyncClientReview: (payload: {
    status: WorkspaceProject["status"];
    answers: Record<string, string>;
  }) => void;
}

export function ExportShareTab({
  project,
  onUpdateDevPrep,
  onUpdateShareToken,
  onSyncClientReview,
}: ExportShareTabProps) {
  const [scope, setScope] = useState<ExportScope>("complete_srs");
  const [format, setFormat] = useState<ExportFormat>("markdown");
  const [generatingDevPrep, setGeneratingDevPrep] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [syncingReview, setSyncingReview] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const preview = generateExportContent(project, scope);
  const shareUrl =
    typeof window !== "undefined" && project.shareToken
      ? `${window.location.origin}/review/${project.shareToken}`
      : "";

  const handleExport = () => {
    const slug = project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "briefready";

    if (format === "markdown") {
      downloadTextFile(`${slug}-${scope}.md`, preview.markdown, "text/markdown");
    } else if (format === "txt") {
      downloadTextFile(`${slug}-${scope}.txt`, preview.text, "text/plain");
    } else if (format === "docx") {
      downloadDocxFile(`${slug}-${scope}.docx`, project, scope);
    } else if (format === "pdf") {
      const ok = openPrintablePDFView(project, scope);
      if (!ok) {
        setStatusMessage("Popup blocked — please allow popups to print/save PDF.");
      }
    }
  };

  const handleGenerateDevPrep = async () => {
    if (!project.analysis || project.analysis.requirements.length === 0) return;
    setGeneratingDevPrep(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/dev-prep/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectTitle: project.name,
          requirements: project.analysis.requirements,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        onUpdateDevPrep(json.userStories ?? [], json.testCases ?? []);
        setStatusMessage(
          `Generated ${json.userStories?.length ?? 0} user stories and ${json.testCases?.length ?? 0} test cases (${json.mode}).`
        );
      }
    } finally {
      setGeneratingDevPrep(false);
    }
  };

  const handleCreateShareLink = async () => {
    setSharing(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          projectName: project.name,
          projectDescription: project.description,
          status: project.status,
          requirements: project.analysis?.requirements ?? [],
          clarificationQuestions:
            project.analysis?.clarificationQuestions ?? [],
          brief: project.editableBrief,
          existingToken: project.shareToken,
        }),
      });
      const json = await res.json();
      if (res.ok && json.token) {
        onUpdateShareToken(json.token);
        setStatusMessage("Shareable client review link is ready.");
      }
    } finally {
      setSharing(false);
    }
  };

  const handleSyncReview = async () => {
    if (!project.shareToken) return;
    setSyncingReview(true);
    try {
      const res = await fetch(
        `/api/share/${encodeURIComponent(project.shareToken)}`
      );
      if (res.ok) {
        const json = await res.json();
        onSyncClientReview({
          status: json.status,
          answers: json.clientAnswers ?? {},
        });
        setStatusMessage(
          `Synced client review status: ${String(json.status).replace("_", " ")}.`
        );
      }
    } finally {
      setSyncingReview(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* SRS & Document Export */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#0d1c2e] dark:text-white">
              <FileText className="h-4 w-4 text-[#2563eb]" />
              SRS &amp; Document Export
            </h2>
            <p className="text-xs text-[#434655] dark:text-slate-400">
              Export strictly grounded project records. Unspecified details are
              explicitly marked rather than invented.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as ExportScope)}
              aria-label="Export document scope"
              className="rounded-lg border border-[#c3c6d7] bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="complete_srs">Complete SRS (15 Sections)</option>
              <option value="complete_brief">Complete Project Brief</option>
              <option value="requirements_only">Requirements Only</option>
              <option value="clarification_questions">
                Clarification Questions
              </option>
              <option value="checklist">Checklist</option>
              <option value="project_summary">Project Summary</option>
            </select>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as ExportFormat)}
              aria-label="Export file format"
              className="rounded-lg border border-[#c3c6d7] bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="markdown">Markdown (.md)</option>
              <option value="docx">Word (.docx)</option>
              <option value="pdf">PDF (Print Layout)</option>
              <option value="txt">Plain Text (.txt)</option>
            </select>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
          </div>
        </div>

        <pre className="mt-4 max-h-64 overflow-auto rounded-xl border border-[#e2e8f0] bg-[#f8f9ff] p-4 font-mono text-[11px] text-[#0d1c2e] dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
          {preview.markdown}
        </pre>
      </section>

      {/* Client Collaboration & Shareable Review */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#0d1c2e] dark:text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Client Collaboration &amp; Approval
            </h2>
            <p className="text-xs text-[#434655] dark:text-slate-400">
              Current approval state:{" "}
              <strong className="uppercase">
                {project.status.replace("_", " ")}
              </strong>
              . Share a secure token link for client review.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={sharing}
              onClick={handleCreateShareLink}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d1c2e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e293b] disabled:opacity-50"
            >
              {sharing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              {project.shareToken
                ? "Update Shared Snapshot"
                : "Generate Shareable Link"}
            </button>
            {project.shareToken && (
              <button
                type="button"
                disabled={syncingReview}
                onClick={handleSyncReview}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c3c6d7] px-3 py-1.5 text-xs font-medium text-[#0d1c2e] hover:bg-[#eff4ff] dark:border-slate-700 dark:text-slate-200"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncingReview ? "animate-spin" : ""}`}
                />
                Sync Client Feedback
              </button>
            )}
          </div>
        </div>

        {shareUrl && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8f9ff] p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
            <span className="truncate font-mono text-[#2563eb]">{shareUrl}</span>
            <button
              type="button"
              onClick={async () => {
                await copyToClipboard(shareUrl);
                setStatusMessage("Client review link copied to clipboard.");
              }}
              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#c3c6d7] bg-white px-2.5 py-1 font-medium text-[#0d1c2e]"
            >
              <Copy className="h-3 w-3" />
              Copy Link
            </button>
          </div>
        )}
      </section>

      {/* Development Prep: User Stories, Test Cases & Traceability */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#0d1c2e] dark:text-white">
              <FlaskConical className="h-4 w-4 text-indigo-600" />
              User Stories, Test Cases &amp; Traceability
            </h2>
            <p className="text-xs text-[#434655] dark:text-slate-400">
              Convert approved requirements into development-ready user stories
              and QA test scenarios.
            </p>
          </div>
          <button
            type="button"
            disabled={generatingDevPrep || !project.analysis}
            onClick={handleGenerateDevPrep}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            {generatingDevPrep ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Generate Stories &amp; Test Cases
          </button>
        </div>

        {statusMessage && (
          <p className="mt-3 text-xs font-medium text-[#2563eb]">
            {statusMessage}
          </p>
        )}

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
              User Stories ({project.userStories.length})
            </h3>
            {project.userStories.length === 0 ? (
              <p className="text-xs text-[#64748b]">
                No user stories generated yet.
              </p>
            ) : (
              project.userStories.map((story) => (
                <div
                  key={story.id}
                  className="rounded-xl border border-[#e2e8f0] p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#2563eb]">
                      {story.id} → {story.relatedRequirementId}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDevPrep(
                          project.userStories.map((s) =>
                            s.id === story.id
                              ? { ...s, verified: !s.verified }
                              : s
                          ),
                          project.testCases
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        story.verified
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {story.verified ? "Verified" : "AI Generated"}
                    </button>
                  </div>
                  <p className="mt-1 font-medium text-[#0d1c2e] dark:text-white">
                    {story.formattedStory}
                  </p>
                  <ul className="mt-1.5 list-disc pl-4 text-[11px] text-[#434655] dark:text-slate-400">
                    {story.acceptanceCriteria.map((ac, i) => (
                      <li key={i}>{ac}</li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
              Test Cases ({project.testCases.length})
            </h3>
            {project.testCases.length === 0 ? (
              <p className="text-xs text-[#64748b]">
                No test cases generated yet.
              </p>
            ) : (
              project.testCases.map((tc) => (
                <div
                  key={tc.id}
                  className="rounded-xl border border-[#e2e8f0] p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-indigo-600">
                      {tc.id} → {tc.relatedRequirementId} ({tc.priority})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDevPrep(
                          project.userStories,
                          project.testCases.map((item) =>
                            item.id === tc.id
                              ? { ...item, verified: !item.verified }
                              : item
                          )
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        tc.verified
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {tc.verified ? "Verified" : "AI Generated"}
                    </button>
                  </div>
                  <p className="mt-1 font-medium text-[#0d1c2e] dark:text-white">
                    {tc.scenario}
                  </p>
                  <p className="mt-1 text-[11px] text-[#434655] dark:text-slate-400">
                    <strong>Expected:</strong> {tc.expectedResult}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
