"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  HelpCircle,
  Layers,
  Sparkles,
} from "lucide-react";

const QUICK_PRESETS: Record<string, string> = {
  "Mobile App":
    "Looking to build an iOS and Android fitness coaching app with workout logging, form-check videos, coach messaging, and push notifications.",
  "Web Platform":
    "We need a modern B2B client portal with role-based access, analytics dashboard, Stripe billing, and automated PDF reporting.",
  "E-Commerce":
    "Build an online specialty store with product variants, subscription checkout via Stripe, inventory alerts, and order tracking.",
};

const SHOWCASE_SLIDES = [
  [
    {
      title: "Evidence-Linked Specs",
      subtitle: "100% Quote Verified",
      badge: "Traceability",
      gradient:
        "from-sky-500 via-blue-600 to-indigo-900",
      detail:
        "Every extracted requirement links directly to exact client statements with zero fabricated claims.",
    },
    {
      title: "Ambiguity & Conflict Radar",
      subtitle: "Zero Hidden Gaps",
      badge: "Intelligence",
      gradient:
        "from-emerald-500 via-teal-600 to-cyan-900",
      detail:
        "Automatically flags vague wording, missing decisions, and contradicting client requirements.",
    },
    {
      title: "SRS, Stories & QA Export",
      subtitle: "PDF · DOCX · Markdown",
      badge: "Dev Ready",
      gradient:
        "from-amber-500 via-orange-600 to-rose-900",
      detail:
        "Generate 15-section SRS documents, user stories, test cases, and shareable client approval links.",
    },
  ],
  [
    {
      title: "Interactive Clarifications",
      subtitle: "Auto-Sync to Brief",
      badge: "Workflow",
      gradient:
        "from-violet-500 via-purple-600 to-indigo-950",
      detail:
        "Answer client questions once and review proposed requirement updates before approving.",
    },
    {
      title: "Context-Aware AI Copilot",
      subtitle: "Voice & Text Assistant",
      badge: "Gemini AI",
      gradient:
        "from-blue-500 via-indigo-600 to-slate-900",
      detail:
        "Extract confirmed decisions from conversations and generate actionable checklist tasks.",
    },
    {
      title: "Version History & Sign-Off",
      subtitle: "Full Audit Trail",
      badge: "Governance",
      gradient:
        "from-teal-500 via-emerald-600 to-slate-900",
      detail:
        "Compare snapshots, analyze change impact, and collect client approval via secure links.",
    },
  ],
] as const;

