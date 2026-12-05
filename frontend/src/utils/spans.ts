import type { AuditItem, VagueTerm } from "../types/briefready";

export interface TextSegment {
  key: string;
  start: number;
  end: number;
  text: string;
  confirmedAuditIds: string[];
  unclearAuditIds: string[];
  vagueTerms: VagueTerm[];
}

export function buildTextSegments(
  originalText: string,
  auditItems: AuditItem[],
  vagueTerms: VagueTerm[]
): TextSegment[] {
  // Slice by Unicode code points (Array.from) to match Python str indexing when emojis/non-BMP chars appear.
  const codePoints = Array.from(originalText);
  const len = codePoints.length;
  if (len === 0) return [];

  const verifiedQuotes = auditItems.filter(
    (item) =>
      item.quote_verified &&
      item.source_quote !== null &&
      item.quote_span.end > item.quote_span.start &&
      item.quote_span.start >= 0 &&
      item.quote_span.end <= len
  );

  const validVague = vagueTerms.filter(
    (v) => v.end > v.start && v.start >= 0 && v.end <= len
  );

  const boundarySet = new Set<number>([0, len]);
  for (const item of verifiedQuotes) {
    boundarySet.add(item.quote_span.start);
    boundarySet.add(item.quote_span.end);
  }
  for (const v of validVague) {
    boundarySet.add(v.start);
    boundarySet.add(v.end);
  }

  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);
  const segments: TextSegment[] = [];

  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    if (end <= start) continue;

    const coveringAudits = verifiedQuotes.filter(
      (item) => item.quote_span.start <= start && item.quote_span.end >= end
    );
    const coveringVague = validVague.filter(
      (v) => v.start <= start && v.end >= end
    );

    segments.push({
      key: `${start}-${end}`,
      start,
      end,
      text: codePoints.slice(start, end).join(""),
      confirmedAuditIds: coveringAudits
        .filter((a) => a.status === "Confirmed")
        .map((a) => a.id),
      unclearAuditIds: coveringAudits
        .filter((a) => a.status === "Unclear")
        .map((a) => a.id),
      vagueTerms: coveringVague,
    });
  }

  return segments;
}

export function hashRequestText(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
