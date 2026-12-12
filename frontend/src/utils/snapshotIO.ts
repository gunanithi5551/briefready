import type {
  AnalyzeReplyResponse,
  AnalyzeResponse,
  ConflictChoice,
  EditableWorkspaceState,
  EvolutionDiffItem,
  ProjectType,
  RiskAssessment,
} from "../types/briefready";
import { DEFAULT_RISK_ASSESSMENT, deriveProjectSlug } from "./exportSignOffPdf";

export interface BriefReadySnapshotV1 {
  schema_version: "1.0";
  exported_at: string;
  project_type: ProjectType;
  original_request: string;
  client_reply: string | null;
  analysis_data: AnalyzeResponse | AnalyzeReplyResponse;
  evolution_diff: EvolutionDiffItem[];
  risk_assessment: RiskAssessment;
  manual_edits: EditableWorkspaceState;
}

export type SnapshotValidationResult =
  | { ok: true; snapshot: BriefReadySnapshotV1 }
  | { ok: false; error: string };

const VALID_PROJECT_TYPES = new Set<string>([
  "auto",
  "web_app",
  "marketing_website",
  "mobile_app",
  "internal_tool",
  "design_branding",
]);

const VALID_MODES = new Set<string>(["llm_verified", "deterministic_fallback"]);
const VALID_RISK_LEVELS = new Set<string>([
  "Low",
  "Moderate",
  "High",
  "Critical",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

function isValidDraftBrief(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.project_summary === "string" &&
    isStringArray(value.deliverables) &&
    isStringArray(value.confirmed_features) &&
    typeof value.constraints === "string" &&
    typeof value.timeline === "string" &&
    typeof value.responsibilities === "string" &&
    typeof value.definition_of_done === "string"
  );
}

function isValidChecklist(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  return value.every(
    (item) =>
      isRecord(item) &&
      typeof item.id === "string" &&
      typeof item.text === "string" &&
      (item.status === "Confirmed" || item.status === "To be confirmed") &&
      typeof item.checked === "boolean"
  );
}

function isValidQuestions(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  return value.every(
    (item) =>
      isRecord(item) &&
      typeof item.id === "string" &&
      (item.priority === "P1" ||
        item.priority === "P2" ||
        item.priority === "P3") &&
      typeof item.category === "string" &&
      typeof item.question === "string"
  );
}

function isValidRiskAssessment(value: unknown): value is RiskAssessment {
  if (!isRecord(value)) return false;
  if (
    typeof value.overall_score !== "number" ||
    !Number.isFinite(value.overall_score) ||
    value.overall_score < 0 ||
    value.overall_score > 100
  ) {
    return false;
  }
  if (
    value.previous_score !== undefined &&
    value.previous_score !== null &&
    typeof value.previous_score !== "number"
  ) {
    return false;
  }
  if (
    typeof value.risk_level !== "string" ||
    !VALID_RISK_LEVELS.has(value.risk_level)
  ) {
    return false;
  }
  if (!isRecord(value.category_scores)) return false;
  if (!Array.isArray(value.contradictions)) return false;
  return true;
}

function isValidManualEdits(value: unknown): value is EditableWorkspaceState {
  if (!isRecord(value)) return false;
  if (
    !isValidDraftBrief(value.draft_brief) ||
    !isValidChecklist(value.checklist) ||
    !isValidQuestions(value.client_questions)
  ) {
    return false;
  }
  if (value.conflict_choices !== undefined) {
    if (!isRecord(value.conflict_choices)) return false;
    for (const v of Object.values(value.conflict_choices)) {
      if (v !== "msg1" && v !== "msg2") return false;
    }
  }
  return true;
}

export function buildSnapshot(params: {
  analysis: AnalyzeResponse | AnalyzeReplyResponse;
  editable: EditableWorkspaceState;
  projectType: ProjectType;
  exportedAt?: string;
}): BriefReadySnapshotV1 {
  const { analysis, editable, projectType, exportedAt } = params;
  const clientReply =
    "client_reply" in analysis && typeof analysis.client_reply === "string"
      ? analysis.client_reply
      : null;
  const evolutionDiff =
    "evolution_diff" in analysis && Array.isArray(analysis.evolution_diff)
      ? analysis.evolution_diff
      : [];

  return {
    schema_version: "1.0",
    exported_at: exportedAt ?? new Date().toISOString(),
    project_type: projectType,
    original_request: analysis.original_text,
    client_reply: clientReply,
    analysis_data: analysis,
    evolution_diff: evolutionDiff,
    risk_assessment: analysis.risk_assessment ?? DEFAULT_RISK_ASSESSMENT,
    manual_edits: {
      draft_brief: {
        ...editable.draft_brief,
        deliverables: [...editable.draft_brief.deliverables],
        confirmed_features: [...editable.draft_brief.confirmed_features],
      },
      checklist: editable.checklist.map((item) => ({ ...item })),
      client_questions: editable.client_questions.map((q) => ({
        ...q,
        resolved_span: q.resolved_span
          ? ([...q.resolved_span] as [number, number])
          : q.resolved_span,
      })),
      conflict_choices: { ...(editable.conflict_choices ?? {}) } as Record<
        string,
        ConflictChoice
      >,
    },
  };
}

export function triggerSnapshotDownload(
  snapshot: BriefReadySnapshotV1
): string {
  const slug = deriveProjectSlug(
    snapshot.manual_edits.draft_brief.project_summary,
    snapshot.manual_edits.draft_brief.deliverables
  );
  const filename = `briefready-snapshot-${slug}.briefready.json`;
  const content = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return filename;
}

export function parseAndValidateSnapshot(
  rawJson: string
): SnapshotValidationResult {
  if (!rawJson || !rawJson.trim()) {
    return {
      ok: false,
      error: "Snapshot file is empty. Select a valid .briefready.json file.",
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error:
        "Invalid JSON file: could not parse snapshot. Your current workspace was left unchanged.",
    };
  }

  if (!isRecord(parsed)) {
    return {
      ok: false,
      error:
        "Invalid snapshot format: expected a JSON object matching BriefReady schema v1.0.",
    };
  }

  if (parsed.schema_version !== "1.0") {
    return {
      ok: false,
      error: `Unsupported or missing schema_version (${String(
        parsed.schema_version ?? "none"
      )}). Expected "1.0".`,
    };
  }

  if (
    typeof parsed.project_type !== "string" ||
    !VALID_PROJECT_TYPES.has(parsed.project_type)
  ) {
    return {
      ok: false,
      error: "Invalid snapshot: unrecognized or missing project_type.",
    };
  }

  if (
    typeof parsed.original_request !== "string" ||
    !parsed.original_request.trim() ||
    Array.from(parsed.original_request).length > 15000
  ) {
    return {
      ok: false,
      error:
        "Invalid snapshot: original_request must be 1 to 15,000 non-whitespace characters.",
    };
  }

  if (
    parsed.client_reply !== null &&
    (typeof parsed.client_reply !== "string" ||
      Array.from(parsed.client_reply).length > 15000)
  ) {
    return {
      ok: false,
      error: "Invalid snapshot: client_reply must be null or <= 15,000 characters.",
    };
  }

  const analysisData = parsed.analysis_data;
  if (
    !isRecord(analysisData) ||
    typeof analysisData.mode !== "string" ||
    !VALID_MODES.has(analysisData.mode) ||
    typeof analysisData.original_text !== "string" ||
    !Array.isArray(analysisData.vague_terms) ||
    !Array.isArray(analysisData.audit_items) ||
    !isValidDraftBrief(analysisData.draft_brief) ||
    !isValidChecklist(analysisData.checklist) ||
    !isValidQuestions(analysisData.client_questions)
  ) {
    return {
      ok: false,
      error:
        "Invalid snapshot: missing or malformed BriefReady analysis_data payload.",
    };
  }

  if (!Array.isArray(parsed.evolution_diff)) {
    return {
      ok: false,
      error: "Invalid snapshot: evolution_diff must be an array.",
    };
  }

  if (!isValidRiskAssessment(parsed.risk_assessment)) {
    return {
      ok: false,
      error: "Invalid snapshot: missing or invalid risk_assessment payload.",
    };
  }

  if (!isValidManualEdits(parsed.manual_edits)) {
    return {
      ok: false,
      error: "Invalid snapshot: missing or corrupted manual_edits payload.",
    };
  }

  return {
    ok: true,
    snapshot: parsed as unknown as BriefReadySnapshotV1,
  };
}
