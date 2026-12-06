"use client";

import { useRef, useState } from "react";
import { Check, Copy, Mic } from "lucide-react";
import { SectionIntro } from "@/components/landing/SectionIntro";
import { PriorityBadge, StatusBadge } from "@/components/ui/StatusBadge";

type Output = { id: string; title: string; summary: string; preview: React.ReactNode };

function QuestionsPreview() {
  const items = [
    { q: "What date does the site need to be live?", why: "“We need it quickly” gives no deadline.", p: "high" as const },
    { q: "What budget range are you working with?", why: "Budget isn't mentioned anywhere.", p: "high" as const },
    { q: "Can you share two sites whose style you like?", why: "“Simple and attractive” is a matter of taste.", p: "medium" as const },
  ];
  return (
    <ol className="divide-y divide-rule">
      {items.map((it, i) => (
        <li key={it.q} className="flex gap-4 py-4 first:pt-0">
          <span className="pt-0.5 text-[14px] font-semibold text-graphite tabular-nums">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="text-[16px] font-medium text-ink">{it.q}</p>
              <PriorityBadge priority={it.p} />
            </div>
            <p className="mt-1 text-[14px] text-graphite">{it.why}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function BriefPreview() {
  const sections = [
    ["Project title", "Bakery website"],
    ["Confirmed deliverables", "Homepage, menu page, contact page"],
    ["Confirmed features", "Product listing, contact form"],
    ["Confirmed timeline", "To be confirmed"],
    ["Open decisions", "Visual style, launch date, budget"],
  ];
  return (
    <div>
      <dl className="divide-y divide-rule">
        {sections.map(([k, v]) => (
          <div key={k} className="grid gap-1 py-3 first:pt-0 sm:grid-cols-[13rem_1fr] sm:gap-4">
            <dt className="text-[14px] text-graphite">{k}</dt>
            <dd className={`text-[15px] ${v === "To be confirmed" ? "text-unclear" : "text-ink"}`}>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[13px] text-graphite">5 of 11 sections shown. Export as Markdown, Word or PDF.</p>
    </div>
  );
}

function ChecklistPreview() {
  const items = [
    { t: "Collect product photographs from client", done: true },
    { t: "Build menu page with product list", done: true },
    { t: "Agree on launch date", done: false },
    { t: "Confirm contact form recipient", done: false },
  ];
  return (
    <ul className="space-y-3">
      {items.map((it) => (
        <li key={it.t} className="flex items-center gap-3 text-[15px]">
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border ${
              it.done ? "border-action bg-action text-action-ink" : "border-rule-strong bg-surface"
            }`}
            aria-hidden="true"
          >
            {it.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
          </span>
          <span className={it.done ? "text-graphite line-through" : "text-ink"}>{it.t}</span>
          <span className="sr-only">{it.done ? "(done)" : "(to do)"}</span>
        </li>
      ))}
    </ul>
  );
}

function StoriesPreview() {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[14px] text-graphite">User story</p>
        <p className="mt-1 text-[16px] text-ink">
          As a customer, I want to send the bakery a message from the contact page, so that I can ask about custom orders.
        </p>
      </div>
      <div>
        <p className="text-[14px] text-graphite">Test case</p>
        <ol className="mt-1 list-decimal space-y-1 pl-5 text-[15px] text-ink">
          <li>Open the contact page and submit the form with all fields filled.</li>
          <li>Expect a confirmation message and the message delivered to the bakery inbox.</li>
          <li>Submit with an empty email field and expect a clear error.</li>
        </ol>
      </div>
    </div>
  );
}

function ReviewPreview() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-rule bg-sunk px-3 py-2 text-[14px] text-graphite">
        <span className="min-w-0 flex-1 truncate">briefready.app/review/7f3k…</span>
        <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
      </div>
      <ul className="divide-y divide-rule">
        {[
          { t: "Homepage, menu page and contact page", s: "confirmed" as const, r: "Approved by client" },
          { t: "Launch before the summer season", s: "unclear" as const, r: "Client asked for a change" },
        ].map((it) => (
          <li key={it.t} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span className="text-[15px] text-ink">{it.t}</span>
            <span className="flex items-center gap-2">
              <StatusBadge status={it.s} />
              <span className="text-[13px] text-graphite">{it.r}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-graphite">Links expire after 14 days.</p>
    </div>
  );
}

function AssistantPreview() {
  return (
    <div className="space-y-3">
      <p className="ml-auto w-fit max-w-[85%] rounded-[var(--radius-panel)] bg-action-soft px-4 py-2.5 text-[15px] text-ink">
        The client just called. Launch is 14 June and they want card payments.
      </p>
      <div className="max-w-[90%] rounded-[var(--radius-panel)] border border-rule px-4 py-3 text-[15px] text-ink">
        Got it. I&apos;ll propose two updates for you to approve:
        <ul className="mt-2 space-y-1.5 text-[14px]">
          <li className="flex items-center gap-2"><StatusBadge status="confirmed" /> Launch date: 14 June</li>
          <li className="flex items-center gap-2"><StatusBadge status="confirmed" /> Online card payments</li>
        </ul>
      </div>
      <p className="flex items-center gap-2 text-[13px] text-graphite">
        <Mic className="h-4 w-4" aria-hidden="true" /> Type or talk. Nothing changes until you approve it.
      </p>
    </div>
  );
}

const OUTPUTS: Output[] = [
  { id: "questions", title: "Clarification questions", summary: "Ranked by how much they block the work, with the reason for each.", preview: <QuestionsPreview /> },
  { id: "brief", title: "Project brief", summary: "Eleven sections, each showing whether it came from the client or still needs confirming.", preview: <BriefPreview /> },
  { id: "checklist", title: "Deliverables checklist", summary: "What you need to build and what you still need from the client.", preview: <ChecklistPreview /> },
  { id: "stories", title: "User stories and test cases", summary: "A head start for the build, written from the confirmed requirements.", preview: <StoriesPreview /> },
  { id: "review", title: "Client review link", summary: "Your client approves or questions each requirement, without an account.", preview: <ReviewPreview /> },
  { id: "assistant", title: "Project assistant", summary: "Tell it what changed on a call; it proposes edits for you to approve.", preview: <AssistantPreview /> },
];

export function WhatYouGet() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const focusTab = (i: number) => {
    const next = (i + OUTPUTS.length) % OUTPUTS.length;
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      focusTab(active + 1);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      focusTab(active - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusTab(0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusTab(OUTPUTS.length - 1);
    }
  };

  const current = OUTPUTS[active];

  return (
    <section id="what-you-get" aria-labelledby="get-heading" className="scroll-mt-16 border-b border-rule">
      <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <SectionIntro id="get-heading" title="One request in, everything you need to start out">
          Each output is built from the same marked-up requirements, so when an answer comes back, the brief,
          checklist and questions all update together.
        </SectionIntro>

        <div className="mt-12 grid gap-8 lg:grid-cols-12 lg:gap-10">
          <div
            role="tablist"
            aria-label="Outputs"
            aria-orientation="vertical"
            onKeyDown={onKeyDown}
            className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1 lg:col-span-5 lg:mx-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:px-0"
          >
            {OUTPUTS.map((o, i) => {
              const selected = i === active;
              return (
                <button
                  key={o.id}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  role="tab"
                  id={`tab-${o.id}`}
                  aria-selected={selected}
                  aria-controls={`panel-${o.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(i)}
                  className={`shrink-0 snap-start rounded-[var(--radius-control)] border text-left transition-colors lg:rounded-none lg:border-0 lg:border-l-2 lg:py-4 lg:pr-4 lg:pl-5 ${
                    selected
                      ? "border-ink bg-surface lg:bg-transparent"
                      : "border-rule hover:border-rule-strong lg:border-l-rule"
                  } px-3 py-2`}
                >
                  <span className={`block text-[16px] font-semibold ${selected ? "text-ink" : "text-graphite"}`}>
                    {o.title}
                  </span>
                  <span className={`mt-1 hidden text-[15px] leading-snug text-graphite ${selected ? "lg:block" : ""}`}>
                    {o.summary}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id={`panel-${current.id}`}
            aria-labelledby={`tab-${current.id}`}
            tabIndex={0}
            className="rounded-[var(--radius-panel)] border border-rule bg-surface p-5 sm:p-7 lg:col-span-7"
          >
            <p className="mb-5 text-[15px] text-graphite lg:hidden">{current.summary}</p>
            {current.preview}
          </div>
        </div>
      </div>
    </section>
  );
}
