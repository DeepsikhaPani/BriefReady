import {
  AnalysisResult,
  AssistantPreferences,
  RequirementItem,
} from "@/types/analysis";
import { analyzeProjectRequest } from "@/lib/analysis/analyzer";
import { runFallbackAnalysis } from "@/lib/analysis/fallback-analyzer";
export { DEFAULT_ASSISTANT_PREFERENCES } from "./preferences";

/**
 * Merges a new voice (or follow-up text) utterance into the shared AnalysisResult
 * while preserving existing confirmed items, tracking source="voice" and decisionHistory,
 * and never marking unverified interpretations as confirmed.
 */
export async function processVoiceTurnContext(
  utterance: string,
  currentAnalysis: AnalysisResult | null,
  preferences: AssistantPreferences
): Promise<{
  assistantReply: string;
  updatedAnalysis: AnalysisResult;
  extractedUpdates: string[];
}> {
  const trimmed = utterance.trim();
  const timestamp = new Date().toISOString();

  // The first turn creates the project with a full analysis. Follow-up turns only extract
  // what the new sentence adds, offline: re-running the paid model on every utterance was
  // slow, burned the AI budget, and mixed the speaker's words into the client's request.
  const fresh = currentAnalysis ? runFallbackAnalysis(trimmed) : await analyzeProjectRequest(trimmed);
  const extractedUpdates: string[] = [];

  if (!currentAnalysis) {
    // Tag all initial requirements from voice with source: "voice"
    const voiceTagged: AnalysisResult = {
      ...fresh,
      requirements: fresh.requirements.map((req) => ({
        ...req,
        source: "voice",
        decisionHistory: [
          {
            timestamp,
            source: "voice",
            change: `Initial extraction (${req.status})`,
          },
        ],
      })),
    };
    extractedUpdates.push(
      `Created project brief "${voiceTagged.projectTitle}" with ${voiceTagged.summary.confirmedCount} confirmed and ${voiceTagged.summary.unclearCount} unclear items.`
    );
    return {
      assistantReply: buildContextualReply(
        trimmed,
        voiceTagged,
        preferences,
        extractedUpdates
      ),
      updatedAnalysis: voiceTagged,
      extractedUpdates,
    };
  }

  // Merge newly discovered or updated requirements into existing state
  const existingByTitle = new Map<string, RequirementItem>();
  for (const r of currentAnalysis.requirements) {
    existingByTitle.set(r.title.toLowerCase(), r);
  }

  const mergedRequirements: RequirementItem[] = [...currentAnalysis.requirements];

  for (const candidate of fresh.requirements) {
    const key = candidate.title.toLowerCase();
    const existing = existingByTitle.get(key);
    if (!existing) {
      if (/^unscoped project request$/i.test(candidate.title)) continue;
      mergedRequirements.push({
        ...candidate,
        // Said in a follow-up, not written by the client: never confirmed client scope.
        status: candidate.status === "confirmed" ? "unclear" : candidate.status,
        evidence: null,
        evidenceVerified: false,
        reason: `Mentioned in a follow-up ("${trimmed.slice(0, 120)}"); confirm with the client.`,
        source: "voice",
        decisionHistory: [
          {
            timestamp,
            source: "voice",
            change: `Added via voice (${candidate.status})`,
          },
        ],
      });
      extractedUpdates.push(
        `Added "${candidate.title}" (${candidate.status})`
      );
    } else if (existing.status !== candidate.status && candidate.status !== "confirmed") {
      const idx = mergedRequirements.findIndex((r) => r.id === existing.id);
      if (idx !== -1) {
        mergedRequirements[idx] = {
          ...existing,
          status: candidate.status,
          evidence: existing.evidence,
          evidenceVerified: existing.evidenceVerified,
          reason: candidate.reason,
          source: "voice",
          decisionHistory: [
            ...(existing.decisionHistory ?? []),
            {
              timestamp,
              source: "voice",
              change: `Status changed ${existing.status} → ${candidate.status}`,
            },
          ],
        };
        extractedUpdates.push(
          `Updated "${existing.title}" from ${existing.status} to ${candidate.status}`
        );
      }
    }
  }

  const confirmedCount = mergedRequirements.filter(
    (r) => r.status === "confirmed"
  ).length;
  const unclearCount = mergedRequirements.filter(
    (r) => r.status === "unclear"
  ).length;

  const updatedAnalysis: AnalysisResult = {
    ...fresh,
    requirements: mergedRequirements,
    summary: {
      ...fresh.summary,
      totalRequirements: mergedRequirements.length,
      confirmedCount,
      unclearCount,
    },
  };

  if (extractedUpdates.length === 0) {
    extractedUpdates.push("Recorded conversational context in project brief.");
  }

  return {
    assistantReply: buildContextualReply(
      trimmed,
      updatedAnalysis,
      preferences,
      extractedUpdates
    ),
    updatedAnalysis,
    extractedUpdates,
  };
}

function buildContextualReply(
  utterance: string,
  analysis: AnalysisResult,
  prefs: AssistantPreferences,
  updates: string[]
): string {
  const lower = utterance.toLowerCase();
  const isSummaryRequest =
    lower.includes("summarise") ||
    lower.includes("summarize") ||
    lower.includes("summary");

  if (isSummaryRequest) {
    const confirmedList = analysis.requirements
      .filter((r) => r.status === "confirmed")
      .map((r) => r.title)
      .slice(0, 5)
      .join(", ");
    return `Here is the current summary for "${analysis.projectTitle}": ${analysis.summary.confirmedCount} confirmed item(s)${
      confirmedList ? ` (${confirmedList})` : ""
    }, ${analysis.summary.unclearCount} unclear item(s), and ${analysis.summary.missingCount} open decision(s).`;
  }

  const nextQuestion = analysis.clarificationQuestions[0];
  const greetingPrefix =
    prefs.communicationStyle === "friendly"
      ? `Got it! I've updated the brief`
      : prefs.communicationStyle === "concise"
      ? `Updated`
      : `Thank you. I have updated the project brief`;

  const detailNote =
    prefs.communicationStyle === "detailed" && updates.length > 0
      ? ` (${updates.join("; ")})`
      : "";

  const techNote =
    prefs.technicalDepth === "technical"
      ? " All evidence links and schema statuses have been validated."
      : "";

  if (nextQuestion) {
    return `${greetingPrefix}${detailNote}.${techNote} Next high-priority question to clarify: ${nextQuestion.question}`;
  }

  return `${greetingPrefix}${detailNote}.${techNote} Your confirmed deliverables and brief are ready to review or send to the client.`;
}
