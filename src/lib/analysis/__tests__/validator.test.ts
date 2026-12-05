import { describe, it, expect } from "vitest";
import {
  findExactEvidenceSubstring,
  validateAndBuildAnalysisResult,
} from "@/lib/analysis/validator";
import { AnalyzeRequestSchema } from "@/lib/schemas/analysis";

describe("Evidence & Schema Validation", () => {
  it("rejects empty, too-short, and too-long requests", () => {
    expect(AnalyzeRequestSchema.safeParse({ requestText: "" }).success).toBe(
      false
    );
    expect(AnalyzeRequestSchema.safeParse({ requestText: "   " }).success).toBe(
      false
    );
    expect(
      AnalyzeRequestSchema.safeParse({ requestText: "Website" }).success
    ).toBe(false);
    expect(
      AnalyzeRequestSchema.safeParse({
        requestText: "a".repeat(15001),
      }).success
    ).toBe(false);
    expect(
      AnalyzeRequestSchema.safeParse({
        requestText: "Build a website for our bakery with a menu page.",
      }).success
    ).toBe(true);
  });

  it("matches exact substrings and rejects fabricated quotes", () => {
    const original = "We need a contact form on the homepage.";
    expect(findExactEvidenceSubstring(original, "contact form")).toBe(
      "contact form"
    );
    expect(findExactEvidenceSubstring(original, "CONTACT FORM")).toBe(
      "contact form"
    );
    expect(findExactEvidenceSubstring(original, "payment gateway")).toBeNull();
  });

  it("reclassifies confirmed requirements with fabricated evidence to unclear", () => {
    const original = "Build a website for our bakery.";
    const result = validateAndBuildAnalysisResult(
      {
        project_title: "Bakery Website",
        project_summary: "A website for a bakery.",
        requirements: [
          {
            title: "Online payments",
            description: "Accept Stripe payments.",
            category: "Features and functionality",
            status: "confirmed",
            evidence: "Accept Stripe payments on checkout",
            reason: "Assumed e-commerce.",
            priority: "high",
          },
          {
            title: "Bakery website",
            description: "Build a website for the bakery.",
            category: "Project type",
            status: "confirmed",
            evidence: "Build a website for our bakery",
            reason: "Explicitly stated.",
            priority: "high",
          },
        ],
        ambiguities: [],
        missing_information: [],
        deliverables: [
          {
            title: "Payment integration",
            description: "Stripe checkout",
            status: "confirmed",
            evidence: "Stripe checkout",
          },
        ],
        clarification_questions: [],
      },
      original,
      { analysisMode: "ai", providerLabel: "Test AI" }
    );

    const fabricated = result.requirements.find(
      (r) => r.title === "Online payments"
    );
    expect(fabricated?.status).toBe("unclear");
    expect(fabricated?.evidence).toBeNull();
    expect(fabricated?.evidenceVerified).toBe(false);

    const valid = result.requirements.find((r) => r.title === "Bakery website");
    expect(valid?.status).toBe("confirmed");
    expect(valid?.evidenceVerified).toBe(true);

    // Unverified deliverable must not remain in confirmed deliverables
    expect(result.deliverables.confirmed).toHaveLength(0);
    expect(result.deliverables.needsClarification).toHaveLength(1);

    // Unresolved brief fields must default to "To be confirmed"
    expect(result.brief.confirmedTimeline.value).toBe("To be confirmed");
    expect(result.brief.acceptanceCriteria.value).toBe("To be confirmed");
  });

  it("rejects unsupported status values", () => {
    expect(() =>
      validateAndBuildAnalysisResult(
        {
          project_title: "Test",
          project_summary: "Test",
          requirements: [
            {
              title: "Bad status",
              description: "Invalid",
              category: "Project type",
              status: "invented_status",
            },
          ],
        },
        "Build a website",
        { analysisMode: "ai", providerLabel: "Test" }
      )
    ).toThrow();
  });
});
