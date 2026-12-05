"use client";

import {
  MessageSquareWarning,
  FileWarning,
  Repeat,
  Compass,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  FileCheck2,
  ArrowRight,
  Sparkles,
  CheckSquare,
  Search,
} from "lucide-react";

const PROBLEM_CARDS = [
  {
    title: "Unclear Client Requests",
    description:
      "Clients often communicate ideas informally without defining exactly what they need.",
    icon: MessageSquareWarning,
    accent: "text-amber-600 bg-amber-50 border-amber-200/80",
    tag: "Vague phrasing",
  },
  {
    title: "Missing Requirements",
    description:
      "Important decisions remain undiscovered until development has already started.",
    icon: FileWarning,
    accent: "text-rose-600 bg-rose-50 border-rose-200/80",
    tag: "Hidden gaps",
  },
  {
    title: "Endless Clarifications",
    description:
      "Teams waste time repeatedly contacting clients to understand basic expectations.",
    icon: Repeat,
    accent: "text-[#4b41e1] bg-[#eff4ff] border-[#c3c6d7]/70",
    tag: "Back-and-forth",
  },
  {
    title: "Scope Confusion",
    description:
      "Misunderstandings lead to incorrect assumptions, unexpected changes, and rework.",
    icon: Compass,
    accent: "text-[#004ac6] bg-[#dbe1ff]/50 border-[#2563eb]/25",
    tag: "Costly rework",
  },
] as const;

