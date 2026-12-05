"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cpu,
  FileText,
  HelpCircle,
  Mic,
  ShieldCheck,
  Sparkles,
  CheckSquare,
  ListTree,
  AlertTriangle,
  Globe,
  Clock,
  Users,
  Layers,
  Target,
  Shield,
} from "lucide-react";

type ShowcaseTab =
  | "analyzer"
  | "requirements"
  | "questions"
  | "brief"
  | "checklist"
  | "voice";

const SHOWCASE_TABS: Array<{
  id: ShowcaseTab;
  label: string;
  title: string;
  summary: string;
}> = [
  {
    id: "analyzer",
    label: "Client Request Analyzer",
    title: "Paste any unstructured message and analyse in seconds",
    summary:
      "Supports up to 15,000 characters with built-in example presets and a live 5-stage analysis pipeline.",
  },
  {
    id: "requirements",
    label: "Evidence-Linked Requirements",
    title: "Every confirmed item links back to exact source wording",
    summary:
      "Click any requirement to scroll and highlight the verbatim quotation in the Original Client Request panel.",
  },
  {
    id: "questions",
    label: "Clarification Questions",
    title: "Risk-prioritised questions with clear scope rationale",
    summary:
      "Questions are ranked High, Medium, or Low so you resolve critical decisions before writing code.",
  },
  {
    id: "brief",
    label: "Shared Project Brief",
    title: "11-section editable brief with provenance tracking",
    summary:
      "Distinguishes AI-Extracted, Heuristic-Extracted, User-Edited, User-Added, and To be confirmed fields.",
  },
  {
    id: "checklist",
    label: "Actionable Checklist",
    title: "Confirmed deliverables separated from open items",
    summary:
      "Track completion with checkboxes, inline notes, and export cleanly to Markdown or plain text.",
  },
  {
    id: "voice",
    label: "AI Voice Assistant",
    title: "Clarify requirements through voice or text",
    summary:
      "Browser speech recognition and text chat sync updates directly into your shared Brief, Questions, and Checklist.",
  },
];

const BENEFITS = [
  {
    title: "Reduce misunderstandings",
    description:
      "Ground every requirement in exact client quotes instead of subjective memory.",
    icon: Shield,
  },
  {
    title: "Discover missing requirements early",
    description:
      "Surface unmentioned payment, hosting, timeline, and scope decisions upfront.",
    icon: Target,
  },
  {
    title: "Save time on clarification",
    description:
      "Send one structured, prioritised list of questions instead of scattered follow-ups.",
    icon: Clock,
  },
  {
    title: "Improve client–developer alignment",
    description:
      "Give clients and engineering teams a shared, transparent source of truth.",
    icon: Users,
  },
  {
    title: "Reduce unnecessary rework",
    description:
      "Eliminate mid-sprint surprises caused by ambiguous adjectives and hidden assumptions.",
    icon: Layers,
  },
  {
    title: "Create a clear foundation",
    description:
      "Move into design and development with an actionable, export-ready brief.",
    icon: CheckCircle2,
  },
] as const;

