import { AnalysisResult } from "@/types/analysis";
import { ANALYSIS_SYSTEM_PROMPT, buildAnalysisUserPrompt } from "./prompt";
import { validateAndBuildAnalysisResult } from "./validator";
import { runFallbackAnalysis } from "./fallback-analyzer";
import { getSecOpsConfig } from "@/lib/security/config";
import { getRateLimiterStore } from "@/lib/security/rate-limiter";

const AI_TIMEOUT_MS = 25000;

function extractJsonFromText(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonCandidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  return JSON.parse(jsonCandidate);
}

async function callGemini(
  requestText: string,
  apiKey: string,
  model: string,
  maxOutputTokens: number
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: ANALYSIS_SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: buildAnalysisUserPrompt(requestText) }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini API responded with status ${res.status}`);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== "string" || !text.trim()) {
      throw new Error("Gemini API returned an empty response.");
    }

    return extractJsonFromText(text);
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAI(
  requestText: string,
  apiKey: string,
  baseUrl: string,
  model: string,
  maxOutputTokens: number
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const cleanBase = baseUrl.replace(/\/+$/, "");
    const res = await fetch(`${cleanBase}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: maxOutputTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: ANALYSIS_SYSTEM_PROMPT },
          { role: "user", content: buildAnalysisUserPrompt(requestText) },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`OpenAI API responded with status ${res.status}`);
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      throw new Error("OpenAI API returned an empty response.");
    }

    return extractJsonFromText(text);
  } finally {
    clearTimeout(timer);
  }
}

export async function analyzeProjectRequest(
  requestText: string
): Promise<AnalysisResult> {
  const secOps = getSecOpsConfig();
  const store = getRateLimiterStore();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (!secOps.aiEnabled) {
    await store.recordMetric("fallback");
    return runFallbackAnalysis(
      requestText,
      "Paid AI analysis is temporarily disabled (AI_ENABLED=false); running in Heuristic Fallback Mode."
    );
  }

  if (geminiKey || openaiKey) {
    const budget = await store.tryConsumeAiBudget();
    if (!budget.allowed) {
      await store.recordMetric("fallback");
      return runFallbackAnalysis(
        requestText,
        "Daily AI request budget exhausted; safely switched to Heuristic Fallback Mode."
      );
    }
  }

  if (geminiKey) {
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    try {
      const rawJson = await callGemini(
        requestText,
        geminiKey,
        model,
        secOps.aiMaxOutputTokens
      );
      return validateAndBuildAnalysisResult(rawJson, requestText, {
        analysisMode: "ai",
        providerLabel: `Google Gemini (${model})`,
      });
    } catch (err) {
      await store.recordMetric("fallback");
      console.warn(
        "[BriefReady] Gemini analysis failed, using fallback:",
        err instanceof Error ? err.message : "unknown_error"
      );
      return runFallbackAnalysis(
        requestText,
        "Full AI analysis is temporarily unavailable. Showing provisional offline analysis — you can retry anytime."
      );
    }
  }

  if (openaiKey) {
    const baseUrl =
      process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1";
    const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
    try {
      const rawJson = await callOpenAI(
        requestText,
        openaiKey,
        baseUrl,
        model,
        secOps.aiMaxOutputTokens
      );
      return validateAndBuildAnalysisResult(rawJson, requestText, {
        analysisMode: "ai",
        providerLabel: `OpenAI (${model})`,
      });
    } catch (err) {
      await store.recordMetric("fallback");
      console.warn(
        "[BriefReady] OpenAI analysis failed, using fallback:",
        err instanceof Error ? err.message : "unknown_error"
      );
      return runFallbackAnalysis(
        requestText,
        "Full AI analysis is temporarily unavailable. Showing provisional offline analysis — you can retry anytime."
      );
    }
  }

  await store.recordMetric("fallback");
  return runFallbackAnalysis(
    requestText,
    "No AI API key configured on the server; running in Heuristic Fallback Mode."
  );
}
