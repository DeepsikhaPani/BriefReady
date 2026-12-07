import { describe, expect, it } from "vitest";
import { createEmptyProject, hydrateProjectFromAnalysis } from "@/lib/projects/store";
import { runFallbackAnalysis } from "@/lib/analysis/fallback-analyzer";

describe("analyzing a project again", () => {
  it("replaces a description written by the earlier analysis but keeps one the user typed", () => {
    const first = runFallbackAnalysis("We need a website for our bakery with a menu page and a contact form.");
    const second = { ...first, projectSummary: "A newer summary." };

    const analyzed = hydrateProjectFromAnalysis(createEmptyProject(), first, "test");
    expect(analyzed.description).toBe(first.projectSummary);
    expect(hydrateProjectFromAnalysis(analyzed, second, "test").description).toBe("A newer summary.");

    const typed = { ...analyzed, description: "Rebuild for the spring launch" };
    expect(hydrateProjectFromAnalysis(typed, second, "test").description).toBe("Rebuild for the spring launch");
  });
});
