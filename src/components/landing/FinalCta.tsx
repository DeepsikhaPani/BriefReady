"use client";

import { useEffect, useRef } from "react";
import { AnalyzeForm } from "@/components/landing/AnalyzeForm";
import { Reveal } from "@/components/landing/Reveal";
import { Ridges } from "@/components/landing/Ridges";

/** Closing call to action: the hero's horizon returns, and the ridges settle as it scrolls in. */
export function FinalCta() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const entered = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / rect.height));
      el.style.setProperty("--p", (1 - entered).toFixed(4));
    };
    // Scroll events already fire at most once per frame, so updating here is cheap.
    const onScroll = update;
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <section ref={ref} aria-labelledby="cta-heading" className="hero-sky relative isolate overflow-hidden text-white">
      <div className="relative z-10 mx-auto grid w-full max-w-6xl gap-10 px-5 pt-24 pb-[clamp(9rem,22vw,16rem)] sm:px-8 lg:grid-cols-12 lg:pt-32">
        <Reveal className="lg:col-span-5">
          <h2
            id="cta-heading"
            className="text-[clamp(2rem,3.8vw,3rem)] leading-[1.06] font-semibold tracking-[-0.03em] text-balance"
          >
            Have a client message waiting? Start there.
          </h2>
          <p className="mt-4 text-[17px] leading-relaxed text-[var(--hero-muted)]">
            Paste it to get marked-up requirements and a first set of questions to send back. No account needed;
            projects stay in your browser.
          </p>
        </Reveal>
        <Reveal delay={0.12} className="lg:col-span-7">
          <div className="rounded-[var(--radius-panel)] bg-surface p-5 text-ink shadow-overlay sm:p-6">
            <AnalyzeForm id="cta-message" rows={5} />
          </div>
        </Reveal>
      </div>
      <Ridges animate={false} className="h-[clamp(8rem,20vw,15rem)]" />
    </section>
  );
}
