"use client";

import { useEffect, useRef, useState } from "react";
import type { RequirementStatus } from "@/types/analysis";

type Segment = { text: string; status?: RequirementStatus };

/** A realistic client message, marked up the way the workspace marks it. */
const SAMPLE_MESSAGE: Segment[] = [
  { text: "Hi! We'd love a " },
  { text: "new website for the bakery", status: "confirmed" },
  { text: " with " },
  { text: "our menu and a contact form", status: "confirmed" },
  { text: ". Something with a " },
  { text: "modern look", status: "unclear" },
  { text: ", nothing too busy. Customers should be able to " },
  { text: "order cakes online", status: "confirmed" },
  { text: ", maybe " },
  { text: "pay by card too?", status: "unclear" },
  { text: " We'll " },
  { text: "send you the photos", status: "confirmed" },
  { text: ". Would be great to have it " },
  { text: "ASAP", status: "unclear" },
  { text: ", the summer season starts soon." },
];

const QUESTIONS: { status: RequirementStatus; phrase: string; question: string }[] = [
  { status: "unclear", phrase: "modern look", question: "Can you share two or three sites whose style you like?" },
  { status: "unclear", phrase: "pay by card too?", question: "Should customers pay online, or pay on pickup?" },
  { status: "unclear", phrase: "ASAP", question: "What date does the site need to be live?" },
  { status: "missing", phrase: "Budget", question: "What budget have you set aside for this?" },
  { status: "missing", phrase: "Menu updates", question: "Who will keep the menu and prices up to date?" },
];

const MARK_COUNT = SAMPLE_MESSAGE.filter((s) => s.status).length;
const TOTAL_STEPS = MARK_COUNT + QUESTIONS.length;

const STATUS_DOT: Record<RequirementStatus, string> = {
  confirmed: "bg-confirmed",
  unclear: "bg-unclear",
  missing: "bg-missing",
};

const PHASES = [
  { at: 0, label: "Reading the message" },
  { at: 1, label: "Marking what's stated, vague and missing" },
  { at: MARK_COUNT + 1, label: "Writing the questions to send back" },
];

/**
 * The message marks itself up as the reader scrolls: first the highlights,
 * then the questions. On wide screens the card is pinned while this plays.
 */
