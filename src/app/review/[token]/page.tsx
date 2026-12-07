"use client";

import { Suspense, useEffect, useState } from "react";
import { clientFacingText } from "@/lib/share/client-text";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Check, Loader2 } from "lucide-react";
import { ThemeSwitcher } from "@/components/theme/ThemeProvider";
import { Wordmark } from "@/components/landing/Wordmark";
import { Button, ButtonLink } from "@/components/ui/Button";
import { inputClasses } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import type { SharedReviewPayload } from "@/lib/share/store";

export default function ClientReviewPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-paper p-6">
          <div role="status" className="flex items-center gap-2 text-[15px] text-graphite">
            <Loader2 className="h-4 w-4 animate-spin text-action" aria-hidden="true" />
            Loading the brief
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

  const [clientName, setClientName] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [approvals, setApprovals] = useState<
    Record<string, "approved" | "changes_requested">
  >({});
  const [notes, setNotes] = useState<Record<string, string>>({});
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
          setNotes((json as SharedReviewPayload).clientRequirementNotes ?? {});
          if ((json as SharedReviewPayload).reviewerName) setClientName((json as SharedReviewPayload).reviewerName!);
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
    if (!clientName.trim()) {
      setFeedback("Please add your name before sending, so the team knows who responded.");
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/share/${encodeURIComponent(token)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: clientName.trim(),
          questionAnswers: answers,
          requirementApprovals: approvals,
          requirementNotes: Object.fromEntries(
            Object.entries(notes).map(([id, note]) => [id, approvals[id] === "changes_requested" ? note : ""])
          ),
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
      setFeedback("Saved. Your answers and requests have been sent.");
    } catch {
      setFeedback("Network error while saving review.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper p-6">
        <div role="status" className="flex items-center gap-2 text-[15px] text-graphite">
          <Loader2 className="h-4 w-4 animate-spin text-action" aria-hidden="true" />
          Loading the brief
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-paper p-6 text-center">
        <Wordmark />
        <h1 className="mt-8 text-[26px] font-semibold tracking-[-0.015em] text-ink">
          This review link isn&apos;t available
        </h1>
        <p className="mt-2 max-w-md text-[15px] text-graphite">
          {error ?? "The link may have expired, been revoked, or been mistyped."} Ask the person who
          sent it for a new one.
        </p>
        <ButtonLink href="/" variant="secondary" className="mt-6">
          Go to BriefReady
        </ButtonLink>
      </main>
    );
  }

  const statusLabel =
    data.status === "approved"
      ? "Approved"
      : data.status === "changes_requested"
        ? "Changes requested"
        : "Waiting for your review";
  const statusTone =
    data.status === "approved"
      ? "bg-confirmed-wash text-confirmed"
      : data.status === "changes_requested"
        ? "bg-unclear-wash text-unclear"
        : "bg-sunk text-graphite";
  const reviewedCount = data.requirements.filter((r) => approvals[r.id]).length;
  const sectionClass = "rounded-xl border border-rule bg-surface p-5 sm:p-7";

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-5 sm:px-8">
          <Link href="/" aria-label="BriefReady home" className="rounded-md">
            <Wordmark className="text-[20px]" />
          </Link>
          <ThemeSwitcher compact />
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-5 py-10 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[14px] font-medium text-graphite">Client review</p>
            <h1 className="mt-1 text-[33px] leading-tight font-semibold tracking-[-0.02em] text-ink">
              {data.projectName}
            </h1>
          </div>
          <span
            className={cn(
              "inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold",
              statusTone,
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            {statusLabel}
          </span>
        </div>

        <section aria-labelledby="overview-heading" className={sectionClass}>
          <h2 id="overview-heading" className="text-[19px] font-semibold text-ink">
            Project overview
          </h2>
          <p className="mt-2 max-w-[65ch] text-[16px] leading-relaxed text-graphite">
            {data.projectDescription ||
              data.brief?.projectOverview.value ||
              "No overview provided."}
          </p>
          <label htmlFor="client-name" className="mt-6 block text-[14px] font-medium text-ink">
            Your name
          </label>
          <input
            id="client-name"
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            autoComplete="name"
            required
            maxLength={120}
            className={cn(inputClasses, "mt-1.5 max-w-xs")}
          />
        </section>

        <section aria-labelledby="requirements-heading" className={sectionClass}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="requirements-heading" className="text-[19px] font-semibold text-ink">
              Requirements
            </h2>
            <p className="text-[14px] text-graphite tabular-nums">
              {reviewedCount} of {data.requirements.length} reviewed
            </p>
          </div>
          <p className="mt-1 text-[15px] text-graphite">
            Approve each requirement, or ask for a change if it doesn&apos;t match what you meant.
          </p>
          <ul className="mt-5 divide-y divide-rule border-t border-rule">
            {data.requirements.map((req) => {
              const decision = approvals[req.id];
              return (
                <li key={req.id} className="grid gap-4 py-5 sm:grid-cols-[1fr_auto]">
                  <div className="min-w-0">
                    <p className="text-[13px] text-graphite">
                      {req.category}
                    </p>
                    <h3 className="mt-0.5 text-[16px] font-semibold text-ink">{clientFacingText(req.title)}</h3>
                    <p className="mt-1 text-[15px] text-graphite">{clientFacingText(req.description)}</p>
                    {req.evidence && (
                      <blockquote className="mt-3 border-l-2 border-rule-strong pl-3">
                        <p className="font-serif-display text-[16px] leading-relaxed text-ink">
                          <mark className={`mark mark-${req.status}`}>{req.evidence}</mark>
                        </p>
                        <footer className="mt-1 text-[13px] text-graphite">From your original message</footer>
                      </blockquote>
                    )}
                  </div>
                  <div role="group" aria-label={`Decision for ${req.title}`} className="flex items-start gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-pressed={decision === "approved"}
                      onClick={() => setApprovals((prev) => ({ ...prev, [req.id]: "approved" }))}
                      className={cn(
                        decision === "approved" &&
                          "border-confirmed/50 bg-confirmed-wash text-confirmed hover:bg-confirmed-wash",
                      )}
                    >
                      {decision === "approved" && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-pressed={decision === "changes_requested"}
                      onClick={() => setApprovals((prev) => ({ ...prev, [req.id]: "changes_requested" }))}
                      className={cn(
                        decision === "changes_requested" &&
                          "border-unclear/50 bg-unclear-wash text-unclear hover:bg-unclear-wash",
                      )}
                    >
                      Request a change
                    </Button>
                  </div>
                  {decision === "changes_requested" && (
                    <div className="fade-in sm:col-span-2">
                      <label htmlFor={`note-${req.id}`} className="block text-[14px] font-medium text-ink">
                        What should change?
                      </label>
                      <textarea
                        id={`note-${req.id}`}
                        rows={2}
                        value={notes[req.id] ?? ""}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                        placeholder="For example: we need four pages, not three"
                        className={cn(inputClasses, "mt-1.5 min-h-[64px] resize-y py-2.5")}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="questions-heading" className={sectionClass}>
          <h2 id="questions-heading" className="text-[19px] font-semibold text-ink">
            Questions for you
          </h2>
          <p className="mt-1 text-[15px] text-graphite">
            A few things weren&apos;t clear from your message. Short answers are fine.
          </p>
          <ol className="mt-5 space-y-6">
            {data.clarificationQuestions.map((q, idx) => (
              <li key={q.id}>
                <label htmlFor={`answer-${q.id}`} className="flex gap-3 text-[16px] font-semibold text-ink">
                  <span className="text-graphite tabular-nums">{idx + 1}.</span>
                  <span>{clientFacingText(q.question)}</span>
                </label>
                <p className="mt-1 pl-7 text-[14px] text-graphite">{clientFacingText(q.whyItMatters)}</p>
                <div className="mt-2 pl-7">
                  <textarea
                    id={`answer-${q.id}`}
                    rows={2}
                    value={answers[q.id] ?? ""}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Your answer"
                    className={cn(inputClasses, "min-h-[72px] resize-y py-2.5")}
                  />
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="signoff-heading" className={sectionClass}>
          <h2 id="signoff-heading" className="text-[19px] font-semibold text-ink">
            Overall review and sign-off
          </h2>
          <label htmlFor="review-comment" className="mt-1 block text-[15px] text-graphite">
            Anything else to add? Scope notes or changes go here.
          </label>
          <textarea
            id="review-comment"
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className={cn(inputClasses, "mt-3 min-h-[96px] resize-y py-2.5")}
          />
          {feedback && (
            <p role="status" className="mt-3 text-[14px] font-medium text-ink">
              {feedback}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button disabled={submitting} loading={submitting} onClick={() => submitReview("approved")}>
              Approve the brief
            </Button>
            <Button variant="secondary" disabled={submitting} onClick={() => submitReview("changes_requested")}>
              Request changes
            </Button>
            <Button variant="quiet" disabled={submitting} onClick={() => submitReview()}>
              Save answers only
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
