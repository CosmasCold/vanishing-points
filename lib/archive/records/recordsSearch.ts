import type { ArchiveRecord, RecordCategoryId } from "./recordSchema";
import { normalizeReference } from "./recordSchema";

/**
 * A.R.I.S. retrieval.
 *
 * Real search over the real index: tokens are matched against designations,
 * titles, summaries, document bodies and register keywords, while identifiers
 * are resolved exactly first. Filters compose with the query and with nothing
 * else, so an empty query with a category is a genuine shelf listing.
 */

export interface RecordQuery {
  text: string;
  field: "all" | "identifier";
  categoryId: RecordCategoryId | null;
  caseId: string | null;
  dateFrom: string;
  dateTo: string;
}

export const EMPTY_RECORD_QUERY: RecordQuery = {
  text: "",
  field: "all",
  categoryId: null,
  caseId: null,
  dateFrom: "",
  dateTo: "",
};

export interface RecordHit {
  record: ArchiveRecord;
  score: number;
  identifierMatch: boolean;
  terms: readonly string[];
}

export interface RecordSearchOutcome {
  hits: readonly RecordHit[];
  /** Query text looked like a designation, so absence is reported as such. */
  identifierLookup: boolean;
  terms: readonly string[];
  /** Number of records after filtering but before scoring (for "n holen" copy). */
  considered: number;
}

const HAYSTACK_CACHE = new WeakMap<ArchiveRecord, string>();

function haystack(record: ArchiveRecord): string {
  const cached = HAYSTACK_CACHE.get(record);
  if (cached) return cached;
  const body = record.sections
    .map((section) => [section.heading ?? "", section.body, ...(section.fields ?? []).flat()].join(" "))
    .join(" ");
  const value = [
    record.designation,
    record.title,
    record.summary,
    record.typeLabel,
    record.author ?? "",
    record.date ?? "",
    body,
    record.keywords.join(" "),
    record.references.join(" "),
  ]
    .join(" \n ")
    .toLowerCase();
  HAYSTACK_CACHE.set(record, value);
  return value;
}

export function queryTerms(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[\s,]+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 0)
    .slice(0, 8);
}

function looksLikeDesignation(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 3) return false;
  if (!/^[A-Za-z0-9][A-Za-z0-9\-_/.\s]*$/.test(trimmed)) return false;
  // At least one digit or two separators, e.g. VP-001-001, SUR-CARREL-7B, PHO-02.
  return /[0-9]/.test(trimmed) && /[-_/]/.test(trimmed);
}

function scoreRecord(record: ArchiveRecord, terms: readonly string[], rawText: string): { score: number; identifierMatch: boolean } {
  const designation = record.designation.toUpperCase();
  const normalizedQuery = normalizeReference(rawText);
  if (normalizedQuery && designation === normalizedQuery) {
    return { score: 10_000, identifierMatch: true };
  }
  const partialIdentifier = normalizedQuery.length >= 3 && designation.includes(normalizedQuery);
  const title = record.title.toLowerCase();
  const summary = record.summary.toLowerCase();
  const text = haystack(record);

  let score = partialIdentifier ? 420 : 0;
  for (const term of terms) {
    if (!text.includes(term)) return { score: 0, identifierMatch: false };
    let termScore = 4;
    if (title.startsWith(term)) termScore = 90;
    else if (title.includes(term)) termScore = 60;
    else if (summary.includes(term)) termScore = 26;
    else if (record.keywords.some((keyword) => keyword.toLowerCase().includes(term))) termScore = 12;
    if (designation.toLowerCase().includes(term)) termScore += 40;
    score += termScore;
  }
  if (record.category === "expedition" || record.category === "incident") score += 2;
  return { score, identifierMatch: partialIdentifier };
}

export function searchRecords(records: readonly ArchiveRecord[], query: RecordQuery): RecordSearchOutcome {
  const rawText = query.text.trim();
  const terms = queryTerms(rawText);
  const identifierLookup = query.field === "identifier" || looksLikeDesignation(rawText);

  const filtered = records.filter((record) => {
    if (query.categoryId && record.category !== query.categoryId) return false;
    if (query.caseId) {
      if (record.caseId !== query.caseId && !record.relatedCaseIds.includes(query.caseId)) return false;
    }
    if (query.dateFrom || query.dateTo) {
      if (!record.date) return false;
      if (query.dateFrom && record.date < query.dateFrom) return false;
      if (query.dateTo && record.date > query.dateTo) return false;
    }
    return true;
  });

  const scored: RecordHit[] = [];
  if (!rawText) {
    for (const record of filtered) {
      scored.push({ record, score: 0, identifierMatch: false, terms });
    }
  } else if (query.field === "identifier") {
    const normalizedQuery = normalizeReference(rawText);
    for (const record of filtered) {
      const designation = record.designation.toUpperCase();
      if (!designation.includes(normalizedQuery)) continue;
      const exact = designation === normalizedQuery;
      scored.push({ record, score: exact ? 10_000 : 400, identifierMatch: true, terms });
    }
  } else {
    for (const record of filtered) {
      const result = scoreRecord(record, terms, rawText);
      if (result.score <= 0) continue;
      scored.push({ record, score: result.score, identifierMatch: result.identifierMatch, terms });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.record.date && b.record.date && a.record.date !== b.record.date) return a.record.date < b.record.date ? 1 : -1;
    if (a.record.date && !b.record.date) return -1;
    if (!a.record.date && b.record.date) return 1;
    return a.record.id.localeCompare(b.record.id);
  });

  return {
    hits: scored.slice(0, 60),
    identifierLookup,
    terms,
    considered: filtered.length,
  };
}

export interface HighlightSegment {
  text: string;
  hit: boolean;
}

/** Splits display text into hit/non-hit segments for restrained emphasis. */
export function splitHighlights(text: string, terms: readonly string[]): HighlightSegment[] {
  if (!terms.length || !text) return [{ text, hit: false }];
  const lower = text.toLowerCase();
  const ranges: [number, number][] = [];
  for (const term of terms) {
    if (!term) continue;
    let index = lower.indexOf(term);
    while (index !== -1 && ranges.length < 24) {
      ranges.push([index, index + term.length]);
      index = lower.indexOf(term, index + term.length);
    }
  }
  if (!ranges.length) return [{ text, hit: false }];
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([range[0], range[1]]);
  }
  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) segments.push({ text: text.slice(cursor, start), hit: false });
    segments.push({ text: text.slice(start, end), hit: true });
    cursor = end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), hit: false });
  return segments;
}

/** Trims a summary to an excerpt that contains the first matched term. */
export function excerpt(text: string, terms: readonly string[], limit = 148): string {
  if (text.length <= limit) return text;
  const lower = text.toLowerCase();
  let index = -1;
  for (const term of terms) {
    const found = lower.indexOf(term);
    if (found !== -1 && (index === -1 || found < index)) index = found;
  }
  if (index === -1) return `${text.slice(0, limit).trimEnd()}…`;
  const start = Math.max(0, index - Math.floor(limit * 0.35));
  const end = Math.min(text.length, start + limit);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trimEnd()}${end < text.length ? "…" : ""}`;
}
