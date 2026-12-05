import { describe, it, expect } from "vitest";
import { runFallbackAnalysis } from "@/lib/analysis/fallback-analyzer";
import { SAMPLE_BAKERY_REQUEST } from "@/lib/sample-request";

describe("Fallback Analyzer Accuracy & Guardrails", () => {
  it("accurately analyses the built-in bakery sample request", () => {
    const result = runFallbackAnalysis(SAMPLE_BAKERY_REQUEST);

    expect(result.analysisMode).toBe("fallback");
    expect(result.originalRequest).toBe(SAMPLE_BAKERY_REQUEST);

    const confirmedTitles = result.requirements
      .filter((r) => r.status === "confirmed")
      .map((r) => r.title.toLowerCase());

    expect(confirmedTitles.some((t) => t.includes("homepage"))).toBe(true);
    expect(confirmedTitles.some((t) => t.includes("menu page"))).toBe(true);
    expect(confirmedTitles.some((t) => t.includes("contact page"))).toBe(true);
    expect(confirmedTitles.some((t) => t.includes("contact form"))).toBe(true);
    expect(
      confirmedTitles.some((t) => t.includes("product viewing"))
    ).toBe(true);

    // Must not invent online ordering or payment processing
    expect(confirmedTitles.some((t) => t.includes("payment"))).toBe(false);
    expect(confirmedTitles.some((t) => t.includes("authentication"))).toBe(
      false
    );

    // Vague expressions detected
    const phrases = result.ambiguities.map((a) => a.phrase.toLowerCase());
    expect(phrases).toContain("modern");
    expect(phrases.some((p) => p.includes("simple"))).toBe(true);
    expect(phrases).toContain("quickly");

    // Missing decisions identified
    const missingFields = result.missingInformation.map((m) =>
      m.field.toLowerCase()
    );
    expect(missingFields.some((f) => f.includes("deadline"))).toBe(true);
    expect(missingFields.some((f) => f.includes("acceptance criteria"))).toBe(
      true
    );
  });

  it("handles a vague one-line request without inventing deliverables", () => {
    const result = runFallbackAnalysis("Build a modern website quickly.");
    expect(result.ambiguities.length).toBeGreaterThanOrEqual(2);
    expect(result.missingInformation.length).toBeGreaterThanOrEqual(3);
    expect(result.brief.confirmedTimeline.value).toBe("To be confirmed");
  });

  it("treats hypothetical/optional features as unclear, not confirmed", () => {
    const req =
      "Build a portfolio website with a homepage. Maybe we could also add user authentication down the road.";
    const result = runFallbackAnalysis(req);

    const authReq = result.requirements.find((r) =>
      r.title.toLowerCase().includes("authentication")
    );
    expect(authReq).toBeDefined();
    expect(authReq?.status).toBe("unclear");

    const confirmedDeliverableTitles = result.deliverables.confirmed.map((d) =>
      d.title.toLowerCase()
    );
    expect(
      confirmedDeliverableTitles.some((t) => t.includes("authentication"))
    ).toBe(false);
  });

  it("extracts explicit deadlines and budgets when stated", () => {
    const req =
      "Build a Next.js landing page with a contact form by March 15, 2027. Our budget is $3,500.";
    const result = runFallbackAnalysis(req);

    expect(result.brief.confirmedTimeline.value).not.toBe("To be confirmed");
    expect(
      result.requirements.some(
        (r) => r.category === "Budget" && r.status === "confirmed"
      )
    ).toBe(true);
    expect(
      result.requirements.some(
        (r) =>
          r.category === "Technical constraints" && r.status === "confirmed"
      )
    ).toBe(true);
  });
});
