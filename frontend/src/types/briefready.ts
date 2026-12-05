export type Category =
  | "Deliverables"
  | "Features"
  | "Constraints"
  | "Timeline"
  | "Responsibilities"
  | "Definition of Done";

export type AuditStatus = "Confirmed" | "Unclear" | "Missing";
export type ChecklistStatus = "Confirmed" | "To be confirmed";
export type QuestionPriority = "P1" | "P2" | "P3";
export type AnalysisMode = "llm_verified" | "deterministic_fallback";

export interface VagueTerm {
  term: string;
  start: number;
  end: number;
  why_risky: string;
}

export interface QuoteSpan {
  start: number;
  end: number;
}

export interface AuditItem {
  id: string;
  category: Category;
  status: AuditStatus;
  summary: string;
  source_quote: string | null;
  quote_span: QuoteSpan;
  quote_verified: boolean;
  risk_note: string;
}

export interface DraftBrief {
  project_summary: string;
  deliverables: string[];
  confirmed_features: string[];
  constraints: string;
  timeline: string;
  responsibilities: string;
  definition_of_done: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  status: ChecklistStatus;
  checked: boolean;
}

export interface ClientQuestion {
  id: string;
  priority: QuestionPriority;
  category: string;
  question: string;
  linked_audit_id: string | null;
}

export interface AnalyzeResponse {
  mode: AnalysisMode;
  processing_ms: number;
  original_text: string;
  vague_terms: VagueTerm[];
  audit_items: AuditItem[];
  draft_brief: DraftBrief;
  checklist: ChecklistItem[];
  client_questions: ClientQuestion[];
}

export interface EditableWorkspaceState {
  draft_brief: DraftBrief;
  checklist: ChecklistItem[];
  client_questions: ClientQuestion[];
}

export type ActiveHighlight =
  | { kind: "audit"; id: string; nonce: number }
  | { kind: "vague"; start: number; end: number; nonce: number }
  | null;
