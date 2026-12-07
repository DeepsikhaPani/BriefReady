/**
 * Follow-up chips are sent as the user's own words, so only questions and commands are safe to send on tap.
 * Anything that reads like a statement of fact ("The client said…") is put in the box for the user to finish.
 */
const COMMAND_START =
  /^(what|which|who|when|where|why|how|is|are|can|could|should|would|do|does|did|will|show|open|list|draft|write|summari[sz]e|explain|compare|find|identify|generate|suggest|help|go|check|review|rewrite|create|prepare|highlight|tell me|give me)\b/i;

export function isSafeToSend(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (t.endsWith("?")) return true;
  return COMMAND_START.test(t);
}

/** Text placed in the input for a statement chip: the sentence up to its first value, so the user types the real one. */
export function prefillFor(text: string): string {
  const t = text.trim().replace(/[.!]+$/, "");
  const m = t.match(/^(.*?\b(?:is|are|was|were|said|wants|needs|will be)\b)\s/i);
  return m ? `${m[1]} ` : `${t} `;
}
