import type { RequirementItem, RequirementStatus } from "@/types/analysis";

/** Character offsets of a quote inside the client's original message: [start, end). */
export interface EvidenceRange {
  start: number;
  end: number;
}

function overlaps(a: EvidenceRange, b: EvidenceRange): boolean {
  return a.start < b.end && b.start < a.end;
}

function allOccurrences(source: string, needle: string): number[] {
  const found: number[] = [];
  if (!needle) return found;
  let at = source.indexOf(needle);
  while (at !== -1) {
    found.push(at);
    at = source.indexOf(needle, at + 1);
  }
  return found;
}

/**
 * Where a quote sits in the source. A stored range wins when it still matches the text.
 * Otherwise every occurrence is considered and the first one not already claimed by another
 * requirement is used, so two requirements quoting a repeated phrase point at different places.
 * Matching is exact; a case/whitespace-tolerant search is the last resort.
 */
export function locateEvidence(
  source: string,
  quote: string | null | undefined,
  taken: EvidenceRange[] = [],
  hint?: Partial<EvidenceRange> | null
): EvidenceRange | null {
  if (!quote || !source) return null;
  if (
    hint &&
    typeof hint.start === "number" &&
    typeof hint.end === "number" &&
    hint.start >= 0 &&
    hint.end <= source.length &&
    hint.end > hint.start &&
    source.slice(hint.start, hint.end) === quote
  ) {
    return { start: hint.start, end: hint.end };
  }

  let needle = quote;
  let starts = allOccurrences(source, needle);
  if (starts.length === 0) {
    const loose = looseFind(source, quote);
    if (!loose) return null;
    needle = source.slice(loose.start, loose.end);
    starts = allOccurrences(source, needle);
  }
  if (starts.length === 0) return null;
  const ranges = starts.map((s) => ({ start: s, end: s + needle.length }));
  return ranges.find((r) => !taken.some((t) => overlaps(r, t))) ?? ranges[0];
}

/** Case-, quote- and whitespace-insensitive search that maps back to original offsets. */
function looseFind(source: string, quote: string): EvidenceRange | null {
  const norm = (ch: string) => ch.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').toLowerCase();
  const map: number[] = [];
  let text = "";
  let lastSpace = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      if (lastSpace || text.length === 0) continue;
      text += " ";
      map.push(i);
      lastSpace = true;
    } else {
      text += norm(ch);
      map.push(i);
      lastSpace = false;
    }
  }
  const needle = norm(quote.trim().replace(/\s+/g, " "));
  if (!needle) return null;
  const at = text.indexOf(needle);
  if (at === -1) return null;
  return { start: map[at], end: map[at + needle.length - 1] + 1 };
}

export interface LocatedRequirement extends EvidenceRange {
  id: string;
  status: RequirementStatus;
}

/** Resolves every requirement's quote to a range, giving repeated phrases distinct occurrences. */
export function resolveEvidenceRanges(
  source: string,
  requirements: Array<Pick<RequirementItem, "id" | "status" | "evidence" | "evidenceStart" | "evidenceEnd">>
): LocatedRequirement[] {
  const taken: EvidenceRange[] = [];
  const located: LocatedRequirement[] = [];
  // Stored ranges are claimed first so a requirement without one cannot steal them.
  const ordered = [...requirements].sort(
    (a, b) => Number(typeof b.evidenceStart === "number") - Number(typeof a.evidenceStart === "number")
  );
  for (const req of ordered) {
    const range = locateEvidence(source, req.evidence, taken, {
      start: req.evidenceStart,
      end: req.evidenceEnd,
    });
    if (!range) continue;
    taken.push(range);
    located.push({ id: req.id, status: req.status, ...range });
  }
  return located.sort((a, b) => a.start - b.start);
}

/** Adds stored offsets to requirements that have a quote but no (valid) range yet. */
export function withEvidenceOffsets<T extends Pick<RequirementItem, "id" | "status" | "evidence" | "evidenceStart" | "evidenceEnd">>(
  source: string,
  requirements: T[]
): T[] {
  const ranges = new Map(resolveEvidenceRanges(source, requirements).map((r) => [r.id, r]));
  return requirements.map((req) => {
    const r = ranges.get(req.id);
    if (!r) return req;
    if (req.evidenceStart === r.start && req.evidenceEnd === r.end) return req;
    return { ...req, evidenceStart: r.start, evidenceEnd: r.end };
  });
}

export interface SourceSegment extends EvidenceRange {
  text: string;
  /** Requirements whose quote covers this piece of text. */
  reqIds: string[];
  /** The most important status among them: unclear, then missing, then confirmed. */
  status: RequirementStatus | null;
}

const STATUS_WEIGHT: Record<RequirementStatus, number> = { unclear: 3, missing: 2, confirmed: 1 };

/** Splits the source into runs of text, each tagged with the requirements quoting it. */
export function segmentSource(source: string, located: LocatedRequirement[]): SourceSegment[] {
  const cuts = new Set<number>([0, source.length]);
  for (const r of located) {
    cuts.add(Math.max(0, Math.min(source.length, r.start)));
    cuts.add(Math.max(0, Math.min(source.length, r.end)));
  }
  const points = [...cuts].sort((a, b) => a - b);
  const segments: SourceSegment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    if (end <= start) continue;
    const covering = located.filter((r) => r.start < end && start < r.end);
    let status: RequirementStatus | null = null;
    for (const r of covering) {
      if (!status || STATUS_WEIGHT[r.status] > STATUS_WEIGHT[status]) status = r.status;
    }
    segments.push({ start, end, text: source.slice(start, end), reqIds: covering.map((r) => r.id), status });
  }
  return segments;
}

/**
 * Sentences of the client's message that no requirement quotes. These are the places a
 * reviewer should check for something the analysis missed. Very short fragments are ignored.
 */
export function findUncoveredSentences(source: string, located: EvidenceRange[], minWords = 4): EvidenceRange[] {
  const out: EvidenceRange[] = [];
  const re = /[^.!?\n]+[.!?]*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    const raw = m[0];
    const lead = raw.length - raw.trimStart().length;
    const text = raw.trim();
    if (text.split(/\s+/).filter(Boolean).length < minWords) continue;
    const range = { start: m.index + lead, end: m.index + lead + text.length };
    if (!located.some((r) => overlaps(r, range))) out.push(range);
  }
  return out;
}
