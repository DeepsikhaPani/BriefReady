import { describe, expect, it } from "vitest";
import { deriveProjectTitle, detectProjectKind, runFallbackAnalysis } from "@/lib/analysis/fallback-analyzer";
import { SAMPLE_NORTHWIND_REQUEST } from "@/lib/sample-request";

describe("fallback project naming", () => {
  it("treats a website with a customer portal as a website", () => {
    expect(detectProjectKind(SAMPLE_NORTHWIND_REQUEST.toLowerCase())).toBe("website");
    expect(detectProjectKind("we need an internal dashboard for dispatch")).toBe("web app");
  });

  it("names the project after the company and the job", () => {
    expect(deriveProjectTitle(SAMPLE_NORTHWIND_REQUEST, "website")).toBe("Northwind Logistics website redesign");
    expect(deriveProjectTitle("Hi, this is Acme Bakery. We want a new site with a menu.", "website")).toBe("Acme Bakery new website");
    expect(deriveProjectTitle("please refresh the site", "website")).toBe("Website redesign");
    expect(deriveProjectTitle("some text", "website")).toBeNull();
  });

  it("uses the clean title and website wording in the Northwind fallback", () => {
    const result = runFallbackAnalysis(SAMPLE_NORTHWIND_REQUEST);
    expect(result.projectTitle).toBe("Northwind Logistics website redesign");
    const text = result.clarificationQuestions.map((q) => q.question).join(" ");
    expect(text).not.toMatch(/\bapplication\b/i);
  });
});
