import { PriorityLevel, RequirementItem } from "@/types/analysis";
import { TestCaseItem, UserStoryItem } from "@/types/project";

function lowerFirst(text: string): string {
  // Keep acronyms ("SSO", "API") as written; lower-case an ordinary leading capital.
  if (/^[A-Z]{2,}/.test(text)) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

export function buildDeterministicUserStories(
  requirements: RequirementItem[]
): UserStoryItem[] {
  const confirmed = requirements.filter((r) => r.status === "confirmed");
  const sourceList = confirmed.length > 0 ? confirmed : requirements.slice(0, 6);

  return sourceList.map((req, index) => {
    const role = req.category === "Developer responsibilities"
      ? "developer"
      : req.category === "Client responsibilities"
      ? "client stakeholder"
      : "user";
    const functionality = lowerFirst(req.title.trim());
    const benefit =
      lowerFirst(req.description.trim().replace(/\.+$/, "")) ||
      "the agreed project workflow works reliably";

    return {
      id: `US-${String(index + 1).padStart(3, "0")}`,
      relatedRequirementId: req.id,
      role,
      functionality,
      benefit,
      formattedStory: `As a ${role}, I want ${functionality}, so that ${benefit}.`,
      acceptanceCriteria: [
        `Requirement "${req.title}" is implemented as specified.`,
        req.evidence
          ? `Behavior aligns with client statement: "${req.evidence}".`
          : "Behavior is verified against agreed project brief.",
        "Errors and edge cases display accessible, actionable feedback.",
      ],
      source: "template",
      verified: false,
    };
  });
}

export function buildDeterministicTestCases(
  requirements: RequirementItem[]
): TestCaseItem[] {
  const confirmed = requirements.filter((r) => r.status === "confirmed");
  const sourceList = confirmed.length > 0 ? confirmed : requirements.slice(0, 6);

  return sourceList.map((req, index) => ({
    id: `TC-${String(index + 1).padStart(3, "0")}`,
    relatedRequirementId: req.id,
    scenario: `Verify ${req.title} works end-to-end`,
    preconditions: [
      "Application is running and required configuration is available.",
      req.evidence
        ? `Confirmed requirement evidence: "${req.evidence}".`
        : "Relevant project brief section is approved.",
    ],
    steps: [
      `Navigate to the workflow covering "${req.title}".`,
      "Provide valid inputs matching the requirement specification.",
      "Submit or trigger the primary action and observe the system state.",
      "Verify invalid or empty inputs are handled gracefully.",
    ],
    expectedResult: `${req.description} Completes without errors and persists expected state.`,
    priority: req.priority as PriorityLevel,
    source: "template",
    verified: false,
  }));
}