const FAQ_ITEMS = [
  {
    q: "What is BriefReady?",
    a: "BriefReady is an AI-powered project brief analysis and requirements clarification workspace. It transforms unstructured client emails, chat threads, and meeting notes into evidence-linked requirements, prioritised clarification questions, a structured 11-section brief, and an actionable deliverables checklist.",
  },
  {
    q: "How does AI-powered requirements analysis work?",
    a: "When you submit a client request, BriefReady sends it to the configured server-side AI provider (or runs locally in Heuristic Fallback Mode if no API key is configured). Every confirmed requirement is validated server-side against the original request text to verify exact verbatim quotations.",
  },
  {
    q: "What types of client messages can I analyze?",
    a: "You can paste emails, WhatsApp or Slack threads, rough meeting notes, or project proposals up to 15,000 characters. You can also test immediately using the built-in example presets.",
  },
  {
    q: "How does BriefReady identify unclear requirements?",
    a: "BriefReady separates confirmed facts from vague or subjective wording (such as 'modern', 'simple', or 'quickly') and surfaces missing decisions that were never specified in the client's message.",
  },
  {
    q: "Does BriefReady generate clarification questions?",
    a: "Yes. Missing decisions and ambiguous expressions are converted into natural, client-ready clarification questions ranked as High, Medium, or Low priority, complete with an explanation of why each question matters.",
  },
  {
    q: "Can I use voice to discuss my project?",
    a: "Yes. The BriefReady Assistant supports browser-based voice conversation (Web Speech API) as well as text chat. Updates discussed with the assistant synchronize directly into your shared Brief, Questions, and Checklist.",
  },
  {
    q: "Do I need an account?",
    a: "No account is required. You can open the workspace and start analysing client requests immediately.",
  },
  {
    q: "How is my project information handled?",
    a: "Submitted requests are not stored in a database or exposed in URLs. If an external AI provider is configured on the server, your request text is sent to that provider solely to generate the analysis; otherwise, BriefReady runs locally in Heuristic Fallback Mode. Optional browser-local history is stored only in your browser's localStorage and can be cleared at any time.",
  },
] as const;

