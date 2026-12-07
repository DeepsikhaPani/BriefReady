"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Info } from "lucide-react";
import { cn } from "@/lib/cn";
import type { AnalysisResult } from "@/types/analysis";
import {
  computeRequirementsStats,
  describeDonutSlicePath,
  formatPercentage,
  getSliceMidpoint,
  type RequirementCategoryKey,
  type RequirementCategoryStat,
} from "./requirements-stats";

interface RequirementsPieChartProps {
  analysis: AnalysisResult;
  onSelectCategory: (category: RequirementCategoryKey) => void;
}

interface ChartSlice {
  category: RequirementCategoryStat;
  startAngle: number;
  endAngle: number;
  isFullCircle: boolean;
  path: string;
  labelPos: { x: number; y: number };
}

const CX = 140;
const CY = 140;
const OUTER_R = 104;
const INNER_R = 64;
const LABEL_R = (OUTER_R + INNER_R) / 2;

export function RequirementsPieChart({
  analysis,
  onSelectCategory,
}: RequirementsPieChartProps) {
  const [activeKey, setActiveKey] = useState<RequirementCategoryKey | null>(null);

  const stats = useMemo(() => computeRequirementsStats(analysis), [analysis]);

  const slices = useMemo<ChartSlice[]>(() => {
    if (stats.total <= 0) return [];

    const nonZero = stats.categories.filter((c) => c.count > 0);
    let currentAngle = 0;

    return nonZero.map((category) => {
      const sweep = (category.count / stats.total) * 360;
      const startAngle = currentAngle;
      const endAngle = currentAngle + sweep;
      currentAngle = endAngle;

      const isFullCircle = category.count === stats.total;
      const path = isFullCircle
        ? ""
        : describeDonutSlicePath(CX, CY, OUTER_R, INNER_R, startAngle, endAngle);

      return {
        category,
        startAngle,
        endAngle,
        isFullCircle,
        path,
        labelPos: getSliceMidpoint(CX, CY, LABEL_R, startAngle, endAngle),
      };
    });
  }, [stats]);

  const activeCategory = useMemo(() => {
    if (activeKey) {
      return stats.categories.find((c) => c.key === activeKey) ?? null;
    }
    return null;
  }, [activeKey, stats.categories]);

  const completenessText = formatPercentage(stats.completenessPercentage);

  return (
    <section
      aria-labelledby="requirements-breakdown-title"
      className="rounded-[var(--radius-panel)] border border-rule bg-surface p-5 sm:p-6"
    >
      {/* 1. Heading & 2. Requirements Completeness Percentage */}
      <div className="flex flex-col gap-3 border-b border-rule pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="requirements-breakdown-title"
            className="text-[18px] font-semibold text-ink"
          >
            Requirements Analysis Overview
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-graphite">
            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Measures specification completeness (how clearly requirements are defined), not development progress.
            </span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3 rounded-[var(--radius-control)] border border-rule bg-sunk px-4 py-2.5">
          <div>
            <p className="text-[12px] font-medium text-graphite">
              Specification Completeness
            </p>
            <p className="text-[22px] leading-tight font-semibold tabular-nums text-ink">
              {completenessText}
            </p>
          </div>
          <div className="h-8 w-px bg-rule" aria-hidden="true" />
          <div>
            <p className="text-[12px] font-medium text-graphite">Analyzed</p>
            <p className="text-[22px] leading-tight font-semibold tabular-nums text-ink">
              {stats.total}
            </p>
          </div>
        </div>
      </div>

      {/* 3. Donut Chart + 4. Category Statistics & Interactive Details */}
      {stats.total === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 py-6 text-center">
          <svg
            viewBox="0 0 280 280"
            className="h-44 w-44"
            role="img"
            aria-label="Empty requirements chart: 0 requirements analyzed"
          >
            <circle
              cx={CX}
              cy={CY}
              r={(OUTER_R + INNER_R) / 2}
              fill="none"
              stroke="var(--rule)"
              strokeWidth={OUTER_R - INNER_R}
            />
            <text
              x={CX}
              y={CY - 4}
              textAnchor="middle"
              className="fill-[var(--ink)] text-[28px] font-semibold tabular-nums"
            >
              0
            </text>
            <text
              x={CX}
              y={CY + 18}
              textAnchor="middle"
              className="fill-[var(--graphite)] text-[12px] font-medium"
            >
              Total Analyzed
            </text>
          </svg>
          <p className="max-w-[44ch] text-[14px] text-graphite">
            No requirements or missing items were detected for this request yet.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          {/* Interactive Donut Chart */}
          <div className="flex flex-col items-center justify-center lg:col-span-5">
            <div className="relative w-full max-w-[260px]">
              <svg
                viewBox="0 0 280 280"
                className="h-auto w-full overflow-visible select-none"
                role="img"
                aria-label={`Requirements breakdown donut chart: ${stats.confirmedCount} confirmed, ${stats.unclearCount} unclear, ${stats.missingCount} missing out of ${stats.total} total`}
                onMouseLeave={() => setActiveKey(null)}
              >
                {slices.map((slice) => {
                  const isActive = activeKey === slice.category.key;
                  const isDimmed = activeKey !== null && !isActive;

                  return (
                    <g
                      key={slice.category.key}
                      className="cursor-pointer focus:outline-none"
                      role="button"
                      tabIndex={0}
                      aria-label={`${slice.category.label}: ${slice.category.count} (${formatPercentage(slice.category.percentage)}). Click to inspect.`}
                      onMouseEnter={() => setActiveKey(slice.category.key)}
                      onFocus={() => setActiveKey(slice.category.key)}
                      onBlur={() => setActiveKey(null)}
                      onClick={() => onSelectCategory(slice.category.key)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectCategory(slice.category.key);
                        }
                      }}
                    >
                      {/* Stationary hit target so moving/scaling the visual slice never causes hover flicker */}
                      {slice.isFullCircle ? (
                        <circle
                          cx={CX}
                          cy={CY}
                          r={(OUTER_R + INNER_R) / 2}
                          fill="none"
                          stroke="transparent"
                          strokeWidth={OUTER_R - INNER_R}
                        />
                      ) : (
                        <path
                          d={slice.path}
                          fill="transparent"
                        />
                      )}

                      {/* Smoothly animated visual slice expanding radially from chart center */}
                      <g
                        className="pointer-events-none transition-[transform,opacity] duration-200 ease-out"
                        style={{
                          transformOrigin: `${CX}px ${CY}px`,
                          transform: isActive ? "scale(1.045)" : "scale(1)",
                          opacity: isDimmed ? 0.48 : 1,
                        }}
                      >
                        {slice.isFullCircle ? (
                          <circle
                            cx={CX}
                            cy={CY}
                            r={(OUTER_R + INNER_R) / 2}
                            fill="none"
                            stroke={slice.category.colorVar}
                            strokeWidth={OUTER_R - INNER_R}
                          />
                        ) : (
                          <path
                            d={slice.path}
                            fill={slice.category.colorVar}
                            stroke="var(--surface)"
                            strokeWidth={2.5}
                            strokeLinejoin="round"
                          />
                        )}

                        {slice.category.percentage >= 8 && (
                          <text
                            x={slice.labelPos.x}
                            y={slice.labelPos.y + 4}
                            textAnchor="middle"
                            className="fill-white text-[12px] font-semibold tabular-nums"
                            style={{
                              textShadow: "0 1px 2px rgba(0, 0, 0, 0.35)",
                            }}
                          >
                            {formatPercentage(slice.category.percentage)}
                          </text>
                        )}
                      </g>
                    </g>
                  );
                })}

                {/* Center Label: Total Requirements Analyzed */}
                <g className="pointer-events-none">
                  <text
                    x={CX}
                    y={CY - 4}
                    textAnchor="middle"
                    className="fill-[var(--ink)] text-[30px] font-semibold tabular-nums"
                  >
                    {stats.total}
                  </text>
                  <text
                    x={CX}
                    y={CY + 16}
                    textAnchor="middle"
                    className="fill-[var(--graphite)] text-[12px] font-medium"
                  >
                    Total Analyzed
                  </text>
                </g>
              </svg>
            </div>
          </div>

          {/* Legend, Category Statistics & Interactive Detail Card */}
          <div className="space-y-4 lg:col-span-7">
            <ul
              className="space-y-2.5"
              aria-label="Requirements category breakdown"
              onMouseLeave={() => setActiveKey(null)}
            >
              {stats.categories.map((cat) => {
                const isActive = activeKey === cat.key;
                const pctLabel = formatPercentage(cat.percentage);

                return (
                  <li key={cat.key}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveKey(cat.key)}
                      onFocus={() => setActiveKey(cat.key)}
                      onBlur={() => setActiveKey(null)}
                      onClick={() => onSelectCategory(cat.key)}
                      className={cn(
                        "group flex w-full items-center justify-between gap-4 rounded-[var(--radius-control)] border px-4 py-3 text-left transition-all",
                        isActive
                          ? "border-rule-strong bg-sunk"
                          : "border-rule bg-surface hover:border-rule-strong hover:bg-sunk"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full"
                          style={{ backgroundColor: cat.colorVar }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-ink">
                            {cat.label}
                          </p>
                          <p className="truncate text-[13px] text-graphite">
                            {cat.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <div className="text-right">
                          <p className="text-[16px] leading-tight font-semibold tabular-nums text-ink">
                            {cat.count}
                          </p>
                          <p className="text-[12px] font-medium tabular-nums text-graphite">
                            {pctLabel}
                          </p>
                        </div>
                        <ArrowRight
                          className="h-4 w-4 text-graphite opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            {/* Interactive Detail / Tooltip Panel (fixed height so hovering never shifts layout below) */}
            <div
              className="flex h-[84px] items-center overflow-hidden rounded-[var(--radius-control)] border border-rule bg-sunk px-4 py-2.5 text-[13px] transition-colors duration-150"
              aria-live="polite"
            >
              {activeCategory ? (
                <div className="flex w-full items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: activeCategory.colorVar }}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-ink">
                        {activeCategory.label}:
                      </span>
                      <span className="tabular-nums font-semibold text-ink">
                        {activeCategory.count} of {stats.total} (
                        {formatPercentage(activeCategory.percentage)})
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-graphite">
                      {activeCategory.description}
                    </p>
                  </div>
                  <span className="shrink-0 text-[12px] font-medium text-action">
                    Click to inspect →
                  </span>
                </div>
              ) : (
                <p className="text-graphite">
                  Hover or click any chart slice or category above to inspect its breakdown and jump to those requirements.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
