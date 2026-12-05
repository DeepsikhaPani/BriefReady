import { getSecOpsConfig } from "@/lib/security/config";

const AI_TIMEOUT_MS = 22_000;

export function extractJsonFromText(text: string): unknown {
  const trimmed = text.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

/**
 * Calls the configured Google Gemini model and parses a JSON response.
 * Returns null if AI is disabled, no GEMINI_API_KEY is set, or the upstream request fails.
 */
export async function callGeminiJson(
  systemPrompt: string,
  userPrompt: string,
  maxOutputTokens?: number
): Promise<unknown | null> {
  const secOps = getSecOpsConfig();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!secOps.aiEnabled || !apiKey) return null;

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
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
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: maxOutputTokens ?? secOps.aiMaxOutputTokens,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== "string" || !text.trim()) return null;
    return extractJsonFromText(text);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
