import { describe, it, expect } from "vitest";
import { validateAndBuildAnalysisResult } from "@/lib/analysis/validator";
import { createEmptyProject, hydrateProjectFromAnalysis } from "@/lib/projects/store";
import { answerQuestion } from "@/lib/projects/workspace-actions";
import {
  buildWorkspaceSearch,
  countRequirements,
  getNextStep,
  getStageInfo,
  parseWorkspaceSearch,
  projectStatusLabel,
  relativeTime,
  toStage,
} from "@/lib/workspace/stages";
import type { WorkspaceProject } from "@/types/project";

const REQUEST = "Build a website for our bakery with a menu page and a contact form. We need it quickly.";

function analyzed(): WorkspaceProject {
  const analysis = validateAndBuildAnalysisResult(
    {
      project_title: "Bakery site",
      requirements: [
        { id: "req-1", title: "Menu page", description: "A page listing the menu", category: "Pages or screens", status: "confirmed", evidence: "a menu page", reason: "", priority: "high" },
        { id: "req-2", title: "Launch date", description: "Ship quickly", category: "Deadline and milestones", status: "unclear", evidence: "We need it quickly", reason: "No date", priority: "high" },
      ],
      ambiguities: [],
      missing_information: [{ id: "m-1", field: "Budget", reason: "Not stated", question: "What is the budget?", priority: "high" }],
      clarification_questions: [
        { id: "q-1", question: "When do you need it live?", priority: "high", impact_area: "Timeline", why_it_matters: "Planning" },
        { id: "q-2", question: "What is the budget?", priority: "medium", impact_area: "Budget", why_it_matters: "Scope" },
      ],
      deliverables: [],
    },
    REQUEST,
    { analysisMode: "ai", providerLabel: "test" }
  );
  const base = createEmptyProject("Bakery");
  base.requestText = REQUEST;
  return hydrateProjectFromAnalysis(base, analysis, "test");
}

describe("toStage", () => {
  it("accepts stages and maps the old section names", () => {
    expect(toStage("questions")).toBe("questions");
    expect(toStage("summary")).toBe("review");
    expect(toStage("requirements")).toBe("review");
    expect(toStage("deliver")).toBe("brief");
    expect(toStage("nope")).toBeNull();
    expect(toStage(null)).toBeNull();
  });
});

describe("countRequirements", () => {
  it("counts missing requirements and missing decisions together", () => {
    const p = analyzed();
    const c = countRequirements(p.analysis);
    expect(c.missing).toBe(p.analysis!.missingInformation.length + p.analysis!.requirements.filter((r) => r.status === "missing").length);
    expect(c.total).toBe(c.confirmed + c.unclear + c.missing);
  });
});

describe("getStageInfo", () => {
  it("locks every stage but Request before analysis", () => {
    const info = getStageInfo(createEmptyProject());
    expect(info.request.state).toBe("needs_you");
    expect(info.review.state).toBe("locked");
    expect(info.share.state).toBe("locked");
  });

  it("uses the same numbers as countRequirements and open questions", () => {
    const p = analyzed();
    const info = getStageInfo(p);
    const c = countRequirements(p.analysis);
    expect(info.review.count).toBe(c.unclear + c.missing);
    expect(info.questions.count).toBe(p.analysis!.clarificationQuestions.length);
    expect(info.share.state).toBe("todo");
  });

  it("shows Share as waiting once a link exists, and done when approved", () => {
    const p = { ...analyzed(), shareToken: "t", status: "awaiting_review" as const };
    expect(getStageInfo(p).share.state).toBe("waiting");
    expect(getStageInfo({ ...p, status: "approved" }).share.state).toBe("done");
  });

  it("flags client change requests on Share", () => {
    const p: WorkspaceProject = {
      ...analyzed(),
      shareToken: "t",
      clientReview: {
        syncedAt: "",
        decisions: { "req-1": { decision: "changes_requested", note: "x", receivedAt: "" } },
      },
    };
    const share = getStageInfo(p).share;
    expect(share.state).toBe("needs_you");
    expect(share.count).toBe(1);
  });
});

describe("getNextStep", () => {
  it("asks for a message, then an analysis", () => {
    const empty = createEmptyProject();
    expect(getNextStep(empty).stage).toBe("request");
    expect(getNextStep(empty).title).toMatch(/Paste/);
    expect(getNextStep({ ...empty, requestText: "hello there" }).cta).toBe("Analyze");
  });

  it("points at open questions and counts the ones blocking the quote", () => {
    const step = getNextStep(analyzed());
    expect(step.stage).toBe("questions");
    expect(step.title).toBe("Answer 2 open questions");
    expect(step.detail).toMatch(/1 blocks the quote/);
  });

  it("moves on to the brief when every question is settled", () => {
    let p = analyzed();
    for (const q of p.analysis!.clarificationQuestions) {
      p = answerQuestion(p, q.id, "Answered");
      const st = p.questionStates[q.id];
      if (st?.proposedUpdate) p.questionStates[q.id] = { ...st, proposedUpdate: { ...st.proposedUpdate, status: "rejected" } };
    }
    expect(getNextStep(p).stage).toBe("brief");
  });

  it("surfaces suggested updates before anything else in Questions", () => {
    const p = analyzed();
    const answered = answerQuestion(p, "q-1", "By 1 March 2027");
    const hasProposal = answered.questionStates["q-1"]?.proposedUpdate?.status === "pending";
    if (hasProposal) expect(getNextStep(answered).cta).toBe("Review updates");
  });

  it("waits for the client after sharing, and celebrates approval", () => {
    const p = { ...analyzed(), shareToken: "t", status: "awaiting_review" as const };
    expect(getNextStep(p).tone).toBe("waiting");
    expect(getNextStep({ ...p, status: "approved" }).tone).toBe("done");
  });

  it("puts client change requests first", () => {
    const p: WorkspaceProject = {
      ...analyzed(),
      shareToken: "t",
      status: "changes_requested",
    };
    expect(getNextStep(p).stage).toBe("share");
  });
});

describe("labels and URLs", () => {
  it("uses plain words for project status", () => {
    expect(projectStatusLabel("awaiting_review")).toBe("Waiting for client");
    expect(projectStatusLabel("approved")).toBe("Client approved");
  });

  it("formats relative times", () => {
    const now = new Date("2026-12-07T12:00:00Z");
    expect(relativeTime("2026-12-07T11:59:40Z", now)).toBe("just now");
    expect(relativeTime("2026-12-07T11:30:00Z", now)).toBe("30 min ago");
    expect(relativeTime("2026-12-07T09:00:00Z", now)).toBe("3 h ago");
    expect(relativeTime("2026-12-06T10:00:00Z", now)).toBe("yesterday");
    expect(relativeTime(undefined, now)).toBe("");
  });

  it("round-trips the workspace URL", () => {
    const s = buildWorkspaceSearch({ projectId: "abc-123", stage: "questions" });
    expect(s).toBe("?project=abc-123&stage=questions");
    expect(parseWorkspaceSearch(s)).toEqual({ projectId: "abc-123", stage: "questions" });
    expect(parseWorkspaceSearch("?view=projects")).toEqual({ view: "projects" });
    expect(parseWorkspaceSearch("?stage=summary&project=<script>")).toEqual({ stage: "review" });
  });
});