export function LandingShowcaseAndFaq() {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("analyzer");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const currentTab =
    SHOWCASE_TABS.find((t) => t.id === activeTab) ?? SHOWCASE_TABS[0];

  return (
    <>
      {/* 7. Product Showcase */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <span className="mb-3 inline-block rounded-full border border-[#2563eb]/20 bg-[#eff4ff] px-3 py-1 text-[11px] font-semibold tracking-wider text-[#004ac6] uppercase">
              Product Showcase
            </span>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0d1c2e] sm:text-4xl">
              Everything you need to move from uncertainty to execution.
            </h2>
          </div>

          {/* Interactive Browser-Style Frame */}
          <div className="rounded-3xl border border-[#c3c6d7]/70 bg-[#f8f9ff] p-3 shadow-[0_20px_50px_-15px_rgba(13,28,46,0.1)] sm:p-5">
            {/* Browser Chrome + Tab Switcher */}
            <div className="mb-4 flex flex-col justify-between gap-3 rounded-2xl border border-[#c3c6d7]/60 bg-white p-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2 px-1">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                <span className="ml-2 rounded-md bg-[#f8f9ff] px-2.5 py-0.5 font-mono text-[11px] text-[#434655]">
                  briefready / workspace
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SHOWCASE_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                      activeTab === tab.id
                        ? "bg-gradient-to-r from-[#2563eb] to-[#4b41e1] text-white shadow-xs"
                        : "bg-[#f8f9ff] text-[#434655] hover:bg-[#eff4ff] hover:text-[#0d1c2e]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Showcase Content Area */}
            <div className="rounded-2xl border border-[#c3c6d7]/60 bg-white p-6 sm:p-8">
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <span className="mb-2 inline-block text-xs font-semibold tracking-wider text-[#004ac6] uppercase">
                    {currentTab.label}
                  </span>
                  <h3 className="font-display mb-3 text-2xl font-semibold text-[#0d1c2e]">
                    {currentTab.title}
                  </h3>
                  <p className="mb-6 text-sm leading-relaxed text-[#434655]">
                    {currentTab.summary}
                  </p>
                  <Link
                    href="/workspace"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0d1c2e] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1e293b]"
                  >
                    <span>Open in Workspace</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {/* Realistic UI Preview per Tab */}
                <div className="rounded-2xl border border-[#c3c6d7]/60 bg-[#f8f9ff] p-5 lg:col-span-7">
                  {activeTab === "analyzer" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#0d1c2e]">
                        <span>What does your client need?</span>
                        <span className="rounded-md bg-white px-2 py-1 text-[11px] text-[#2563eb]">
                          Load Sample Request
                        </span>
                      </div>
                      <div className="rounded-xl border border-[#2563eb]/40 bg-white p-3.5 text-xs leading-relaxed text-[#434655]">
                        &ldquo;Build a modern website for our local bakery. It
                        should have a homepage, menu page, and contact page.
                        Customers should be able to view our products and
                        contact us through a form...&rdquo;
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#434655]">
                        <span>277 / 15,000 characters · Zero hallucination mode</span>
                        <span className="rounded-lg bg-gradient-to-r from-[#2563eb] to-[#4b41e1] px-3 py-1.5 font-semibold text-white">
                          Analyse Request
                        </span>
                      </div>
                    </div>
                  )}

                  {activeTab === "requirements" && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-white p-3 text-xs">
                        <div>
                          <span className="font-semibold text-[#0d1c2e]">
                            Homepage, Menu Page, and Contact Page
                          </span>
                          <p className="mt-0.5 text-[11px] text-[#434655]">
                            Quote: &ldquo;homepage, menu page, and contact page&rdquo;
                          </p>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Confirmed
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-white p-3 text-xs">
                        <div>
                          <span className="font-semibold text-[#0d1c2e]">
                            Visual Design &amp; Timeline
                          </span>
                          <p className="mt-0.5 text-[11px] text-[#434655]">
                            Quote: &ldquo;simple and attractive. We need it quickly.&rdquo;
                          </p>
                        </div>
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                          Unclear
                        </span>
                      </div>
                    </div>
                  )}

                  {activeTab === "questions" && (
                    <div className="space-y-2.5">
                      <div className="rounded-xl border border-rose-200 bg-white p-3.5 text-xs">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="font-semibold text-[#0d1c2e]">
                            What is your target launch date?
                          </span>
                          <span className="rounded bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                            High Priority
                          </span>
                        </div>
                        <p className="text-[11px] text-[#434655]">
                          Why it matters: &ldquo;Quickly&rdquo; is subjective and
                          directly impacts sprint planning and scope.
                        </p>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-white p-3.5 text-xs">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="font-semibold text-[#0d1c2e]">
                            Should product prices be displayed on the menu page?
                          </span>
                          <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            Medium Priority
                          </span>
                        </div>
                        <p className="text-[11px] text-[#434655]">
                          Why it matters: Affects menu layout and CMS structure.
                        </p>
                      </div>
                    </div>
                  )}

                  {activeTab === "brief" && (
                    <div className="space-y-2.5 text-xs">
                      <div className="rounded-xl border border-[#c3c6d7]/60 bg-white p-3">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="font-semibold text-[#0d1c2e]">
                            1. Project Overview
                          </span>
                          <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                            AI-Extracted (Confirmed)
                          </span>
                        </div>
                        <p className="text-[#434655]">
                          Website for a local bakery featuring product showcase
                          and customer contact form.
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#c3c6d7]/60 bg-white p-3">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="font-semibold text-[#0d1c2e]">
                            7. Timeline &amp; Milestones
                          </span>
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                            To be confirmed
                          </span>
                        </div>
                        <p className="text-[#434655]">To be confirmed</p>
                      </div>
                    </div>
                  )}

                  {activeTab === "checklist" && (
                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center gap-2.5 rounded-xl border border-[#c3c6d7]/60 bg-white p-3">
                        <CheckSquare className="h-4 w-4 text-[#2563eb]" aria-hidden="true" />
                        <span className="font-medium text-[#0d1c2e]">
                          Build Homepage, Menu Page, and Contact Page with form
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/40 p-3">
                        <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                        <span className="font-medium text-amber-950">
                          Needs Clarification: Target launch date &amp; hosting
                          setup
                        </span>
                      </div>
                    </div>
                  )}

                  {activeTab === "voice" && (
                    <div className="space-y-2.5 text-xs">
                      <div className="ml-6 rounded-xl bg-[#dbe1ff]/60 p-3 text-[#00174b]">
                        <span className="block text-[10px] font-semibold uppercase">
                          You (voice)
                        </span>
                        &ldquo;The deadline is April 10 and we need prices on the
                        menu.&rdquo;
                      </div>
                      <div className="mr-6 rounded-xl border border-[#c3c6d7]/60 bg-white p-3 text-[#0d1c2e]">
                        <span className="block text-[10px] font-semibold text-[#004ac6] uppercase">
                          BriefReady Assistant
                        </span>
                        Updated timeline to April 10 and added menu pricing to
                        confirmed requirements.
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. BriefReady AI Assistant Section */}
      <section className="border-t border-[#c3c6d7]/40 bg-[#f8f9ff] py-16 sm:py-24">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#c3c6d7]/70 bg-white px-3 py-1 text-[11px] font-semibold tracking-wider text-[#004ac6] uppercase">
              <Mic className="h-3 w-3" aria-hidden="true" />
              Conversational Sync
            </span>
            <h2 className="font-display mb-4 text-3xl font-semibold tracking-tight text-[#0d1c2e] sm:text-4xl">
              Your AI project clarification partner.
            </h2>
            <p className="mb-6 text-base leading-relaxed text-[#434655]">
              Go beyond static requirements analysis. Discuss your project,
              clarify decisions, and update your brief through natural voice or
              text conversations.
            </p>
            <ul className="mb-8 space-y-2.5 text-sm text-[#0d1c2e]">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2563eb]" aria-hidden="true" />
                <span>Syncs directly with the shared Brief, Questions &amp; Checklist</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2563eb]" aria-hidden="true" />
                <span>Supports browser voice recognition &amp; text fallback</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2563eb]" aria-hidden="true" />
                <span>Customisable voice, language, tone &amp; technical depth</span>
              </li>
            </ul>
            <Link
              href="/workspace"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#4b41e1] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:shadow-md active:scale-95"
            >
              <span>Experience BriefReady</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {/* Assistant Visualization Card */}
          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-3xl border border-[#c3c6d7]/70 bg-white p-6 shadow-[0_16px_40px_-12px_rgba(13,28,46,0.1)] sm:p-8">
              <div className="pointer-events-none absolute -top-20 -right-20 h-60 w-60 rounded-full bg-gradient-to-br from-[#2563eb]/15 via-[#4b41e1]/15 to-[#6a1edb]/15 blur-2xl" />

              <div className="relative grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
                {/* Orb + Waveform */}
                <div className="flex flex-col items-center rounded-2xl border border-[#c3c6d7]/50 bg-[#f8f9ff] p-5 sm:col-span-5">
                  <div className="relative mb-4 flex h-24 w-24 items-center justify-center">
                    <div className="orb-pulse absolute inset-0 rounded-full bg-gradient-to-tr from-[#2563eb]/45 via-[#4b41e1]/40 to-[#6a1edb]/45 blur-xl" />
                    <div className="orb-float relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-[#00174b] via-[#004ac6] to-[#8343f4] shadow-md">
                      <div className="flex h-6 items-center gap-1">
                        {["0s", "0.15s", "0.3s", "0.45s", "0.6s"].map(
                          (delay, i) => (
                            <span
                              key={i}
                              className="wave-bar-active h-5 w-1 rounded-full bg-white"
                              style={{ animationDelay: delay }}
                            />
                          )
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#2563eb] px-3 py-1 text-[11px] font-semibold text-white">
                    Voice &amp; Text Sync Active
                  </span>
                </div>

                {/* Conversation + Miniature Brief Sync */}
                <div className="space-y-3 sm:col-span-7">
                  <div className="ml-6 rounded-xl bg-[#dbe1ff]/60 p-3 text-xs text-[#00174b]">
                    &ldquo;Add a contact form and mobile responsive
                    design.&rdquo;
                  </div>
                  <div className="mr-4 rounded-xl border border-[#c3c6d7]/60 bg-[#f8f9ff] p-3 text-xs text-[#0d1c2e]">
                    <p className="mb-1.5">
                      Got it—added responsive design and contact form to the
                      shared project brief.
                    </p>
                    <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                      Brief synced · 2 items updated
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#c3c6d7]/50 bg-white p-3 text-xs">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#434655]">
                      <span className="flex items-center gap-1">
                        <ListTree className="h-3.5 w-3.5 text-[#2563eb]" aria-hidden="true" />
                        Shared Brief Preview
                      </span>
                      <span className="text-emerald-700">Live</span>
                    </div>
                    <p className="mt-1 font-medium text-[#0d1c2e]">
                      Scope: Homepage, Menu, Contact Form, Responsive Layout
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Benefits Section */}
      <section id="benefits" className="bg-white py-16 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className="mb-3 inline-block rounded-full border border-[#c3c6d7]/70 bg-[#f8f9ff] px-3 py-1 text-[11px] font-semibold tracking-wider text-[#004ac6] uppercase">
              Why BriefReady
            </span>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0d1c2e] sm:text-4xl">
              Build with clarity. Deliver with confidence.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <div
                  key={benefit.title}
                  className="rounded-2xl border border-[#c3c6d7]/60 bg-[#f8f9ff]/50 p-6 transition-all duration-200 hover:border-[#2563eb]/35 hover:bg-white hover:shadow-md"
                >
                  <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-[#eff4ff] text-[#2563eb]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="font-display mb-1.5 text-base font-semibold text-[#0d1c2e]">
                    {benefit.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#434655]">
                    {benefit.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. Privacy & Trust Section */}
      <section
        id="privacy"
        className="border-t border-[#c3c6d7]/40 bg-[#f8f9ff] py-16 sm:py-20"
      >
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
          <div className="rounded-3xl border border-[#c3c6d7]/70 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-10">
            <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="max-w-2xl">
                <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#004ac6] uppercase">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Privacy &amp; Data Handling
                </div>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0d1c2e] sm:text-3xl">
                  Your project conversations deserve transparency.
                </h2>
              </div>
              <Link
                href="/workspace"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#c3c6d7]/80 bg-[#f8f9ff] px-4 py-2 text-xs font-semibold text-[#0d1c2e] transition hover:bg-[#eff4ff]"
              >
                <span>Open Workspace</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-[#c3c6d7]/50 bg-[#f8f9ff] p-5">
                <Globe className="mb-3 h-5 w-5 text-[#2563eb]" aria-hidden="true" />
                <h3 className="font-display mb-1 text-sm font-semibold text-[#0d1c2e]">
                  No Account Required
                </h3>
                <p className="text-xs leading-relaxed text-[#434655]">
                  Start immediately without sign-ups. Submitted requests are not
                  stored in a database or exposed in URLs.
                </p>
              </div>

              <div className="rounded-2xl border border-[#c3c6d7]/50 bg-[#f8f9ff] p-5">
                <Sparkles className="mb-3 h-5 w-5 text-[#4b41e1]" aria-hidden="true" />
                <h3 className="font-display mb-1 text-sm font-semibold text-[#0d1c2e]">
                  Transparent AI Processing
                </h3>
                <p className="text-xs leading-relaxed text-[#434655]">
                  When an external AI provider is configured on the server, your
                  request text is sent solely to generate the analysis.
                </p>
              </div>

              <div className="rounded-2xl border border-[#c3c6d7]/50 bg-[#f8f9ff] p-5">
                <Cpu className="mb-3 h-5 w-5 text-[#004ac6]" aria-hidden="true" />
                <h3 className="font-display mb-1 text-sm font-semibold text-[#0d1c2e]">
                  Local Heuristic Fallback
                </h3>
                <p className="text-xs leading-relaxed text-[#434655]">
                  If no external provider is configured or reachable, BriefReady
                  runs locally in deterministic Heuristic Fallback Mode.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. Final CTA Section */}
      <section className="relative overflow-hidden bg-white py-16 sm:py-24">
        <div className="mx-auto w-full max-w-5xl px-4 sm:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-[#c3c6d7]/70 bg-gradient-to-br from-[#eff4ff] via-white to-[#eaddff]/45 px-6 py-14 text-center shadow-[0_20px_50px_-15px_rgba(37,99,235,0.15)] sm:px-12">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-[#2563eb]/15 blur-3xl" />

            <h2 className="font-display relative mb-4 text-3xl font-semibold tracking-tight text-[#0d1c2e] sm:text-4xl">
              Stop guessing. Start building with clarity.
            </h2>
            <p className="relative mx-auto mb-8 max-w-xl text-base text-[#434655]">
              Turn your next client conversation into a structured, actionable
              project brief.
            </p>
            <Link
              href="/workspace"
              className="relative inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] via-[#4b41e1] to-[#6a1edb] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_10px_28px_-6px_rgba(37,99,235,0.45)] transition hover:opacity-95 active:scale-95"
            >
              <span>Try BriefReady Now</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <p className="relative mt-4 text-xs font-medium text-[#434655]">
              Start with your first project request. No account required.
            </p>
          </div>
        </div>
      </section>

      {/* 12. FAQ Section */}
      <section
        id="faq"
        className="border-t border-[#c3c6d7]/40 bg-[#f8f9ff] py-16 sm:py-24"
      >
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-8">
          <div className="mb-10 text-center">
            <span className="mb-3 inline-block rounded-full border border-[#c3c6d7]/70 bg-white px-3 py-1 text-[11px] font-semibold tracking-wider text-[#004ac6] uppercase">
              FAQ
            </span>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0d1c2e]">
              Frequently asked questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-[#c3c6d7]/70 bg-white transition-shadow hover:shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <span className="font-display text-sm font-semibold text-[#0d1c2e] sm:text-base">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#434655] transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-[#2563eb]" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#c3c6d7]/40 px-5 pt-3 pb-4 text-sm leading-relaxed text-[#434655]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 13. Footer */}
      <footer className="border-t border-[#c3c6d7]/60 bg-white py-12">
        <div className="mx-auto flex w-full max-w-7xl flex-col justify-between gap-8 px-4 sm:px-8 md:flex-row md:items-center">
          <div className="max-w-sm">
            <div className="mb-2 flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#2563eb] to-[#4b41e1] text-white">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-display text-base font-bold text-[#0d1c2e]">
                BriefReady
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#434655]">
              AI-powered project brief analysis &amp; requirements clarification.
              Turn vague client requests into clear, evidence-linked briefs.
            </p>
            <p className="mt-2 text-xs font-semibold text-[#004ac6]">
              BriefReady — Clarity Before Development.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#434655]">
            <a href="#features" className="hover:text-[#0d1c2e]">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#0d1c2e]">
              How It Works
            </a>
            <a href="#benefits" className="hover:text-[#0d1c2e]">
              Benefits
            </a>
            <a href="#privacy" className="hover:text-[#0d1c2e]">
              Privacy
            </a>
            <a href="#faq" className="hover:text-[#0d1c2e]">
              FAQ
            </a>
            <Link
              href="/workspace"
              className="rounded-lg bg-[#eff4ff] px-3 py-1.5 font-semibold text-[#004ac6] hover:bg-[#dbe1ff]"
            >
              Open Workspace
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-8 flex w-full max-w-7xl flex-col items-center justify-between gap-2 border-t border-[#c3c6d7]/40 px-4 pt-6 text-[11px] text-[#737686] sm:flex-row sm:px-8">
          <span>© 2026 BriefReady. All rights reserved.</span>
          <span>No account required · Evidence-linked requirements</span>
        </div>
      </footer>
    </>
  );
}
