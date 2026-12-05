import type { AnalyzeResponse, EditableWorkspaceState } from "../types/briefready";
import { hashRequestText } from "./spans";

const LAST_ANALYSIS_KEY = "briefready.last_analysis.v1";
const DRAFT_PREFIX = "briefready.draft.v1.";

export function draftStorageKey(originalText: string): string {
  return `${DRAFT_PREFIX}${hashRequestText(originalText)}`;
}

export function toEditableState(response: AnalyzeResponse): EditableWorkspaceState {
  return {
    draft_brief: {
      ...response.draft_brief,
      deliverables: [...response.draft_brief.deliverables],
      confirmed_features: [...response.draft_brief.confirmed_features],
    },
    checklist: response.checklist.map((item) => ({ ...item })),
    client_questions: response.client_questions.map((q) => ({ ...q })),
  };
}

export function loadLastAnalysis(): AnalyzeResponse | null {
  try {
    const raw = localStorage.getItem(LAST_ANALYSIS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AnalyzeResponse;
  } catch {
    return null;
  }
}

export function saveLastAnalysis(analysis: AnalyzeResponse | null): void {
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
    const raw = localStorage.getItem(draftStorageKey(originalText));
    if (!raw) return null;
    return JSON.parse(raw) as EditableWorkspaceState;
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
