import { Reveal } from "@/components/landing/Reveal";
import { SectionIntro } from "@/components/landing/SectionIntro";
import { PriorityBadge } from "@/components/ui/StatusBadge";
import type { PriorityLevel, RequirementStatus } from "@/types/analysis";

const ROWS: { said: string; status: RequirementStatus; ask: string; why: string; priority: PriorityLevel }[] = [
  {
    said: "Make it simple and attractive.",
    status: "unclear",
    ask: "Which existing sites feel right to you, and which feel wrong?",
    why: "Taste words mean something different to every client.",
    priority: "medium",
  },
  {
    said: "We need it quickly.",
    status: "unclear",
    ask: "Is there a fixed launch date, and what happens if it slips?",
    why: "Without a date you can't plan scope or price a rush.",
    priority: "high",
  },
  {
    said: "Customers should be able to contact us.",
    status: "confirmed",
    ask: "Where should form messages go, and who replies to them?",
    why: "The feature is clear; the workflow behind it isn't.",
    priority: "low",
  },
  {
    said: "(Nothing about budget.)",
    status: "missing",
    ask: "What budget range are you working with?",
    why: "The most common gap, and the costliest one to find late.",
    priority: "high",
  },
];

export function ProblemLedger() {
  return (
    <section aria-labelledby="problem-heading" className="border-b border-rule">
      <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <SectionIntro id="problem-heading" title="Clients describe a feeling. You need a spec.">
          Most rework starts with a sentence nobody questioned. BriefReady reads the request the way a careful
          project lead would, and turns each soft spot into a question you can send.
        </SectionIntro>

        <div className="mt-12">
          <div className="hidden grid-cols-12 gap-8 border-b border-rule-strong pb-3 text-[14px] font-semibold text-graphite md:grid">
            <span className="col-span-5">What the client said</span>
            <span className="col-span-7">What BriefReady asks back</span>
          </div>
          <ul>
            {ROWS.map((row, i) => (
              <Reveal as="li" key={row.ask} delay={i * 0.07} className="grid gap-3 border-b border-rule py-6 md:grid-cols-12 md:gap-8">
                <p className="font-serif-display text-[20px] leading-snug text-ink md:col-span-5">
                  {row.status === "missing" ? (
                    <span className="text-graphite italic">{row.said}</span>
                  ) : (
                    <mark className={`mark mark-${row.status}`}>{row.said}</mark>
                  )}
                </p>
                <div className="md:col-span-7">
                  <div className="flex items-start justify-between gap-4">
                    <p className="min-w-0 flex-1 text-[17px] font-medium text-ink">{row.ask}</p>
                    <PriorityBadge priority={row.priority} />
                  </div>
                  <p className="mt-1.5 text-[15px] text-graphite">{row.why}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
