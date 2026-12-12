import type {
  AnalyzeReplyResponse,
  AnalyzeResponse,
  EditableWorkspaceState,
  ProjectType,
} from "../types/briefready";
import { hashRequestText } from "./spans";

const LAST_ANALYSIS_KEY = "briefready.last_analysis.v1";
const DRAFT_PREFIX = "briefready.draft.v1.";
const PROJECT_TYPE_KEY = "briefready.project_type.v1";
export const SKIP_INTRO_KEY = "briefready_skip_intro";

export function loadSkipIntro(): boolean {
  try {
    return localStorage.getItem(SKIP_INTRO_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveSkipIntro(skip: boolean): void {
  try {
    if (skip) {
      localStorage.setItem(SKIP_INTRO_KEY, "1");
    } else {
      localStorage.removeItem(SKIP_INTRO_KEY);
    }
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}

const VALID_PROJECT_TYPES: ReadonlySet<ProjectType> = new Set([
  "auto",
  "web_app",
  "marketing_website",
  "mobile_app",
  "internal_tool",
  "design_branding",
]);

export function loadProjectType(): ProjectType {
  try {
    const raw = localStorage.getItem(PROJECT_TYPE_KEY);
    if (raw && VALID_PROJECT_TYPES.has(raw as ProjectType)) {
      return raw as ProjectType;
    }
    return "auto";
  } catch {
    return "auto";
  }
}

export function saveProjectType(projectType: ProjectType): void {
  try {
    localStorage.setItem(PROJECT_TYPE_KEY, projectType);
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}

export function draftStorageKey(originalText: string): string {
  return `${DRAFT_PREFIX}${hashRequestText(originalText)}`;
}

export function toEditableState(
  response: AnalyzeResponse | AnalyzeReplyResponse
): EditableWorkspaceState {
  return {
    draft_brief: {
      ...response.draft_brief,
      deliverables: [...response.draft_brief.deliverables],
      confirmed_features: [...response.draft_brief.confirmed_features],
    },
    checklist: response.checklist.map((item) => ({ ...item })),
    client_questions: response.client_questions.map((q) => ({
      ...q,
      resolved_span: q.resolved_span ? [...q.resolved_span] as [number, number] : q.resolved_span,
    })),
    conflict_choices: {},
  };
}

export function loadLastAnalysis(): AnalyzeResponse | AnalyzeReplyResponse | null {
  try {
    const raw = localStorage.getItem(LAST_ANALYSIS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<
      AnalyzeResponse | AnalyzeReplyResponse
    > | null;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.original_text !== "string" ||
      !Array.isArray(parsed.audit_items) ||
      !parsed.draft_brief ||
      !Array.isArray(parsed.checklist) ||
      !Array.isArray(parsed.client_questions) ||
      !parsed.risk_assessment ||
      typeof parsed.risk_assessment.overall_score !== "number"
    ) {
      // Clear legacy/incomplete cached sessions from older builds cleanly
      localStorage.removeItem(LAST_ANALYSIS_KEY);
      return null;
    }
    return parsed as AnalyzeResponse | AnalyzeReplyResponse;
  } catch {
    return null;
  }
}

export function saveLastAnalysis(
  analysis: AnalyzeResponse | AnalyzeReplyResponse | null
): void {
  try {
    if (!analysis) {
      localStorage.removeItem(LAST_ANALYSIS_KEY);
      return;
    }
    localStorage.setItem(LAST_ANALYSIS_KEY, JSON.stringify(analysis));
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}

export function loadDraftEdits(originalText: string): EditableWorkspaceState | null {
  try {
    const key = draftStorageKey(originalText);
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<EditableWorkspaceState> | null;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.draft_brief ||
      typeof parsed.draft_brief !== "object" ||
      typeof parsed.draft_brief.project_summary !== "string" ||
      !Array.isArray(parsed.draft_brief.deliverables) ||
      !Array.isArray(parsed.draft_brief.confirmed_features) ||
      typeof parsed.draft_brief.constraints !== "string" ||
      typeof parsed.draft_brief.timeline !== "string" ||
      typeof parsed.draft_brief.responsibilities !== "string" ||
      typeof parsed.draft_brief.definition_of_done !== "string" ||
      !Array.isArray(parsed.checklist) ||
      !Array.isArray(parsed.client_questions)
    ) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed as EditableWorkspaceState;
  } catch {
    return null;
  }
}

export function saveDraftEdits(
  originalText: string,
  state: EditableWorkspaceState
): void {
  try {
    localStorage.setItem(draftStorageKey(originalText), JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}

export function clearDraftEdits(originalText: string): void {
  try {
    localStorage.removeItem(draftStorageKey(originalText));
  } catch {
    // Ignore storage errors
  }
}
