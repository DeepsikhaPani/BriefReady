import { describe, expect, it } from "vitest";
import {
  computeRequirementsStats,
  describeDonutSlicePath,
  formatPercentage,
} from "../requirements-stats";
import type { AnalysisResult } from "@/types/analysis";

function makeReq(id: string, status: "confirmed" | "unclear"): AnalysisResult["requirements"][number] {
  return {
    id,
    title: `Req ${id}`,
    description: "Desc",
    category: "Features and functionality",
    status,
    evidence: "phrase",
    evidenceVerified: true,
    reason: "Reason",
    priority: "medium",
  };
}

function makeMissing(id: string): AnalysisResult["missingInformation"][number] {
  return {
    id,
    field: `Missing ${id}`,
    reason: "Reason",
    question: "Question?",
    priority: "high",
  };
}

describe("computeRequirementsStats", () => {
  it("handles zero requirements and empty/null analysis safely", () => {
    const empty = computeRequirementsStats({ requirements: [], missingInformation: [] });
    expect(empty.total).toBe(0);
    expect(empty.confirmedCount).toBe(0);
    expect(empty.unclearCount).toBe(0);
    expect(empty.missingCount).toBe(0);
    expect(empty.completenessPercentage).toBe(0);
    expect(empty.categories.every((c) => c.percentage === 0)).toBe(true);

    const nullStats = computeRequirementsStats(null);
    expect(nullStats.total).toBe(0);
    expect(formatPercentage(nullStats.completenessPercentage)).toBe("0%");
  });

  it("computes 100% completeness when all items are confirmed", () => {
    const stats = computeRequirementsStats({
      requirements: [makeReq("1", "confirmed"), makeReq("2", "confirmed")],
      missingInformation: [],
    });

    expect(stats.total).toBe(2);
    expect(stats.confirmedCount).toBe(2);
    expect(stats.completenessPercentage).toBe(100);
    expect(formatPercentage(stats.completenessPercentage)).toBe("100%");
    expect(stats.categories[0].percentage).toBe(100);
    expect(stats.categories[1].percentage).toBe(0);
    expect(stats.categories[2].percentage).toBe(0);
  });

  it("computes accurate mutually exclusive counts and percentages for mixed analysis", () => {
    // 5 confirmed, 2 unclear, 3 missing => total 10 => 50%, 20%, 30%
    const stats = computeRequirementsStats({
      requirements: [
        makeReq("1", "confirmed"),
        makeReq("2", "confirmed"),
        makeReq("3", "confirmed"),
        makeReq("4", "confirmed"),
        makeReq("5", "confirmed"),
        makeReq("6", "unclear"),
        makeReq("7", "unclear"),
      ],
      missingInformation: [makeMissing("m1"), makeMissing("m2"), makeMissing("m3")],
    });

    expect(stats.total).toBe(10);
    expect(stats.confirmedCount + stats.unclearCount + stats.missingCount).toBe(stats.total);
    expect(stats.completenessPercentage).toBe(50);
    expect(stats.categories.map((c) => c.percentage)).toEqual([50, 20, 30]);
    const pctSum = stats.categories.reduce((acc, c) => acc + c.percentage, 0);
    expect(pctSum).toBe(100);
  });

  it("handles many missing requirements on a vague prompt", () => {
    const stats = computeRequirementsStats({
      requirements: [makeReq("1", "unclear")],
      missingInformation: [
        makeMissing("m1"),
        makeMissing("m2"),
        makeMissing("m3"),
        makeMissing("m4"),
        makeMissing("m5"),
      ],
    });

    expect(stats.total).toBe(6);
    expect(stats.completenessPercentage).toBe(0);
    expect(stats.categories[1].percentage).toBeCloseTo(16.7, 1);
    expect(stats.categories[2].percentage).toBeCloseTo(83.3, 1);
  });

  it("generates valid SVG donut slice paths", () => {
    const path = describeDonutSlicePath(140, 140, 108, 66, 0, 120);
    expect(path.startsWith("M ")).toBe(true);
    expect(path.endsWith(" Z")).toBe(true);
  });
});
