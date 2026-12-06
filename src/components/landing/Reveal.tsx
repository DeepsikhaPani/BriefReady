"use client";

import { useEffect, useRef } from "react";

type RevealTag = "div" | "li" | "ol" | "ul" | "dl";

/**
 * Fades and lifts its content in the first time it scrolls into view.
 * Content is only hidden after hydration, and only if it starts below the
 * fold, so nothing is ever invisible without JavaScript. Sets `data-in` once
 * shown, which children can use for their own follow-up motion.
 */
export function Reveal({
  as: Tag = "div",
  delay = 0,
  className = "",
  children,
  ...rest
}: {
  as?: RevealTag;
  delay?: number;
  className?: string;
  children: React.ReactNode;
} & React.HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const show = () => {
      el.removeAttribute("data-pending");
      el.setAttribute("data-in", "");
    };
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined" ||
      el.getBoundingClientRect().top < window.innerHeight * 0.9
    ) {
      show();
      return;
    }
    el.setAttribute("data-pending", "");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          show();
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref={ref as any}
      className={`reveal ${className}`}
      style={{ "--d": `${delay}s` } as React.CSSProperties}
      {...rest}
    >
      {children}
    </Tag>
  );
}
