import type {
  AuditItem,
  ClientQuestion,
  EvolutionDiffItem,
  VagueTerm,
} from "../types/briefready";

export interface TextSegment {
  key: string;
  start: number;
  end: number;
  text: string;
  confirmedAuditIds: string[];
  unclearAuditIds: string[];
  conflictAuditIds: string[];
  vagueTerms: VagueTerm[];
  resolvedQuestionIds?: string[];
  diffIds?: string[];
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

  // Msg 1 quotes: items from Msg 1, plus conflict_details.msg1_span for Conflict items
  const msg1Quotes: Array<{
    id: string;
    status: AuditItem["status"];
    start: number;
    end: number;
  }> = [];

  for (const item of auditItems) {
    if (item.status === "Conflict" && item.conflict_details) {
      const { start, end } = item.conflict_details.msg1_span;
      if (end > start && start >= 0 && end <= len) {
        msg1Quotes.push({ id: item.id, status: "Conflict", start, end });
      }
      continue;
    }
    if (item.source_message === 2) continue;
    if (
      item.quote_verified &&
      item.source_quote !== null &&
      item.quote_span.end > item.quote_span.start &&
      item.quote_span.start >= 0 &&
      item.quote_span.end <= len
    ) {
      msg1Quotes.push({
        id: item.id,
        status: item.status,
        start: item.quote_span.start,
        end: item.quote_span.end,
      });
    }
  }

  const validVague = vagueTerms.filter(
    (v) => v.end > v.start && v.start >= 0 && v.end <= len
  );

  const boundarySet = new Set<number>([0, len]);
  for (const q of msg1Quotes) {
    boundarySet.add(q.start);
    boundarySet.add(q.end);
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

    const coveringAudits = msg1Quotes.filter(
      (q) => q.start <= start && q.end >= end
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
      conflictAuditIds: coveringAudits
        .filter((a) => a.status === "Conflict")
        .map((a) => a.id),
      vagueTerms: coveringVague,
    });
  }

  return segments;
}

export function buildReplySegments(
  replyText: string,
  auditItems: AuditItem[],
  evolutionDiff: EvolutionDiffItem[],
  clientQuestions: ClientQuestion[]
): TextSegment[] {
  const codePoints = Array.from(replyText);
  const len = codePoints.length;
  if (len === 0) return [];

  const replyQuotes: Array<{
    id: string;
    status: AuditItem["status"];
    start: number;
    end: number;
  }> = [];

  for (const item of auditItems) {
    if (item.status === "Conflict" && item.conflict_details) {
      const { start, end } = item.conflict_details.msg2_span;
      if (end > start && start >= 0 && end <= len) {
        replyQuotes.push({ id: item.id, status: "Conflict", start, end });
      }
      continue;
    }
    if (
      item.source_message === 2 &&
      item.quote_verified &&
      item.source_quote !== null &&
      item.quote_span.end > item.quote_span.start &&
      item.quote_span.start >= 0 &&
      item.quote_span.end <= len
    ) {
      replyQuotes.push({
        id: item.id,
        status: item.status,
        start: item.quote_span.start,
        end: item.quote_span.end,
      });
    }
  }

  const validDiffs = evolutionDiff.filter(
    (d) =>
      d.quote_span &&
      d.quote_span.end > d.quote_span.start &&
      d.quote_span.start >= 0 &&
      d.quote_span.end <= len
  );

  const validResolvedQuestions = clientQuestions.filter(
    (q) =>
      q.resolved &&
      q.resolved_span &&
      q.resolved_span.length === 2 &&
      q.resolved_span[1] > q.resolved_span[0] &&
      q.resolved_span[0] >= 0 &&
      q.resolved_span[1] <= len
  );

  const boundarySet = new Set<number>([0, len]);
  for (const q of replyQuotes) {
    boundarySet.add(q.start);
    boundarySet.add(q.end);
  }
  for (const d of validDiffs) {
    boundarySet.add(d.quote_span.start);
    boundarySet.add(d.quote_span.end);
  }
  for (const q of validResolvedQuestions) {
    boundarySet.add(q.resolved_span![0]);
    boundarySet.add(q.resolved_span![1]);
  }

  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);
  const segments: TextSegment[] = [];

  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    if (end <= start) continue;

    const coveringAudits = replyQuotes.filter(
      (q) => q.start <= start && q.end >= end
    );
    const coveringDiffs = validDiffs.filter(
      (d) => d.quote_span.start <= start && d.quote_span.end >= end
    );
    const coveringQuestions = validResolvedQuestions.filter(
      (q) => q.resolved_span![0] <= start && q.resolved_span![1] >= end
    );

    const isConflict =
      coveringAudits.some((a) => a.status === "Conflict") ||
      coveringDiffs.some((d) => d.change_type === "conflict");
    const isConfirmed =
      coveringAudits.some((a) => a.status === "Confirmed") ||
      coveringDiffs.some((d) => d.change_type !== "conflict") ||
      coveringQuestions.length > 0;

    segments.push({
      key: `msg2-${start}-${end}`,
      start,
      end,
      text: codePoints.slice(start, end).join(""),
      confirmedAuditIds: isConfirmed
        ? coveringAudits.filter((a) => a.status === "Confirmed").map((a) => a.id)
        : [],
      unclearAuditIds: coveringAudits
        .filter((a) => a.status === "Unclear")
        .map((a) => a.id),
      conflictAuditIds: isConflict
        ? coveringAudits.filter((a) => a.status === "Conflict").map((a) => a.id)
        : [],
      vagueTerms: [],
      resolvedQuestionIds: coveringQuestions.map((q) => q.id),
      diffIds: coveringDiffs.map((d) => d.id),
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
