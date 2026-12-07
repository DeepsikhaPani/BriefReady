import type { AnalysisResult } from "@/types/analysis";

export type RequirementCategoryKey = "confirmed" | "unclear" | "missing";

export interface RequirementCategoryStat {
  key: RequirementCategoryKey;
  label: string;
  shortLabel: string;
  count: number;
  percentage: number;
  colorVar: string;
  washClass: string;
  textClass: string;
  description: string;
}

export interface RequirementsBreakdownStats {
  total: number;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  completenessPercentage: number;
  categories: RequirementCategoryStat[];
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatPercentage(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) return "0%";
  const rounded = roundOneDecimal(pct);
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

/**
 * Computes mutually exclusive category counts and percentages directly from
 * the analyzed requirements (confirmed / unclear) and missingInformation.
 */
export function computeRequirementsStats(
  analysis: Pick<AnalysisResult, "requirements" | "missingInformation"> | null | undefined
): RequirementsBreakdownStats {
  const requirements = Array.isArray(analysis?.requirements) ? analysis.requirements : [];
  const missingInfo = Array.isArray(analysis?.missingInformation) ? analysis.missingInformation : [];

  let confirmedCount = 0;
  let unclearCount = 0;

  for (const req of requirements) {
    if (req.status === "confirmed") {
      confirmedCount += 1;
    } else if (req.status === "unclear") {
      unclearCount += 1;
    }
  }

  const missingCount = missingInfo.length;
  const total = confirmedCount + unclearCount + missingCount;

  const pct = (count: number) => (total > 0 ? roundOneDecimal((count / total) * 100) : 0);
  const completenessPercentage = pct(confirmedCount);

  const categories: RequirementCategoryStat[] = [
    {
      key: "confirmed",
      label: "Confirmed Details",
      shortLabel: "Confirmed",
      count: confirmedCount,
      percentage: pct(confirmedCount),
      colorVar: "var(--chart-confirmed)",
      washClass: "bg-confirmed-wash",
      textClass: "text-confirmed",
      description:
        "Requirements explicitly stated by the client with enough clarity to design, estimate, and build.",
    },
    {
      key: "unclear",
      label: "Unclear Details",
      shortLabel: "Unclear",
      count: unclearCount,
      percentage: pct(unclearCount),
      colorVar: "var(--chart-unclear)",
      washClass: "bg-unclear-wash",
      textClass: "text-unclear",
      description:
        "Items mentioned by the client using vague, subjective, or conditional language that still need definition.",
    },
    {
      key: "missing",
      label: "Missing Details",
      shortLabel: "Missing",
      count: missingCount,
      percentage: pct(missingCount),
      colorVar: "var(--chart-missing)",
      washClass: "bg-missing-wash",
      textClass: "text-missing",
      description:
        "Important structural, functional, technical, or project details not mentioned in the original request.",
    },
  ];

  return {
    total,
    confirmedCount,
    unclearCount,
    missingCount,
    completenessPercentage,
    categories,
  };
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

/**
 * Generates an SVG path for an annular (donut) sector between startAngle and endAngle (in degrees).
 */
export function describeDonutSlicePath(
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  startAngle: number,
  endAngle: number
): string {
  const outerStart = polarToCartesian(cx, cy, outerRadius, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerRadius, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerRadius, endAngle);
  const innerStart = polarToCartesian(cx, cy, innerRadius, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  return [
    `M ${outerStart.x.toFixed(3)} ${outerStart.y.toFixed(3)}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x.toFixed(3)} ${outerEnd.y.toFixed(3)}`,
    `L ${innerEnd.x.toFixed(3)} ${innerEnd.y.toFixed(3)}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x.toFixed(3)} ${innerStart.y.toFixed(3)}`,
    "Z",
  ].join(" ");
}

export function getSliceMidpoint(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
) {
  return polarToCartesian(cx, cy, radius, (startAngle + endAngle) / 2);
}

export function getSlicePopOffset(
  startAngle: number,
  endAngle: number,
  distance: number
): { dx: number; dy: number } {
  const midRad = ((((startAngle + endAngle) / 2) - 90) * Math.PI) / 180;
  return {
    dx: Math.cos(midRad) * distance,
    dy: Math.sin(midRad) * distance,
  };
}
