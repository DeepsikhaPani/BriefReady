import { describe, it, expect } from "vitest";
import { validateAndBuildAnalysisResult } from "@/lib/analysis/validator";
import { createEmptyProject } from "@/lib/projects/store";
import {
  clientAttentionCount,
  markAllChangesHandled,
  markChangeHandled,
  mergeClientReview,
} from "@/lib/projects/client-review";
import type { SharedReviewPayload } from "@/lib/share/store";
import type { WorkspaceProject } from "@/types/project";

const REQUEST =
  "Build a website for our bakery with a menu page and a contact form. We need it quickly. No budget decided yet.";

function makeProject(): WorkspaceProject {
  const analysis = validateAndBuildAnalysisResult(
    {
      project_title: "Bakery site",
      requirements: [
        { id: "req-1", title: "Menu page", category: "Pages or screens", status: "confirmed", evidence: "a menu page" },
        { id: "req-2", title: "Contact form", category: "Features and functionality", status: "confirmed", evidence: "a contact form" },
      ],
      clarification_questions: [
        { id: "q-1", question: "What is your budget range for this project?", priority: "high" },
        { id: "q-2", question: "Which details should the contact form collect?", priority: "medium", related_requirement_ids: ["req-2"] },
      ],
    },
    REQUEST,
    { analysisMode: "ai", providerLabel: "Test" }
  );
  return { ...createEmptyProject("Bakery"), analysis, status: "awaiting_review", shareToken: "a".repeat(48) };
}

function payload(project: WorkspaceProject, patch: Partial<SharedReviewPayload>): SharedReviewPayload {
  return {
    token: project.shareToken!,
    projectId: project.id,
    projectName: project.name,
    projectDescription: "",
    status: "awaiting_review",
    sharedAt: "2026-12-01T00:00:00.000Z",
    requirements: project.analysis!.requirements,
    clarificationQuestions: project.analysis!.clarificationQuestions,
    brief: null,
    clientAnswers: {},
    clientApprovals: {},
    comments: [],
    ...patch,
  };
}

const budgetId = (p: WorkspaceProject) =>
  p.analysis!.clarificationQuestions.find((q) => /budget/i.test(q.question))!.id;
const formId = (p: WorkspaceProject) =>
  p.analysis!.clarificationQuestions.find((q) => /contact form/i.test(q.question))!.id;

describe("Client review sync", () => {
  it("records client answers and proposes the requirement update, like an answer typed in", () => {
    const project = makeProject();
    const id = formId(project);
    const r = mergeClientReview(project, payload(project, { clientAnswers: { [id]: "Name, email and order date" } }));

    expect(r.answersAdded).toBe(1);
    const state = r.project.questionStates[id];
    expect(state.status).toBe("answered");
    expect(state.answeredBy).toBe("client");
    expect(state.proposedUpdate?.targetRequirementId).toBe("req-2");
    expect(state.proposedUpdate?.status).toBe("pending");
  });

  it("never overwrites an answer the user recorded; it holds the client's for a pick", () => {
    const project = makeProject();
    const id = budgetId(project);
    project.questionStates[id] = { questionId: id, status: "answered", answer: "$4,000" };

    const r = mergeClientReview(project, payload(project, { clientAnswers: { [id]: "$6,000" } }));
    expect(r.answersConflicting).toBe(1);
    expect(r.project.questionStates[id].answer).toBe("$4,000");
    expect(r.project.questionStates[id].clientAnswer).toBe("$6,000");
  });

  it("matches answers to questions that were renumbered after the link was shared", () => {
    const project = makeProject();
    const shared = payload(project, {
      clarificationQuestions: [{ ...project.analysis!.clarificationQuestions[0], id: "q-old-9", question: "What budget do you have for the website?" }],
      clientAnswers: { "q-old-9": "Around $5,000" },
    });
    const r = mergeClientReview(project, shared);
    expect(r.project.questionStates[budgetId(project)].answer).toBe("Around $5,000");
  });

  it("keeps an answer to a question that no longer exists as a client note", () => {
    const project = makeProject();
    const shared = payload(project, {
      clarificationQuestions: [{ ...project.analysis!.clarificationQuestions[0], id: "q-gone", question: "Do you want a newsletter signup?" }],
      clientAnswers: { "q-gone": "Yes please" },
    });
    const r = mergeClientReview(project, shared);
    expect(r.newComments.some((c) => c.comment.includes("Yes please"))).toBe(true);
  });

  it("reports a change request once, with the client's note, until it changes again", () => {
    const project = makeProject();
    const shared = payload(project, {
      status: "changes_requested",
      clientApprovals: { "req-1": "changes_requested", "req-2": "approved" },
      clientRequirementNotes: { "req-1": "We need prices on the menu too" },
      reviewerName: "Maya",
    });

    const first = mergeClientReview(project, shared);
    expect(first.newChangeRequests).toEqual([
      { requirementId: "req-1", title: "Menu page", note: "We need prices on the menu too" },
    ]);
    expect(first.becameChangesRequested).toBe(true);
    expect(first.project.status).toBe("changes_requested");
    expect(clientAttentionCount(first.project)).toBe(2);

    const again = mergeClientReview(first.project, shared);
    expect(again.newChangeRequests).toHaveLength(0);
    expect(again.becameChangesRequested).toBe(false);

    const handled = markChangeHandled(again.project, "req-1");
    expect(clientAttentionCount(handled)).toBe(1);
    expect(clientAttentionCount(markAllChangesHandled(handled))).toBe(0);

    const edited = mergeClientReview(markAllChangesHandled(handled), {
      ...shared,
      clientRequirementNotes: { "req-1": "Prices and allergens" },
    });
    expect(edited.newChangeRequests[0].note).toBe("Prices and allergens");
    expect(clientAttentionCount(edited.project)).toBe(1);
  });

  it("adds new client comments without duplicating ones already seen", () => {
    const project = makeProject();
    const comment = {
      id: "c-1",
      targetType: "general" as const,
      author: "Maya",
      role: "client" as const,
      comment: "Looks good overall",
      createdAt: "2026-12-02T00:00:00.000Z",
    };
    const once = mergeClientReview(project, payload(project, { comments: [comment] }));
    expect(once.newComments).toHaveLength(1);
    const twice = mergeClientReview(once.project, payload(project, { comments: [comment] }));
    expect(twice.newComments).toHaveLength(0);
    expect(twice.project.clientComments).toHaveLength(1);
  });
});
