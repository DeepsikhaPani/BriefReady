/**
 * Proposed actions are not saved until the user clicks Apply. If the model still claims
 * it "added" or "updated" something, rephrase that as a suggestion.
 */
export function softenAppliedClaims(reply: string, hasActions: boolean): string {
  if (!hasActions) return reply;
  return reply
    .replace(/\bI(?:'ve| have)? (?:just )?(added|updated|saved|recorded|noted|changed|rewritten|rewrote)\b/gi, (_m, verb: string) => {
      const base: Record<string, string> = {
        added: "add",
        updated: "update",
        saved: "save",
        recorded: "record",
        noted: "note",
        changed: "change",
        rewritten: "rewrite",
        rewrote: "rewrite",
      };
      return `I suggest we ${base[verb.toLowerCase()] ?? verb}`;
    })
    .replace(/\b(has|have) been (added|updated|saved|recorded)\b/gi, "can be $2 once you click Apply");
}
