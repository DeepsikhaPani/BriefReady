"use client";

import { cn } from "@/lib/cn";

export interface SubTab<T extends string> {
  id: T;
  label: string;
  count?: number;
}

/** Small segmented control for views inside one stage (e.g. Overview / Requirements). */
export function SubTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  idPrefix,
}: {
  tabs: Array<SubTab<T>>;
  value: T;
  onChange: (id: T) => void;
  label: string;
  idPrefix: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex max-w-full overflow-x-auto rounded-[var(--radius-control)] border border-rule bg-sunk p-1"
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const i = tabs.findIndex((t) => t.id === value);
        const next = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
        onChange(next.id);
        document.getElementById(`${idPrefix}-tab-${next.id}`)?.focus();
      }}
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${t.id}`}
          aria-selected={value === t.id}
          aria-controls={`${idPrefix}-panel`}
          tabIndex={value === t.id ? 0 : -1}
          onClick={() => onChange(t.id)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-[15px] font-medium whitespace-nowrap transition-all sm:px-4",
            value === t.id ? "bg-surface text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-graphite hover:text-ink"
          )}
        >
          {t.label}
          {t.count !== undefined && t.count > 0 && (
            <span className="rounded-full bg-paper px-1.5 text-[14px] font-semibold tabular-nums text-ink ring-1 ring-rule">
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