export function LandingSections() {
  return (
    <>
      {/* 4. Problem Section */}
      <section className="border-t border-[#c3c6d7]/40 bg-[#f8f9ff] py-16 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className="mb-3 inline-block rounded-full border border-[#c3c6d7]/70 bg-white px-3 py-1 text-[11px] font-semibold tracking-wider text-[#434655] uppercase">
              The Root Problem
            </span>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0d1c2e] sm:text-4xl">
              Great projects shouldn&apos;t begin with guesswork.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#434655] sm:text-base">
              Most scope creep and missed deadlines start before a single line of
              code is written—hidden inside informal emails and chat threads.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PROBLEM_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="group rounded-2xl border border-[#c3c6d7]/70 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-[#2563eb]/40 hover:shadow-[0_12px_28px_-8px_rgba(13,28,46,0.1)]"
                >
                  <div className="mb-5 flex items-center justify-between">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${card.accent}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="rounded-full bg-[#f8f9ff] px-2.5 py-0.5 text-[11px] font-medium text-[#434655]">
                      {card.tag}
                    </span>
                  </div>
                  <h3 className="font-display mb-2 text-base font-semibold text-[#0d1c2e]">
                    {card.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#434655]">
                    {card.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Solution Section (Asymmetric Bento Grid) */}
      <section id="features" className="bg-white py-16 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
          <div className="mb-12 max-w-2xl">
            <span className="mb-3 inline-block rounded-full border border-[#2563eb]/20 bg-[#eff4ff] px-3 py-1 text-[11px] font-semibold tracking-wider text-[#004ac6] uppercase">
              Requirements Intelligence
            </span>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0d1c2e] sm:text-4xl">
              Meet the smarter way to understand project requirements.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#434655]">
              BriefReady turns unstructured client communication into an
              organized, evidence-linked understanding of what needs to be built.
            </p>
          </div>

          {/* Asymmetric 12-Col Bento Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Card 1: Evidence-Linked Analysis (7 cols) */}
            <div className="rounded-2xl border border-[#c3c6d7]/70 bg-[#f8f9ff]/60 p-6 transition-all duration-300 hover:border-[#2563eb]/40 hover:bg-white hover:shadow-[0_12px_32px_-8px_rgba(13,28,46,0.08)] sm:p-8 lg:col-span-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Evidence-Linked Analysis
              </div>
              <h3 className="font-display mb-2 text-xl font-semibold text-[#0d1c2e]">
                Every confirmed requirement is traced to exact client words.
              </h3>
              <p className="mb-6 max-w-xl text-sm leading-relaxed text-[#434655]">
                Identify confirmed requirements and connect them to the original
                client statements. Server-side validation verifies verbatim
                quotations so assumptions never masquerade as facts.
              </p>

              {/* Mini Evidence Trace Visual */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#c3c6d7]/60 bg-white p-4 sm:grid-cols-2">
                <div className="rounded-lg bg-[#f8f9ff] p-3">
                  <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#004ac6]">
                    <Search className="h-3 w-3" aria-hidden="true" />
                    Original Client Text
                  </p>
                  <p className="font-mono text-xs leading-relaxed text-[#434655]">
                    &ldquo;...It should have a{" "}
                    <mark className="rounded bg-[#dbe1ff] px-1 py-0.5 font-medium text-[#00174b]">
                      homepage, menu page, and contact page
                    </mark>
                    ...&rdquo;
                  </p>
                </div>
                <div className="flex flex-col justify-center rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                  <span className="mb-1 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                    Confirmed · Verified Quote
                  </span>
                  <p className="text-xs font-semibold text-[#0d1c2e]">
                    Core Pages: Homepage, Menu Page, Contact Page
                  </p>
                </div>
              </div>
            </div>

            {/* Card 2: Ambiguity Detection (5 cols) */}
            <div className="rounded-2xl border border-[#c3c6d7]/70 bg-[#f8f9ff]/60 p-6 transition-all duration-300 hover:border-[#2563eb]/40 hover:bg-white hover:shadow-[0_12px_32px_-8px_rgba(13,28,46,0.08)] sm:p-8 lg:col-span-5">
              <div className="mb-4 inline-flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                Ambiguity Detection
              </div>
              <h3 className="font-display mb-2 text-xl font-semibold text-[#0d1c2e]">
                Spot vague expectations early.
              </h3>
              <p className="mb-6 text-sm leading-relaxed text-[#434655]">
                Recognize vague descriptions, unclear expectations, and
                incomplete specifications before they derail your timeline.
              </p>

              <div className="space-y-2 rounded-xl border border-[#c3c6d7]/60 bg-white p-4">
                {[
                  { phrase: '"modern" & "attractive"', note: "Subjective visual style" },
                  { phrase: '"need it quickly"', note: "Undefined launch deadline" },
                  { phrase: '"simple" design', note: "Scope boundary unclear" },
                ].map((item) => (
                  <div
                    key={item.phrase}
                    className="flex items-center justify-between rounded-lg bg-amber-50/60 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-amber-950">
                      {item.phrase}
                    </span>
                    <span className="text-[11px] font-medium text-amber-700">
                      {item.note}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Card 3: Intelligent Clarification (5 cols) */}
            <div className="rounded-2xl border border-[#c3c6d7]/70 bg-[#f8f9ff]/60 p-6 transition-all duration-300 hover:border-[#2563eb]/40 hover:bg-white hover:shadow-[0_12px_32px_-8px_rgba(13,28,46,0.08)] sm:p-8 lg:col-span-5">
              <div className="mb-4 inline-flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800">
                <HelpCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
                Intelligent Clarification
              </div>
              <h3 className="font-display mb-2 text-xl font-semibold text-[#0d1c2e]">
                Ask the right questions first.
              </h3>
              <p className="mb-6 text-sm leading-relaxed text-[#434655]">
                Generate relevant, risk-prioritised questions to help resolve
                missing decisions before development begins.
              </p>

              <div className="space-y-2 rounded-xl border border-[#c3c6d7]/60 bg-white p-4">
                <div className="flex items-start justify-between gap-2 rounded-lg border border-rose-200/80 bg-rose-50/40 p-2.5 text-xs">
                  <span className="font-medium text-[#0d1c2e]">
                    Will customers pay online or only browse products?
                  </span>
                  <span className="shrink-0 rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                    High
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 rounded-lg border border-amber-200/80 bg-amber-50/40 p-2.5 text-xs">
                  <span className="font-medium text-[#0d1c2e]">
                    What is your target launch date?
                  </span>
                  <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                    Medium
                  </span>
                </div>
              </div>
            </div>

            {/* Card 4: Actionable Project Briefs (7 cols) */}
            <div className="rounded-2xl border border-[#c3c6d7]/70 bg-[#f8f9ff]/60 p-6 transition-all duration-300 hover:border-[#2563eb]/40 hover:bg-white hover:shadow-[0_12px_32px_-8px_rgba(13,28,46,0.08)] sm:p-8 lg:col-span-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-lg bg-[#eff4ff] px-3 py-1 text-xs font-semibold text-[#004ac6]">
                <FileCheck2 className="h-4 w-4 text-[#2563eb]" aria-hidden="true" />
                Actionable Project Briefs
              </div>
              <h3 className="font-display mb-2 text-xl font-semibold text-[#0d1c2e]">
                Structured briefs, deliverables checklists &amp; client emails.
              </h3>
              <p className="mb-6 max-w-xl text-sm leading-relaxed text-[#434655]">
                Organize findings into structured 11-section project briefs with
                provenance tracking, deliverables checklists, and ready-to-send
                clarification emails.
              </p>

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#c3c6d7]/60 bg-white p-4 sm:grid-cols-3">
                <div className="rounded-lg border border-[#c3c6d7]/50 bg-[#f8f9ff] p-3">
                  <p className="text-[11px] font-semibold text-[#004ac6]">
                    Project Brief
                  </p>
                  <p className="mt-1 text-xs text-[#434655]">
                    Unresolved fields default to &ldquo;To be confirmed&rdquo;.
                  </p>
                </div>
                <div className="rounded-lg border border-[#c3c6d7]/50 bg-[#f8f9ff] p-3">
                  <p className="flex items-center gap-1 text-[11px] font-semibold text-[#4b41e1]">
                    <CheckSquare className="h-3 w-3" aria-hidden="true" />
                    Checklist
                  </p>
                  <p className="mt-1 text-xs text-[#434655]">
                    Confirmed vs. Needs Clarification deliverables.
                  </p>
                </div>
                <div className="rounded-lg border border-[#c3c6d7]/50 bg-[#f8f9ff] p-3">
                  <p className="text-[11px] font-semibold text-[#0d1c2e]">
                    Export &amp; Email
                  </p>
                  <p className="mt-1 text-xs text-[#434655]">
                    Copy Markdown, download `.md`, or draft client emails.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. How It Works – Three-Step Experience */}
      <section
        id="how-it-works"
        className="border-t border-[#c3c6d7]/40 bg-[#f8f9ff] py-16 sm:py-24"
      >
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <span className="mb-3 inline-block rounded-full border border-[#c3c6d7]/70 bg-white px-3 py-1 text-[11px] font-semibold tracking-wider text-[#004ac6] uppercase">
              How It Works
            </span>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0d1c2e] sm:text-4xl">
              From conversation to clarity in three simple steps.
            </h2>
          </div>

          <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Step 01 */}
            <div className="relative rounded-2xl border border-[#c3c6d7]/70 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display rounded-full bg-[#eff4ff] px-3 py-1 text-xs font-bold text-[#004ac6]">
                  STEP 01 · SHARE THE REQUEST
                </span>
                <ArrowRight
                  className="hidden h-4 w-4 text-[#2563eb] lg:block"
                  aria-hidden="true"
                />
              </div>
              <h3 className="font-display mb-2 text-lg font-semibold text-[#0d1c2e]">
                Paste an email, WhatsApp message, or project note.
              </h3>
              <p className="mb-5 text-sm text-[#434655]">
                Drop in raw client text or try one of the built-in sample
                requests in seconds.
              </p>
              <div className="rounded-xl border border-[#c3c6d7]/50 bg-[#f8f9ff] p-3.5 font-mono text-xs leading-relaxed text-[#434655]">
                &ldquo;Build a modern website for our local bakery. Homepage,
                menu page, contact form...&rdquo;
              </div>
            </div>

            {/* Step 02 */}
            <div className="relative rounded-2xl border border-[#2563eb]/35 bg-white p-6 shadow-[0_8px_24px_-8px_rgba(37,99,235,0.12)]">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563eb] to-[#4b41e1] px-3 py-1 text-xs font-bold text-white">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  STEP 02 · LET AI ANALYZE
                </span>
                <ArrowRight
                  className="hidden h-4 w-4 text-[#4b41e1] lg:block"
                  aria-hidden="true"
                />
              </div>
              <h3 className="font-display mb-2 text-lg font-semibold text-[#0d1c2e]">
                Extract facts, ambiguities &amp; missing decisions.
              </h3>
              <p className="mb-5 text-sm text-[#434655]">
                BriefReady verifies every confirmed requirement against the
                original text and flags what is unclear or missing.
              </p>
              <div className="space-y-2 rounded-xl border border-[#c3c6d7]/50 bg-[#f8f9ff] p-3.5 text-xs">
                <div className="flex items-center gap-2 text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Confirmed facts verified</span>
                </div>
                <div className="flex items-center gap-2 text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  <span>Ambiguities flagged</span>
                </div>
                <div className="flex items-center gap-2 text-rose-800">
                  <HelpCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                  <span>Missing decisions surfaced</span>
                </div>
              </div>
            </div>

            {/* Step 03 */}
            <div className="relative rounded-2xl border border-[#c3c6d7]/70 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display rounded-full bg-[#eaddff]/70 px-3 py-1 text-xs font-bold text-[#5a00c6]">
                  STEP 03 · GET A STRUCTURED BRIEF
                </span>
              </div>
              <h3 className="font-display mb-2 text-lg font-semibold text-[#0d1c2e]">
                Organized requirements, questions &amp; checklists.
              </h3>
              <p className="mb-5 text-sm text-[#434655]">
                Review evidence side-by-side, refine the brief by voice or text,
                and export or email your client.
              </p>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#c3c6d7]/50 bg-[#f8f9ff] p-3.5 text-xs font-medium text-[#0d1c2e]">
                <span className="rounded-lg bg-white px-2.5 py-1.5 shadow-2xs">
                  11-Section Brief
                </span>
                <span className="rounded-lg bg-white px-2.5 py-1.5 shadow-2xs">
                  Priority Questions
                </span>
                <span className="rounded-lg bg-white px-2.5 py-1.5 shadow-2xs">
                  Deliverables List
                </span>
                <span className="rounded-lg bg-white px-2.5 py-1.5 shadow-2xs">
                  Client Email Draft
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
