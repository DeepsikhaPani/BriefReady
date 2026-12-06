"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  AlertTriangle,
  FileText,
  Send,
  ShieldCheck,
  Loader2,
  HelpCircle,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/theme/ThemeProvider";
import type { SharedReviewPayload } from "@/lib/share/store";

export default function ClientReviewPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f8f9ff] p-6">
          <div className="flex items-center gap-2 text-sm text-[#434655]">
            <Loader2 className="h-4 w-4 animate-spin text-[#2563eb]" />
            Loading client review workspace...
          </div>
        </main>
      }
    >
      <ClientReviewContent />
    </Suspense>
  );
}

function ClientReviewContent() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";

  const [data, setData] = useState<SharedReviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [clientName, setClientName] = useState("Client Reviewer");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [approvals, setApprovals] = useState<
    Record<string, "approved" | "changes_requested">
  >({});
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/share/${encodeURIComponent(token)}`);
        const json = await res.json();
        if (!res.ok) {
          if (!cancelled) setError(json?.error ?? "Unable to load review.");
          return;
        }
        if (!cancelled) {
          setData(json as SharedReviewPayload);
          setAnswers((json as SharedReviewPayload).clientAnswers ?? {});
          setApprovals((json as SharedReviewPayload).clientApprovals ?? {});
        }
      } catch {
        if (!cancelled) setError("Network error while loading review.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const submitReview = async (
    overallStatus?: "approved" | "changes_requested"
  ) => {
    if (!data) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/share/${encodeURIComponent(token)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: clientName.trim() || "Client Reviewer",
          questionAnswers: answers,
          requirementApprovals: approvals,
          overallStatus,
          comment: comment.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json?.error ?? "Failed to submit review.");
        return;
      }
      setData(json as SharedReviewPayload);
      setComment("");
      setFeedback("Your review and answers have been saved.");
    } catch {
      setFeedback("Network error while saving review.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f9ff] p-6">
        <div className="flex items-center gap-2 text-sm text-[#434655]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2563eb]" />
          Loading client review workspace...
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#f8f9ff] p-6 text-center">
        <AlertTriangle className="h-10 w-10 text-amber-600" />
        <h1 className="mt-3 text-xl font-bold text-[#0d1c2e]">
          Review Link Unavailable
        </h1>
        <p className="mt-1 max-w-md text-sm text-[#434655]">
          {error ?? "This share link may have expired or is invalid."}
        </p>
        <Link
          href="/"
          className="mt-5 rounded-lg bg-[#2563eb] px-4 py-2 text-sm font-medium text-white hover:bg-[#1d4ed8]"
        >
          Return to BriefReady
        </Link>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0d1c2e] dark:bg-slate-950 dark:text-slate-100 transition-colors">
      <header className="border-b border-[#e2e8f0] bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563eb] to-[#4b41e1] text-white">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563eb]">
                BriefReady Client Review Mode
              </p>
              <h1 className="text-lg font-bold text-[#0d1c2e] dark:text-white">
                {data.projectName}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <ThemeSwitcher compact />
            <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              data.status === "approved"
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                : data.status === "changes_requested"
                ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                : "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Status: {data.status.replace("_", " ").toUpperCase()}
          </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-[#0d1c2e]">
            Project Overview
          </h2>
          <p className="mt-1.5 text-sm text-[#434655]">
            {data.projectDescription ||
              data.brief?.projectOverview.value ||
              "No overview provided."}
          </p>
          <div className="mt-4">
            <label className="block text-xs font-medium text-[#434655]">
              Your Name
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="mt-1 w-full max-w-xs rounded-lg border border-[#c3c6d7] px-3 py-1.5 text-sm text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none"
              />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-[#0d1c2e]">
            Requirements Review ({data.requirements.length})
          </h2>
          <p className="mt-1 text-xs text-[#434655]">
            Review each extracted requirement and mark whether it is approved or
            needs changes.
          </p>
          <div className="mt-4 space-y-3">
            {data.requirements.map((req) => (
              <div
                key={req.id}
                className="rounded-xl border border-[#e2e8f0] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono text-[#64748b]">
                      {req.id} · {req.category}
                    </span>
                    <h3 className="text-sm font-semibold text-[#0d1c2e]">
                      {req.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#434655]">
                      {req.description}
                    </p>
                    {req.evidence && (
                      <p className="mt-1.5 text-xs italic text-[#475569]">
                        Evidence: &ldquo;{req.evidence}&rdquo;
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setApprovals((prev) => ({
                          ...prev,
                          [req.id]: "approved",
                        }))
                      }
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        approvals[req.id] === "approved"
                          ? "bg-emerald-600 text-white"
                          : "border border-[#e2e8f0] text-[#434655] hover:bg-emerald-50"
                      }`}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setApprovals((prev) => ({
                          ...prev,
                          [req.id]: "changes_requested",
                        }))
                      }
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        approvals[req.id] === "changes_requested"
                          ? "bg-amber-600 text-white"
                          : "border border-[#e2e8f0] text-[#434655] hover:bg-amber-50"
                      }`}
                    >
                      Request Change
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-[#2563eb]" />
            <h2 className="text-base font-bold text-[#0d1c2e]">
              Clarification Questions ({data.clarificationQuestions.length})
            </h2>
          </div>
          <div className="mt-4 space-y-4">
            {data.clarificationQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-xl border border-[#e2e8f0] p-4"
              >
                <p className="text-sm font-semibold text-[#0d1c2e]">
                  {idx + 1}. {q.question}
                </p>
                <p className="mt-1 text-xs text-[#434655]">{q.whyItMatters}</p>
                <textarea
                  rows={2}
                  value={answers[q.id] ?? ""}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Enter your clarification answer..."
                  className="mt-2 w-full rounded-lg border border-[#c3c6d7] p-2.5 text-sm text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none"
                />
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-[#0d1c2e]">
            Overall Review &amp; Sign-off
          </h2>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Add any additional notes, scope clarifications, or change requests..."
            className="mt-3 w-full rounded-lg border border-[#c3c6d7] p-3 text-sm text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none"
          />
          {feedback && (
            <p className="mt-2 text-xs font-medium text-[#2563eb]">
              {feedback}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => submitReview("approved")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve Project Brief
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => submitReview("changes_requested")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              <AlertTriangle className="h-4 w-4" />
              Request Modifications
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => submitReview()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c3c6d7] bg-white px-4 py-2 text-sm font-medium text-[#0d1c2e] hover:bg-[#eff4ff] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Save Answers Only
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
