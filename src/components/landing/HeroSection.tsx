"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Sparkles,
  MessageSquare,
  FileCheck2,
  CheckSquare,
  Loader2,
} from "lucide-react";

type HeroStage = 0 | 1 | 2;

const HERO_STAGES = [
  { id: 0 as HeroStage, label: "1. Client Message", short: "Client Message" },
  { id: 1 as HeroStage, label: "2. AI Analysis", short: "AI Analysis" },
  { id: 2 as HeroStage, label: "3. Structured Brief", short: "Structured Brief" },
] as const;

export function HeroSection() {
  const [activeStage, setActiveStage] = useState<HeroStage>(0);
  const [autoPlay, setAutoPlay] = useState(true);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setActiveStage((prev) => ((prev + 1) % 3) as HeroStage);
    }, 3400);
    return () => clearInterval(timer);
  }, [autoPlay]);

  return (
    <section className="relative overflow-hidden bg-white pt-10 pb-16 sm:pt-16 sm:pb-24">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-8 lg:grid-cols-12 lg:gap-10">
        {/* Left Column: Editorial Headline & CTAs (Reference-inspired asymmetric layout) */}
        <div className="lg:col-span-6 animate-fade-up">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#c3c6d7]/80 bg-[#f8f9ff] px-3.5 py-1.5 shadow-2xs">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#4b41e1] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#4b41e1]" />
            </span>
            <span className="text-[11px] font-semibold tracking-wider text-[#004ac6] uppercase">
              AI-Powered Requirements Intelligence
            </span>
          </div>

          <h1 className="font-display mb-5 text-4xl leading-[1.08] font-semibold tracking-[-0.03em] text-[#0d1c2e] sm:text-5xl lg:text-[54px]">
            From vague client requests to{" "}
            <span className="bg-gradient-to-r from-[#2563eb] via-[#4b41e1] to-[#6a1edb] bg-clip-text text-transparent">
              crystal-clear project briefs.
            </span>
          </h1>

          <p className="mb-8 max-w-xl text-base leading-relaxed text-[#434655] sm:text-lg">
            Stop guessing what your clients actually want. BriefReady transforms
            emails, WhatsApp messages, and scattered project notes into
            structured requirements, meaningful clarification questions, and
            actionable checklists.
          </p>

          {/* Dual CTA Pairing inspired by reference */}
          <div className="mb-6 flex flex-wrap items-center gap-3.5">
            <Link
              href="/workspace"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#4b41e1] via-[#2563eb] to-[#4b41e1] bg-[length:200%_auto] px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgba(75,65,225,0.5)] transition-all duration-300 hover:bg-right hover:shadow-[0_10px_28px_-6px_rgba(37,99,235,0.55)] active:scale-95"
            >
              <span>Analyze Your First Request</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0d1c2e] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#1e293b] active:scale-95"
            >
              <span>Explore How It Works</span>
            </a>
          </div>

          <p className="text-xs font-medium text-[#434655]">
            No account required · No unnecessary complexity · Built for clarity
          </p>
        </div>

        {/* Right Column: Sculptural Light Prism Backdrop + Interactive 3-Stage Product Card */}
        <div className="relative lg:col-span-6 animate-fade-up-delay-1">
          {/* Luminous Orb + Ribbed Frosted Glass Backdrop (Reference signature visual) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -right-8 -bottom-10 left-4 overflow-hidden rounded-3xl sm:left-8"
          >
            {/* Glowing Radial Orb */}
            <div className="orb-pulse absolute top-1/2 left-1/3 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-[#2563eb]/45 via-[#4b41e1]/45 to-[#6a1edb]/40 blur-3xl sm:h-96 sm:w-96" />
            <div className="orb-float absolute top-1/3 right-6 h-56 w-56 rounded-full bg-gradient-to-bl from-[#6a1edb]/30 via-[#2563eb]/25 to-transparent blur-2xl" />

            {/* Vertical Ribbed Frosted Glass Flutes */}
            <div className="absolute inset-y-0 right-0 flex w-2/3 opacity-80">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-full flex-1 border-l border-white/60 bg-gradient-to-b from-white/35 via-white/10 to-white/40 backdrop-blur-[10px]"
                />
              ))}
            </div>
          </div>

          {/* Foreground Floating Interactive Workflow Card */}
          <div className="relative z-10 rounded-2xl border border-[#c3c6d7]/70 bg-white/90 p-5 shadow-[0_20px_50px_-12px_rgba(13,28,46,0.14)] backdrop-blur-xl sm:p-6">
            {/* Interconnected Stage Selector with Animated Flow */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#c3c6d7]/50 pb-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {HERO_STAGES.map((stage, idx) => {
                  const isActive = activeStage === stage.id;
                  return (
                    <div key={stage.id} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setAutoPlay(false);
                          setActiveStage(stage.id);
                        }}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all duration-200 ${
                          isActive
                            ? "bg-gradient-to-r from-[#2563eb] to-[#4b41e1] text-white shadow-xs"
                            : "bg-[#eff4ff] text-[#434655] hover:bg-[#dbe1ff]/70 hover:text-[#0d1c2e]"
                        }`}
                      >
                        {stage.short}
                      </button>
                      {idx < HERO_STAGES.length - 1 && (
                        <ArrowRight
                          className={`h-3 w-3 transition-colors ${
                            activeStage > idx
                              ? "text-[#2563eb]"
                              : "text-[#c3c6d7]"
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#434655]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live Preview
              </span>
            </div>

            {/* Stage 1: CLIENT MESSAGE */}
            {activeStage === 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#004ac6] uppercase">
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    Stage 01 · Client Message
                  </span>
                  <span className="rounded-full bg-[#eff4ff] px-2.5 py-0.5 text-[11px] font-medium text-[#434655]">
                    Unstructured Input
                  </span>
                </div>

                <div className="rounded-xl border border-[#c3c6d7]/60 bg-[#f8f9ff] p-4">
                  <p className="text-sm leading-relaxed text-[#0d1c2e]">
                    &ldquo;We need a{" "}
                    <span className="rounded bg-amber-100/90 px-1 font-medium text-amber-900">
                      modern
                    </span>{" "}
                    website for our bakery. Customers should be able to{" "}
                    <span className="rounded bg-emerald-100/90 px-1 font-medium text-emerald-900">
                      see products and place orders
                    </span>
                    . Make it{" "}
                    <span className="rounded bg-amber-100/90 px-1 font-medium text-amber-900">
                      simple and attractive
                    </span>
                    .&rdquo;
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#434655]">
                  <span>Detected: 2 vague adjectives, missing payment &amp; delivery scope</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoPlay(false);
                      setActiveStage(1);
                    }}
                    className="font-semibold text-[#2563eb] hover:underline"
                  >
                    Next: AI Analysis →
                  </button>
                </div>
              </div>
            )}

            {/* Stage 2: AI ANALYSIS */}
            {activeStage === 1 && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#4b41e1] uppercase">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Stage 02 · AI Analysis
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#dbe1ff]/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#004ac6]">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    Verifying Evidence
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2 font-medium text-emerald-950">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      <span>Extracting requirements</span>
                    </div>
                    <span className="font-semibold text-emerald-700">
                      Verbatim quote linked
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2 font-medium text-amber-950">
                      <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                      <span>Detecting ambiguity</span>
                    </div>
                    <span className="font-semibold text-amber-700">
                      &ldquo;modern&rdquo;, &ldquo;simple&rdquo;
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/60 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2 font-medium text-rose-950">
                      <HelpCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
                      <span>Identifying missing decisions</span>
                    </div>
                    <span className="font-semibold text-rose-700">
                      Payment, Delivery, Timeline
                    </span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setAutoPlay(false);
                      setActiveStage(2);
                    }}
                    className="text-xs font-semibold text-[#2563eb] hover:underline"
                  >
                    Next: Structured Brief →
                  </button>
                </div>
              </div>
            )}

            {/* Stage 3: STRUCTURED BRIEF */}
            {activeStage === 2 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#004ac6] uppercase">
                    <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Stage 03 · Structured Brief
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    Brief Ready
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#c3c6d7]/60 bg-[#f8f9ff] p-3">
                    <p className="mb-1 text-[10px] font-semibold tracking-wider text-emerald-700 uppercase">
                      Confirmed Requirement
                    </p>
                    <p className="text-xs font-medium text-[#0d1c2e]">
                      Product catalog &amp; online ordering flow
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#c3c6d7]/60 bg-[#f8f9ff] p-3">
                    <p className="mb-1 text-[10px] font-semibold tracking-wider text-amber-700 uppercase">
                      Unclear Decision
                    </p>
                    <p className="text-xs font-medium text-[#0d1c2e]">
                      Visual style (&ldquo;modern, simple, attractive&rdquo;)
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#c3c6d7]/60 bg-[#f8f9ff] p-3">
                    <p className="mb-1 text-[10px] font-semibold tracking-wider text-rose-700 uppercase">
                      Clarification Question
                    </p>
                    <p className="text-xs font-medium text-[#0d1c2e]">
                      Will customers pay online or pay on pickup?
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#c3c6d7]/60 bg-[#f8f9ff] p-3">
                    <p className="mb-1 flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[#2563eb] uppercase">
                      <CheckSquare className="h-3 w-3" aria-hidden="true" />
                      Actionable Checklist
                    </p>
                    <p className="text-xs font-medium text-[#0d1c2e]">
                      [ ] Confirm bakery product catalog &amp; order flow
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Card Footer */}
            <div className="mt-5 flex items-center justify-between border-t border-[#c3c6d7]/50 pt-3.5">
              <span className="text-[11px] font-medium text-[#434655]">
                Zero-hallucination evidence verification
              </span>
              <Link
                href="/workspace"
                className="inline-flex items-center gap-1 rounded-lg bg-[#eff4ff] px-3 py-1.5 text-xs font-semibold text-[#004ac6] transition hover:bg-[#dbe1ff]"
              >
                <span>Try in Workspace</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
