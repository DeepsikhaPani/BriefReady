import { describe, expect, it } from "vitest";
import { runFallbackAnalysis } from "@/lib/analysis/fallback-analyzer";
import {
  computeCompletenessBreakdown,
  detectContradictions,
  detectDependencies,
  detectDuplicates,
  detectRisks,
  generateAITasksFromConfirmedRequirements,
} from "@/lib/analysis/intelligence";
import { generateSRSMarkdown } from "@/lib/export/document-generator";
import {
  buildDeterministicTestCases,
  buildDeterministicUserStories,
} from "@/lib/analysis/dev-prep";
import {
  analyzeRequirementChangeImpact,
  createEmptyProject,
  duplicateProjectRecord,
  filterAndSortProjects,
  hydrateProjectFromAnalysis,
} from "@/lib/projects/store";

describe("BriefReady Advanced Requirements Intelligence & Workspace", () => {
  it("computes transparent explainable completeness breakdown", () => {
    const analysis = runFallbackAnalysis(
      "Build a bakery website with Home, Menu, and Contact pages. Must use modern responsive design. Target launch in 4 weeks. Budget is $3000."
    );
    const completeness = computeCompletenessBreakdown(analysis, {}, []);
    expect(completeness.overallPercentage).toBeGreaterThanOrEqual(0);
    expect(completeness.overallPercentage).toBeLessThanOrEqual(100);
    expect(completeness.factors.length).toBe(4);
    expect(completeness.methodologyNote).toContain("Weighted rubric");
  });

  it("detects contradicting client statements without auto-resolving them", () => {
    const request =
      "The app must work completely offline with no internet. We also need real-time sync with Stripe webhooks.";
    const analysis = runFallbackAnalysis(request);
    const conflicts = detectContradictions(analysis);
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts[0].resolutionStatus).toBe("open");
    expect(conflicts[0].suggestedQuestion.length).toBeGreaterThan(10);
  });

  it("detects duplicate/overlapping requirements and dependencies", () => {
    const analysis = runFallbackAnalysis(
      "Users must log in with email and password. Users need an order checkout and payment flow."
    );
    const reqs = [
      ...analysis.requirements,
      ...(analysis.requirements[0]
        ? [
            {
              ...analysis.requirements[0],
              id: "REQ-DUP-1",
            },
          ]
        : []),
    ];
    const dups = detectDuplicates(reqs);
    expect(dups.length).toBeGreaterThanOrEqual(1);
    const deps = detectDependencies(reqs);
    expect(Array.isArray(deps)).toBe(true);
  });

  it("identifies missing timeline, budget, and acceptance criteria risks", () => {
    const analysis = runFallbackAnalysis("Build a simple landing page for our studio.");
    const risks = detectRisks(analysis, []);
    expect(risks.some((r) => r.category === "unclear_timelines")).toBe(true);
    expect(risks.some((r) => r.category === "unconfirmed_budget")).toBe(true);
  });

  it("generates 15-section SRS with explicit missing markers and dev prep artifacts", () => {
    const analysis = runFallbackAnalysis(
      "Build a bakery website with Menu and Order Form."
    );
    let project = createEmptyProject("Bakery Site", "Test project");
    project = hydrateProjectFromAnalysis(project, analysis, "Test");

    const srs = generateSRSMarkdown(project);
    expect(srs).toContain("## 1. Document Overview");
    expect(srs).toContain("## 15. Acceptance Criteria");
    expect(srs).toContain("Not specified in project records");

    const stories = buildDeterministicUserStories(analysis.requirements);
    const tests = buildDeterministicTestCases(analysis.requirements);
    expect(stories.length).toBeGreaterThan(0);
    expect(stories[0].formattedStory).toMatch(/^As a .+, I want .+, so that .+\.$/);
    expect(tests.length).toBeGreaterThan(0);
    expect(tests[0].id).toMatch(/^TC-/);

    const aiTasks = generateAITasksFromConfirmedRequirements(
      analysis.requirements,
      project.checklistTasks
    );
    expect(Array.isArray(aiTasks)).toBe(true);
  });

  it("supports project duplication, filtering, sorting, and change impact analysis", () => {
    const analysis = runFallbackAnalysis(
      "Build an online store with product catalog and checkout."
    );
    const p1 = hydrateProjectFromAnalysis(
      createEmptyProject("Alpha Store", "Ecommerce"),
      analysis
    );
    const p2 = duplicateProjectRecord(p1);
    expect(p2.name).toBe("Alpha Store (Copy)");
    expect(p2.id).not.toBe(p1.id);

    const filtered = filterAndSortProjects([p1, p2], {
      search: "Copy",
      statusFilter: "all",
      sortBy: "name",
    });
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(p2.id);

    const firstReq = p1.analysis!.requirements[0];
    if (firstReq) {
      const impact = analyzeRequirementChangeImpact(p1, firstReq.id);
      expect(impact?.requirementId).toBe(firstReq.id);
    }
  });
});
