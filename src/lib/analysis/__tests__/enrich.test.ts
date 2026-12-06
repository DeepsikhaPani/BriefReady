import { describe, it, expect } from "vitest";
import { validateAndBuildAnalysisResult } from "@/lib/analysis/validator";
import { runFallbackAnalysis } from "@/lib/analysis/fallback-analyzer";
import { KEY_FACT_LABELS } from "@/lib/analysis/prompt";
import { SAMPLE_BAKERY_REQUEST } from "@/lib/sample-request";

const REQUEST =
  "Build a modern website for our bakery. It should have a menu page and a contact form. Make the design simple and attractive. We need it quickly.";

const meta = { analysisMode: "ai" as const, providerLabel: "Test" };

describe("Analysis enrichment", () => {
  it("does not let a requirement resting on a vague word stay confirmed", () => {
    const result = validateAndBuildAnalysisResult(
      {
        project_title: "Bakery site",
        requirements: [
          { id: "req-1", title: "Design", category: "Design requirements", status: "confirmed", evidence: "Make the design simple and attractive." },
          { id: "req-2", title: "Menu page", category: "Pages or screens", status: "confirmed", evidence: "a menu page" },
        ],
      },
      REQUEST,
      meta
    );

    const design = result.requirements.find((r) => r.id === "req-1")!;
    expect(design.status).toBe("unclear");
    expect(result.requirements.find((r) => r.id === "req-2")!.status).toBe("confirmed");
    // The vague phrase becomes an ambiguity with a question to send.
    expect(result.ambiguities.some((a) => /simple/i.test(a.phrase))).toBe(true);
    expect(result.summary.unclearCount).toBe(1);
  });

  it("links questions to the requirements they settle, not to an arbitrary one", () => {
    const result = validateAndBuildAnalysisResult(
      {
        project_title: "Bakery site",
        requirements: [
          { id: "req-1", title: "Menu page", category: "Pages or screens", status: "confirmed", evidence: "a menu page" },
          { id: "req-2", title: "Contact form", description: "A contact form for customer enquiries", category: "Features and functionality", status: "confirmed", evidence: "a contact form" },
        ],
        clarification_questions: [
          { id: "q-1", question: "Where should messages from the contact form be sent?", related_requirement_ids: [] },
          { id: "q-2", question: "What is your budget?", related_requirement_ids: ["req-99"] },
        ],
      },
      REQUEST,
      meta
    );

    const q1 = result.clarificationQuestions.find((q) => q.id === "q-1")!;
    const q2 = result.clarificationQuestions.find((q) => q.id === "q-2")!;
    expect(q1.relatedRequirementIds).toEqual(["req-2"]);
    // Unknown ids are dropped rather than shown as broken links.
    expect(q2.relatedRequirementIds).toEqual([]);
    expect(q2.answerOptions!.length).toBeGreaterThanOrEqual(2);
  });

  it("reports every key fact and refuses 'stated' without a findable quote", () => {
    const result = validateAndBuildAnalysisResult(
      {
        project_title: "Bakery site",
        key_facts: [{ label: "Budget", value: "$5,000", status: "stated", evidence: "budget is $5,000" }],
      },
      REQUEST,
      meta
    );
    expect(result.keyFacts!.map((f) => f.label)).toEqual([...KEY_FACT_LABELS]);
    const budget = result.keyFacts!.find((f) => f.label === "Budget")!;
    expect(budget.status).toBe("unclear");
    expect(budget.evidenceVerified).toBe(false);
  });

  it("gives the offline analyzer the same actionable shape", () => {
    const result = runFallbackAnalysis(SAMPLE_BAKERY_REQUEST, "No key");
    expect(result.nextActions!.length).toBeGreaterThanOrEqual(2);
    expect(result.nextActions![0].priority).toBe("high");
    expect(result.nextActions![0].questionIds.length).toBeGreaterThan(0);
    expect(result.risks!.length).toBeGreaterThan(0);
    expect(result.keyFacts!.length).toBe(KEY_FACT_LABELS.length);
    for (const fact of result.keyFacts!) {
      if (fact.evidence) expect(SAMPLE_BAKERY_REQUEST).toContain(fact.evidence);
    }
  });
});

describe("Question de-duplication", () => {
  it("asks the client about budget and hosting once each", () => {
    const result = validateAndBuildAnalysisResult(
      {
        project_title: "Bakery site",
        clarification_questions: [
          { id: "q-1", question: "What is your budget range for this project?", priority: "medium" },
          { id: "q-2", question: "Do you already have a domain name and web hosting set up?" },
          { id: "q-3", question: "What is your approximate budget for this website project?", priority: "high" },
          { id: "q-4", question: "Do you already have domain name and web hosting, or will you need help setting them up?" },
          { id: "q-5", question: "Who will write the text for each page?" },
        ],
        next_actions: [{ title: "Ask about money", detail: "", kind: "ask_client", priority: "high", question_ids: ["q-1"] }],
      },
      REQUEST,
      meta
    );
    // The high-priority budget question stays; the other one is merged into it.
    expect(result.clarificationQuestions.map((q) => q.id)).toEqual(["q-3", "q-2", "q-5"]);
    expect(result.nextActions![0].questionIds).toEqual(["q-3"]);
  });
});
