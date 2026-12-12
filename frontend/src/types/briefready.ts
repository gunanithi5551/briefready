export type Category =
  | "Deliverables"
  | "Features"
  | "Constraints"
  | "Timeline"
  | "Responsibilities"
  | "Definition of Done";

export type AuditStatus = "Confirmed" | "Unclear" | "Missing" | "Conflict";
export type ChecklistStatus = "Confirmed" | "To be confirmed";
export type QuestionPriority = "P1" | "P2" | "P3";
export type AnalysisMode = "llm_verified" | "deterministic_fallback";
export type EvolutionChangeType = "resolved" | "updated" | "conflict" | "added";
export type ConflictChoice = "msg1" | "msg2";
export type ProjectType =
  | "auto"
  | "web_app"
  | "marketing_website"
  | "mobile_app"
  | "internal_tool"
  | "design_branding";
export type RiskLevel = "Low" | "Moderate" | "High" | "Critical";
export type ContradictionSeverity = "high" | "medium";
export type ContradictionSource = "deterministic_rule" | "llm_verified";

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

export interface ConflictDetails {
  msg1_quote: string;
  msg1_span: QuoteSpan;
  msg2_quote: string;
  msg2_span: QuoteSpan;
  summary: string;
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
  source_message?: 1 | 2;
  conflict_details?: ConflictDetails | null;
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
  resolved?: boolean;
  resolved_by_quote?: string | null;
  resolved_span?: [number, number] | null;
}

export interface EvolutionDiffItem {
  id: string;
  field: string;
  category: string;
  previous_value: string | null;
  new_value: string | null;
  change_type: EvolutionChangeType;
  source_message: 2;
  source_quote: string | null;
  quote_span: QuoteSpan;
}

export interface EvolutionSummary {
  resolved_count: number;
  conflict_count: number;
  answered_questions_count: number;
  added_count: number;
}

export interface ScopeContradiction {
  id: string;
  severity: ContradictionSeverity;
  source: ContradictionSource;
  title: string;
  explanation: string;
  quote_a: string | null;
  span_a: [number, number] | null;
  source_message_a: 1 | 2;
  quote_b: string | null;
  span_b: [number, number] | null;
  source_message_b: 1 | 2;
  recommended_resolution: string;
}

export interface RiskAssessment {
  overall_score: number;
  previous_score: number | null;
  risk_level: RiskLevel;
  category_scores: Record<Category, number>;
  contradictions: ScopeContradiction[];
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
  active_project_type: string;
  profile_blind_spots_checked: string[];
  risk_assessment: RiskAssessment;
}

export interface AnalyzeReplyResponse extends AnalyzeResponse {
  client_reply: string;
  evolution_diff: EvolutionDiffItem[];
  evolution_summary: EvolutionSummary;
}

export interface EditableWorkspaceState {
  draft_brief: DraftBrief;
  checklist: ChecklistItem[];
  client_questions: ClientQuestion[];
  conflict_choices?: Record<string, ConflictChoice>;
}

export type ActiveHighlight =
  | { kind: "audit"; id: string; message?: 1 | 2; nonce: number }
  | { kind: "vague"; start: number; end: number; message?: 1 | 2; nonce: number }
  | {
      kind: "span";
      start: number;
      end: number;
      message: 1 | 2;
      variant?: "emerald" | "amber" | "rose";
      nonce: number;
    }
  | null;
