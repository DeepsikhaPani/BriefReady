import { describe, it, expect } from "vitest";
import {
  findUncoveredSentences,
  locateEvidence,
  resolveEvidenceRanges,
  segmentSource,
  withEvidenceOffsets,
} from "@/lib/analysis/evidence-spans";
import { validateAndBuildAnalysisResult } from "@/lib/analysis/validator";

const SOURCE = "We need it fast. The site must be fast. Budget is flexible.";

describe("locateEvidence", () => {
  it("finds an exact quote", () => {
    expect(locateEvidence(SOURCE, "Budget is flexible")).toEqual({ start: 40, end: 58 });
  });

  it("uses a stored range when it still matches the text", () => {
    const second = SOURCE.indexOf("fast", 10);
    expect(locateEvidence(SOURCE, "fast", [], { start: second, end: second + 4 })).toEqual({
      start: second,
      end: second + 4,
    });
  });

  it("ignores a stale stored range and searches instead", () => {
    expect(locateEvidence(SOURCE, "fast", [], { start: 0, end: 4 })).toEqual({ start: 11, end: 15 });
  });

  it("skips occurrences another requirement already claimed", () => {
    const first = locateEvidence(SOURCE, "fast")!;
    const second = locateEvidence(SOURCE, "fast", [first])!;
    expect(first.start).toBe(11);
    expect(second.start).toBe(SOURCE.indexOf("fast", 12));
  });

  it("tolerates case and whitespace differences", () => {
    const range = locateEvidence("Hello   World, again", "hello world")!;
    expect("Hello   World, again".slice(range.start, range.end)).toBe("Hello   World");
  });

  it("returns null when the quote is not in the source", () => {
    expect(locateEvidence(SOURCE, "mobile app")).toBeNull();
    expect(locateEvidence(SOURCE, null)).toBeNull();
  });
});

describe("resolveEvidenceRanges and segmentSource", () => {
  type Req = {
    id: string;
    status: "confirmed" | "unclear" | "missing";
    evidence: string | null;
    evidenceStart?: number;
    evidenceEnd?: number;
  };
  const reqs: Req[] = [
    { id: "a", status: "unclear" as const, evidence: "fast" },
    { id: "b", status: "confirmed" as const, evidence: "fast" },
    { id: "c", status: "unclear" as const, evidence: "Budget is flexible" },
    { id: "d", status: "missing" as const, evidence: null },
  ];

  it("gives repeated quotes distinct occurrences", () => {
    const located = resolveEvidenceRanges(SOURCE, reqs);
    const a = located.find((r) => r.id === "a")!;
    const b = located.find((r) => r.id === "b")!;
    expect(a.start).not.toBe(b.start);
    expect(located.find((r) => r.id === "d")).toBeUndefined();
  });

  it("keeps stored offsets for requirements that have them", () => {
    const withOffsets = withEvidenceOffsets(SOURCE, reqs);
    const swapped = [
      { ...withOffsets[0], evidenceStart: withOffsets[1].evidenceStart, evidenceEnd: withOffsets[1].evidenceEnd },
      { ...withOffsets[1], evidenceStart: undefined, evidenceEnd: undefined },
    ];
    const located = resolveEvidenceRanges(SOURCE, swapped);
    expect(located.find((r) => r.id === "a")!.start).toBe(withOffsets[1].evidenceStart);
    expect(located.find((r) => r.id === "b")!.start).toBe(withOffsets[0].evidenceStart);
  });

  it("segments the whole source without gaps and tags quoted runs", () => {
    const located = resolveEvidenceRanges(SOURCE, reqs);
    const segs = segmentSource(SOURCE, located);
    expect(segs.map((s) => s.text).join("")).toBe(SOURCE);
    const budget = segs.find((s) => s.text === "Budget is flexible")!;
    expect(budget.reqIds).toEqual(["c"]);
    expect(budget.status).toBe("unclear");
    expect(segs[0].status).toBeNull();
  });

  it("prefers the unclear status where quotes overlap", () => {
    const segs = segmentSource("abc def", [
      { id: "x", status: "confirmed", start: 0, end: 7 },
      { id: "y", status: "unclear", start: 4, end: 7 },
    ]);
    expect(segs.find((s) => s.text === "def")!.status).toBe("unclear");
    expect(segs.find((s) => s.text === "def")!.reqIds.sort()).toEqual(["x", "y"]);
  });
});

describe("findUncoveredSentences", () => {
  it("lists sentences no quote touches", () => {
    const text = "We need a new website. Our CEO wants it before the board meeting. Thanks!";
    const located = [{ start: 0, end: 21 }];
    const uncovered = findUncoveredSentences(text, located);
    expect(uncovered.map((r) => text.slice(r.start, r.end))).toEqual(["Our CEO wants it before the board meeting."]);
  });
});

describe("validator stores quote offsets", () => {
  it("adds evidenceStart/evidenceEnd that slice back to the quote", () => {
    const request = "Build a menu page. Also a contact form. The menu page should be fast.";
    const result = validateAndBuildAnalysisResult(
      {
        project_title: "Cafe",
        requirements: [
          { id: "req-1", title: "Menu page", description: "A menu page", category: "Pages or screens", status: "confirmed", evidence: "menu page", reason: "", priority: "high" },
          { id: "req-2", title: "Fast menu page", description: "Menu page loads fast", category: "Pages or screens", status: "unclear", evidence: "menu page", reason: "", priority: "medium" },
        ],
        ambiguities: [],
        missing_information: [],
        clarification_questions: [],
        deliverables: [],
      },
      request,
      { analysisMode: "ai", providerLabel: "test" }
    );
    const [a, b] = result.requirements;
    expect(request.slice(a.evidenceStart!, a.evidenceEnd!)).toBe("menu page");
    expect(request.slice(b.evidenceStart!, b.evidenceEnd!)).toBe("menu page");
    expect(a.evidenceStart).not.toBe(b.evidenceStart);
  });
});
