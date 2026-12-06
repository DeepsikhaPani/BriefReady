import { getSecOpsConfig } from "@/lib/security/config";

const AI_TIMEOUT_MS = 22_000;

function isolateJson(text: string): string {
  const trimmed = text.trim().replace(/^\uFEFF/, "");
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = (fencedMatch ? fencedMatch[1] : trimmed).trim();
  const start = body.search(/[[{]/);
  return start > 0 ? body.slice(start) : body;
}

/** Drop comments and trailing commas, and quote bare object keys. */
function relaxJson(input: string): string {
  let out = "";
  let i = 0;
  let inString = false;
  let escaped = false;

  while (i < input.length) {
    const ch = input[i];

    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      i++;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }

    if (ch === "/" && input[i + 1] === "/") {
      i += 2;
      while (i < input.length && input[i] !== "\n") i++;
      continue;
    }

    if (ch === "/" && input[i + 1] === "*") {
      i += 2;
      while (i < input.length && !(input[i] === "*" && input[i + 1] === "/")) i++;
      i += 2;
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      const keyMatch = /^[A-Za-z_][A-Za-z0-9_]*/.exec(input.slice(i));
      const word = keyMatch?.[0] ?? ch;
      let k = i + word.length;
      while (k < input.length && /\s/.test(input[k])) k++;
      if (input[k] === ":") {
        out += `"${word}"`;
        i += word.length;
        continue;
      }
    }

    out += ch;
    i++;
  }

  let cleaned = "";
  inString = false;
  escaped = false;
  for (let n = 0; n < out.length; n++) {
    const ch = out[n];
    if (inString) {
      cleaned += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      cleaned += ch;
      continue;
    }
    if (ch === ",") {
      let k = n + 1;
      while (k < out.length && /\s/.test(out[k])) k++;
      if (out[k] === "}" || out[k] === "]") continue;
    }
    cleaned += ch;
  }

  return cleaned;
}

/** Close a response that was cut off at the token limit. */
function closeTruncatedJson(input: string): string {
  let out = "";
  const stack: string[] = [];
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    out += ch;
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{" || ch === "[") stack.push(ch === "{" ? "}" : "]");
    else if ((ch === "}" || ch === "]") && stack[stack.length - 1] === ch) stack.pop();
  }

  if (inString) out += '"';
  out = out.replace(/,\s*$/, "");
  while (stack.length > 0) out += stack.pop();
  return out;
}

export function extractJsonFromText(text: string): unknown {
  const candidate = isolateJson(text);
  const attempts = [
    candidate,
    relaxJson(candidate),
    closeTruncatedJson(relaxJson(candidate)),
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    try {
      return JSON.parse(attempt);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Invalid JSON");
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