export function MarkupStory() {
  const sectionRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      queueMicrotask(() => setStep(TOTAL_STEPS));
      return;
    }
    const update = () => {
      const section = sectionRef.current;
      const card = cardRef.current;
      if (!section || !card) return;
      const vh = window.innerHeight;
      let progress: number;
      if (window.innerWidth >= 1024) {
        const rect = section.getBoundingClientRect();
        progress = -rect.top / Math.max(1, rect.height - vh);
      } else {
        const rect = card.getBoundingClientRect();
        progress = (vh * 0.85 - rect.top) / Math.max(1, rect.height + vh * 0.2);
      }
      progress = Math.min(1, Math.max(0, progress));
      setStep(Math.round(progress * (TOTAL_STEPS + 0.6)));
    };
    // Scroll events already fire at most once per frame, so updating here is cheap.
    const onScroll = update;
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const phase = [...PHASES].reverse().find((p) => step >= p.at) ?? PHASES[0];
  const marked = Math.min(step, MARK_COUNT);
  const counts = { confirmed: 0, unclear: 0 };
  let markIndex = 0;

  return (
    <section ref={sectionRef} aria-labelledby="story-heading" className="relative border-b border-rule lg:h-[280vh]">
      <div className="lg:sticky lg:top-0 lg:flex lg:h-screen lg:items-center">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-12 lg:gap-14 lg:py-0">
          <div className="lg:col-span-5">
            <h2
              id="story-heading"
              className="text-[clamp(1.75rem,3.4vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-balance text-ink"
            >
              Watch a client message become a brief.
            </h2>
            <p className="mt-4 text-[17px] leading-relaxed text-graphite">
              Every phrase gets a status. Anything vague or never mentioned turns into a question you can send back
              before you quote.
            </p>

            <div className="mt-8 border-t border-rule pt-5">
              <p className="text-[14px] text-graphite" aria-live="polite">
                {phase.label}
              </p>
              <div
                className="mt-3 h-1 w-full overflow-hidden rounded-full bg-sunk"
                role="progressbar"
                aria-label="Example progress"
                aria-valuemin={0}
                aria-valuemax={TOTAL_STEPS}
                aria-valuenow={Math.min(step, TOTAL_STEPS)}
              >
                <div
                  className="h-full origin-left rounded-full bg-action transition-transform duration-500 ease-out"
                  style={{ transform: `scaleX(${Math.min(step, TOTAL_STEPS) / TOTAL_STEPS})` }}
                />
              </div>
            </div>

            <p className="mt-6 text-[14px] leading-relaxed text-graphite">
              <span className="mark mark-confirmed">Green</span> is stated by the client,{" "}
              <span className="mark mark-unclear">yellow</span> is vague, and{" "}
              <span className="mark mark-missing">red</span> was never mentioned.
            </p>
          </div>

          <figure className="lg:col-span-7" aria-label="Example: a client message marked up by BriefReady">
            <div ref={cardRef} className="rounded-[var(--radius-panel)] border border-rule bg-surface shadow-overlay">
              <div className="flex items-baseline justify-between gap-4 border-b border-rule px-5 py-3 sm:px-7">
                <span className="text-[14px] font-semibold text-ink">Message from a bakery owner</span>
                <span className="text-[13px] text-graphite">Example</span>
              </div>

              <p className="px-5 py-6 font-serif-display text-[19px] leading-[1.75] text-ink sm:px-7 sm:text-[21px]">
                {SAMPLE_MESSAGE.map((seg, i) => {
                  if (!seg.status) return <span key={i}>{seg.text}</span>;
                  const on = markIndex++ < marked;
                  if (on && seg.status in counts) counts[seg.status as "confirmed" | "unclear"]++;
                  return (
                    <mark key={i} className={`mark mark-${seg.status} mark-scrub`} data-on={on ? "" : undefined}>
                      {seg.text}
                    </mark>
                  );
                })}
              </p>

              <div className="border-t border-rule px-5 py-5 sm:px-7">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
                  <span className="font-semibold text-ink">What BriefReady found</span>
                  <span className="inline-flex items-center gap-1.5 text-graphite tabular-nums">
                    <span className="h-2 w-2 rounded-full bg-confirmed" aria-hidden="true" />
                    {counts.confirmed} confirmed
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-graphite tabular-nums">
                    <span className="h-2 w-2 rounded-full bg-unclear" aria-hidden="true" />
                    {counts.unclear} unclear
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-graphite tabular-nums">
                    <span className="h-2 w-2 rounded-full bg-missing" aria-hidden="true" />
                    {step > MARK_COUNT ? 2 : 0} missing
                  </span>
                </div>

                <ol className="mt-4 divide-y divide-rule">
                  {QUESTIONS.map((q, i) => (
                    <li
                      key={q.phrase}
                      className="note-scrub grid gap-1 py-2.5 sm:grid-cols-[10rem_1fr] sm:gap-4"
                      data-on={step > MARK_COUNT + i ? "" : undefined}
                    >
                      <span className="inline-flex items-center gap-2 text-[14px] text-graphite">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[q.status]}`} aria-hidden="true" />
                        {q.status === "missing" ? (
                          <span>
                            {q.phrase} <span className="sr-only">(missing)</span>
                          </span>
                        ) : (
                          <span className="font-serif-display text-[16px] text-ink">&ldquo;{q.phrase}&rdquo;</span>
                        )}
                      </span>
                      <span className="text-[15px] text-ink">{q.question}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </figure>
        </div>
      </div>
    </section>
  );
}
