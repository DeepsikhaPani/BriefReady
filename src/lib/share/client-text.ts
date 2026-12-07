/** Client-facing wording: drop internal ids and planning jargon from text shown to clients. */
export function clientFacingText(text: string): string {
  return text
    .replace(/\(?\b(?:req|q|amb|missing|del)-\d+[a-z0-9-]*\b\)?/gi, "")
    .replace(/\b(?:sprint capacity|story points|velocity|backlog grooming|MoSCoW(?: priority)?)\b/gi, "planning")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();
}
