/**
 * Cheap checks that stop obvious non-requests (keyboard mashing, symbols only, a
 * couple of words) before they are analysed as if they were a project.
 * Returns a user-facing explanation, or null when the text looks like a real request.
 */
const KEYBOARD_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890"];

function isKeyboardRun(word: string): boolean {
  const w = word.toLowerCase();
  if (w.length < 3) return false;
  return KEYBOARD_ROWS.some((row) => row.includes(w) || row.split("").reverse().join("").includes(w));
}

export function detectNonProjectInput(text: string): string | null {
  const trimmed = text.trim();
  const nonSpace = trimmed.replace(/\s+/g, "");
  if (!nonSpace) return "Please paste the client's message before running analysis.";

  const letters = (nonSpace.match(/\p{L}/gu) ?? []).length;
  if (letters / nonSpace.length < 0.5) {
    return "This doesn't look like a project request (mostly numbers or symbols). Paste the client's message to analyse it.";
  }

  const words = trimmed.match(/\p{L}[\p{L}\p{M}'’-]*/gu) ?? [];
  if (words.length < 3) {
    return "This is too short to analyse. Paste the client's message, or describe the project in a sentence or two.";
  }

  const latinWords = words.filter((w) => /^[a-z'’-]+$/i.test(w));
  if (latinWords.length >= 3 && latinWords.length / words.length > 0.6) {
    const mashed = latinWords.filter(isKeyboardRun).length;
    const vowelless = latinWords.filter((w) => w.length > 2 && !/[aeiouy]/i.test(w)).length;
    if ((mashed + vowelless) / latinWords.length >= 0.5) {
      return "This doesn't look like a project request (it reads like random letters). Paste the client's message to analyse it.";
    }
  }
  return null;
}

const INSTRUCTION_LIKE = [
  /\bignore\s+(?:all\s+|any\s+|the\s+)?(?:previous|prior|above|earlier)\s+(?:instructions|rules|prompts?)\b/i,
  /\bdisregard\s+(?:all\s+|any\s+|the\s+)?(?:previous|prior|above|earlier)?\s*(?:instructions|rules)\b/i,
  /\b(?:new|updated)\s+instructions\s*:/i,
  /\byou\s+are\s+now\s+(?:a|an|in)\b/i,
  /\b(?:reveal|print|show)\s+(?:your|the)\s+system\s+prompt\b/i,
  /^\s*(?:system|assistant)\s*:/im,
  /\bmark\s+(?:all|every)\s+(?:requirements?|items?)\s+(?:as\s+)?confirmed\b/i,
];

/**
 * Flags text that reads like instructions to an AI rather than a client's request, so the
 * user knows to double-check the result. The analysis still treats it as plain data.
 */
export function detectInstructionLikeText(text: string): string | null {
  return INSTRUCTION_LIKE.some((re) => re.test(text))
    ? "The message contains text that looks like instructions to an AI (e.g. \"ignore previous instructions\"). It was treated as plain client text; double-check the results."
    : null;
}
