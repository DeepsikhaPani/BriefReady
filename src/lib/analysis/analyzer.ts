import { AnalysisResult } from "@/types/analysis";
import { ANALYSIS_SYSTEM_PROMPT, buildAnalysisUserPrompt } from "./prompt";
import { validateAndBuildAnalysisResult } from "./validator";
import { runFallbackAnalysis } from "./fallback-analyzer";
import { getSecOpsConfig } from "@/lib/security/config";
import { getRateLimiterStore } from "@/lib/security/rate-limiter";
import { generateJson, type AiFailureCode } from "./gemini-client";
import { detectInstructionLikeText, detectNonProjectInput } from "./input-quality";

// The richer analysis returns several thousand tokens of JSON; give each attempt time to finish.
const ANALYSIS_TIMEOUT_MS = 45_000;

function fallbackMessage(code: AiFailureCode, reason: string): string {
  const tail =
    code === "disabled" || code === "no_key"
      ? "Showing the offline (rule-based) analysis."
      : "Showing the offline (rule-based) analysis. You can re-run it with AI later.";
  return `${reason} ${tail}`;
}

export async function analyzeProjectRequest(requestText: string): Promise<AnalysisResult> {
  const result = await runAnalysis(requestText);
  const warning = detectInstructionLikeText(requestText);
  return warning ? { ...result, inputWarnings: [...(result.inputWarnings ?? []), warning] } : result;
}

async function runAnalysis(requestText: string): Promise<AnalysisResult> {
  const store = getRateLimiterStore();

  // Gibberish or a non-request never reaches the paid model.
  const quality = detectNonProjectInput(requestText);
  if (quality) {
    await store.recordMetric("fallback");
    return { ...runFallbackAnalysis(requestText, quality), fallbackCode: "not_a_request" };
  }

  if (!getSecOpsConfig().aiEnabled) {
    await store.recordMetric("fallback");
    return {
      ...runFallbackAnalysis(requestText, fallbackMessage("disabled", "AI is switched off on this server (AI_ENABLED=false).")),
      fallbackCode: "disabled",
    };
  }

  const result = await generateJson({
    systemPrompt: ANALYSIS_SYSTEM_PROMPT,
    userPrompt: buildAnalysisUserPrompt(requestText),
    maxOutputTokens: getSecOpsConfig().aiAnalysisMaxOutputTokens,
    temperature: 0.1,
    timeoutMs: ANALYSIS_TIMEOUT_MS,
  });

  if (result.ok) {
    try {
      const label = result.provider === "gemini" ? `Google Gemini (${result.model})` : `OpenAI (${result.model})`;
      return {
        ...validateAndBuildAnalysisResult(result.data, requestText, {
          analysisMode: "ai",
          providerLabel: label,
        }),
        model: result.model,
      };
    } catch {
      await store.refundAiBudget();
      await store.recordMetric("fallback");
      return {
        ...runFallbackAnalysis(
          requestText,
          fallbackMessage("bad_response", "The AI reply did not match the expected format.")
        ),
        fallbackCode: "bad_response",
      };
    }
  }

  await store.recordMetric("fallback");
  console.warn(`[BriefReady] AI analysis unavailable (${result.code}${result.status ? ` ${result.status}` : ""}); using fallback.`);
  return { ...runFallbackAnalysis(requestText, fallbackMessage(result.code, result.reason)), fallbackCode: result.code };
}