export function HeroSection() {
  const router = useRouter();
  const [preset, setPreset] = useState<string>("Mobile App");
  const [quickIdea, setQuickIdea] = useState<string>("");
  const [slideIdx, setSlideIdx] = useState<number>(0);

  const handleQuickAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickIdea.trim() || QUICK_PRESETS[preset];
    try {
      window.sessionStorage.setItem("briefready_prefill_request", text);
    } catch {
      // Ignore storage errors
    }
    router.push("/workspace");
  };

  const activeCards = SHOWCASE_SLIDES[slideIdx];

  return (
    <>
      {/* TOP ATMOSPHERIC HERO (Triplio-inspired layout adapted for BriefReady) */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#0b4ea2] via-[#133b7a] to-[#081c3f] pt-24 pb-12 text-white sm:pt-28 sm:pb-16">
        {/* Atmospheric radial glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-10 mx-auto h-80 max-w-4xl rounded-full bg-sky-300/20 blur-3xl"
        />

        {/* Massive Display Wordmark behind geometric horizon */}
        <div className="relative mx-auto max-w-7xl px-4 sm:px-8">
          <div className="relative flex min-h-[210px] items-center justify-center overflow-hidden sm:min-h-[290px] lg:min-h-[340px]">
            <h1
              aria-label="BriefReady"
              className="select-none text-center font-display text-[15vw] font-extrabold uppercase leading-none tracking-[-0.04em] text-white/95 sm:text-[13vw] lg:text-[156px]"
            >
              BRIEFREADY
            </h1>

            {/* Layered Mountain/Prism Horizon SVG Silhouette for depth */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1440 260"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full sm:h-48 lg:h-56"
            >
              <defs>
                <linearGradient id="ridgeBack" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1e56a0" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#0a2351" stopOpacity="0.98" />
                </linearGradient>
                <linearGradient id="ridgeFront" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#143a73" stopOpacity="0.92" />
                  <stop offset="100%" stopColor="#081c3f" stopOpacity="1" />
                </linearGradient>
              </defs>
              <path
                d="M0,180 L180,95 L340,145 L520,55 L700,140 L920,65 L1120,130 L1300,75 L1440,135 L1440,260 L0,260 Z"
                fill="url(#ridgeBack)"
              />
              <path
                d="M0,210 L220,130 L420,185 L640,105 L860,175 L1080,115 L1260,170 L1440,120 L1440,260 L0,260 Z"
                fill="url(#ridgeFront)"
              />
            </svg>
          </div>

          {/* Lower Hero Row: Subheadline Left + Floating White Pill Launcher Right */}
          <div className="relative z-10 mt-4 grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="font-display text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl lg:text-[34px]">
                Turn Vague Requests Into Build-Ready Specs.
              </h2>
            </div>

            <form
              onSubmit={handleQuickAnalyze}
              className="lg:col-span-7 flex flex-col gap-2 rounded-2xl bg-white p-2 text-[#0d1c2e] shadow-2xl sm:flex-row sm:items-center sm:rounded-full sm:p-2 sm:pl-5 dark:bg-slate-900 dark:text-white"
            >
              <div className="flex flex-1 flex-col gap-0.5 border-b border-slate-200 pb-2 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                  Project Type
                </span>
                <select
                  aria-label="Project type preset"
                  value={preset}
                  onChange={(e) => setPreset(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#0d1c2e] focus:outline-none dark:text-white"
                >
                  {Object.keys(QUICK_PRESETS).map((key) => (
                    <option key={key} value={key} className="text-[#0d1c2e]">
                      {key}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex-[1.6] px-1 sm:px-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                  Client Brief / Idea
                </span>
                <input
                  type="text"
                  value={quickIdea}
                  onChange={(e) => setQuickIdea(e.target.value)}
                  placeholder="Paste a rough idea or leave blank for sample..."
                  aria-label="Client brief or idea"
                  className="w-full bg-transparent text-xs font-medium text-[#0d1c2e] placeholder:text-[#94a3b8] focus:outline-none dark:text-white"
                />
              </div>

              <button
                type="submit"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0d1c2e] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#1e293b] sm:rounded-full dark:bg-[#2563eb] dark:hover:bg-[#1d4ed8]"
              >
                <span>Analyze Now</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>
          </div>

          {/* Bottom Hero Meta Strip */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6 text-xs text-white/80">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-semibold text-white">
                15+ SRS Sections Included
              </span>
              <div className="flex items-center gap-2">
                {[Sparkles, CheckCircle2, HelpCircle, FileText].map(
                  (Icon, i) => (
                    <span
                      key={i}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-white/10"
                    >
                      <Icon className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                    </span>
                  )
                )}
              </div>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-white/75">
              Transform scattered client messages, emails, and voice notes into
              evidence-linked requirements, clarification questions, and
              development-ready specs.
            </p>
          </div>
        </div>
      </section>

      {/* SECOND SECTION: 3-CARD CAPABILITY SHOWCASE (Triplio Destination Grid style) */}
      <section className="bg-white py-14 sm:py-20 dark:bg-slate-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-[#f8f9ff] px-3 py-1 text-[11px] font-semibold text-[#2563eb] dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400">
                <Layers className="h-3 w-3" />
                Our Capabilities
              </span>
              <h2 className="mt-3 max-w-xl font-display text-3xl font-bold tracking-tight text-[#0d1c2e] sm:text-4xl dark:text-white">
                Your Journey to Clear Requirements Begins Here
              </h2>
            </div>

            <Link
              href="/workspace"
              className="inline-flex items-center gap-2 rounded-full border border-[#c3c6d7] bg-white px-4 py-2 text-xs font-semibold text-[#0d1c2e] transition hover:bg-[#f8f9ff] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <span>Explore Workspace</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0d1c2e] text-white dark:bg-[#2563eb]">
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          </div>

          {/* 3 Tall Rounded Visual Cards */}
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {activeCards.map((card) => (
              <Link
                key={card.title}
                href="/workspace"
                className={`group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br ${card.gradient} p-6 text-white shadow-lg transition-transform duration-300 hover:-translate-y-1`}
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold backdrop-blur-sm">
                    {card.badge}
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#0d1c2e] shadow-sm transition-transform group-hover:scale-110">
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>

                <div className="mt-12 space-y-2">
                  <p className="text-xs leading-relaxed text-white/85">
                    {card.detail}
                  </p>
                  <div className="pt-2 border-t border-white/20">
                    <h3 className="text-lg font-bold tracking-tight">
                      {card.title}
                    </h3>
                    <p className="text-xs font-medium text-white/80">
                      {card.subtitle}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Carousel Controls */}
          <div className="mt-8 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                setSlideIdx((i) =>
                  (i - 1 + SHOWCASE_SLIDES.length) % SHOWCASE_SLIDES.length
                )
              }
              aria-label="Previous capabilities"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e2e8f0] bg-white text-[#0d1c2e] transition hover:bg-[#eff4ff] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium text-[#64748b] dark:text-slate-400">
              {slideIdx + 1} / {SHOWCASE_SLIDES.length}
            </span>
            <button
              type="button"
              onClick={() =>
                setSlideIdx((i) => (i + 1) % SHOWCASE_SLIDES.length)
              }
              aria-label="Next capabilities"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e2e8f0] bg-white text-[#0d1c2e] transition hover:bg-[#eff4ff] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
