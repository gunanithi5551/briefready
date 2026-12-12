"""Pydantic v2 request, response, and internal LLM extraction schemas for BriefReady."""

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

CategoryType = Literal[
    "Deliverables",
    "Features",
    "Constraints",
    "Timeline",
    "Responsibilities",
    "Definition of Done",
]

CORE_CATEGORIES: tuple[CategoryType, ...] = (
    "Deliverables",
    "Features",
    "Constraints",
    "Timeline",
    "Responsibilities",
    "Definition of Done",
)

AuditStatusType = Literal["Confirmed", "Unclear", "Missing"]
ReplyAuditStatusType = Literal["Confirmed", "Unclear", "Missing", "Conflict"]
ChecklistStatusType = Literal["Confirmed", "To be confirmed"]
QuestionPriorityType = Literal["P1", "P2", "P3"]
ModeType = Literal["llm_verified", "deterministic_fallback"]
EvolutionChangeType = Literal["resolved", "updated", "conflict", "added"]
ProjectType = Literal[
    "auto",
    "web_app",
    "marketing_website",
    "mobile_app",
    "internal_tool",
    "design_branding",
]
RiskLevelType = Literal["Low", "Moderate", "High", "Critical"]
ContradictionSeverityType = Literal["high", "medium"]
ContradictionSourceType = Literal["deterministic_rule", "llm_verified"]

TO_BE_CONFIRMED = "To be confirmed"


class HealthResponse(BaseModel):
    """Health check response payload."""

    status: Literal["ok"] = "ok"
    llm_configured: bool
    model: str


class AnalyzeRequest(BaseModel):
    """Input payload for POST /api/analyze."""

    model_config = ConfigDict(str_strip_whitespace=False)

    raw_request: str = Field(
        ...,
        description="Raw client email or chat message (1 to 15,000 characters).",
    )
    project_type: ProjectType = Field(
        default="auto",
        description="Optional project-type template for domain blind-spot auditing and risk weighting.",
    )

    @field_validator("raw_request")
    @classmethod
    def validate_raw_request(cls, value: str) -> str:
        """Ensure raw_request is non-empty after whitespace check without mutating character indices."""
        if not value or not value.strip():
            raise ValueError("raw_request must not be empty or whitespace-only.")
        if len(value) > 15000:
            raise ValueError("raw_request must not exceed 15,000 characters.")
        return value


class VagueTerm(BaseModel):
    """A subjective or ambiguous term detected in original_text with exact slice offsets."""

    term: str
    start: int = Field(..., ge=0)
    end: int = Field(..., ge=0)
    why_risky: str


class QuoteSpan(BaseModel):
    """Character index span [start, end) inside original_text."""

    start: int = Field(default=0, ge=0)
    end: int = Field(default=0, ge=0)


class ConflictDetails(BaseModel):
    """Evidence pair showing a direct contradiction between Msg 1 and Msg 2."""

    msg1_quote: str
    msg1_span: QuoteSpan
    msg2_quote: str
    msg2_span: QuoteSpan
    summary: str


class AuditItem(BaseModel):
    """Single audited scope finding backed by verbatim quote verification."""

    id: str
    category: CategoryType
    status: ReplyAuditStatusType
    summary: str
    source_quote: Optional[str] = None
    quote_span: QuoteSpan = Field(default_factory=QuoteSpan)
    quote_verified: bool
    risk_note: str
    source_message: Literal[1, 2] = 1
    conflict_details: Optional[ConflictDetails] = None


class DraftBrief(BaseModel):
    """Inline-editable draft project brief strictly locked against unverified claims."""

    project_summary: str
    deliverables: list[str]
    confirmed_features: list[str]
    constraints: str
    timeline: str
    responsibilities: str
    definition_of_done: str


class ChecklistItem(BaseModel):
    """Deliverable or verification action item for the freelancer checklist."""

    id: str
    text: str
    status: ChecklistStatusType
    checked: bool = False


class ClientQuestion(BaseModel):
    """Prioritized clarification question linked back to an audit finding."""

    id: str
    priority: QuestionPriorityType
    category: str
    question: str
    linked_audit_id: Optional[str] = None
    resolved: bool = False
    resolved_by_quote: Optional[str] = None
    resolved_span: Optional[list[int]] = None


class ScopeContradiction(BaseModel):
    """Detected scope contradiction or risky trade-off backed by verified spans when quoted."""

    id: str
    severity: ContradictionSeverityType
    source: ContradictionSourceType
    title: str
    explanation: str
    quote_a: Optional[str] = None
    span_a: Optional[list[int]] = None
    source_message_a: Literal[1, 2] = 1
    quote_b: Optional[str] = None
    span_b: Optional[list[int]] = None
    source_message_b: Literal[1, 2] = 1
    recommended_resolution: str


class RiskAssessment(BaseModel):
    """Overall scope risk score, 6-category risk breakdown, and detected contradictions."""

    overall_score: int = Field(..., ge=0, le=100)
    previous_score: Optional[int] = Field(default=None, ge=0, le=100)
    risk_level: RiskLevelType
    category_scores: dict[str, int]
    contradictions: list[ScopeContradiction] = Field(default_factory=list)


def _default_risk_assessment() -> RiskAssessment:
    return RiskAssessment(
        overall_score=0,
        previous_score=None,
        risk_level="Low",
        category_scores={cat: 0 for cat in CORE_CATEGORIES},
        contradictions=[],
    )


class AnalyzeResponse(BaseModel):
    """Strict output contract for POST /api/analyze."""

    mode: ModeType
    processing_ms: int = Field(..., ge=0)
    original_text: str
    vague_terms: list[VagueTerm]
    audit_items: list[AuditItem]
    draft_brief: DraftBrief
    checklist: list[ChecklistItem]
    client_questions: list[ClientQuestion]
    active_project_type: str = "auto"
    profile_blind_spots_checked: list[str] = Field(default_factory=list)
    risk_assessment: RiskAssessment = Field(default_factory=_default_risk_assessment)


class AnalyzeReplyRequest(BaseModel):
    """Input payload for POST /api/analyze/reply."""

    model_config = ConfigDict(str_strip_whitespace=False)

    original_request: str = Field(
        ...,
        description="Original Msg 1 client request (1 to 15,000 characters).",
    )
    current_analysis: AnalyzeResponse
    client_reply: str = Field(
        ...,
        description="Follow-up Msg 2 client reply (1 to 15,000 characters).",
    )
    project_type: ProjectType = Field(
        default="auto",
        description="Optional project-type template for domain blind-spot auditing and risk weighting.",
    )

    @field_validator("original_request", "client_reply")
    @classmethod
    def validate_non_empty_text(cls, value: str, info: object) -> str:
        """Ensure text fields are non-empty after whitespace check without mutating indices."""
        field_name = getattr(info, "field_name", "text")
        if not value or not value.strip():
            raise ValueError(f"{field_name} must not be empty or whitespace-only.")
        if len(value) > 15000:
            raise ValueError(f"{field_name} must not exceed 15,000 characters.")
        return value


class EvolutionDiffItem(BaseModel):
    """Single requirement evolution entry produced from client_reply."""

    id: str
    field: str
    category: str
    previous_value: Optional[str] = None
    new_value: Optional[str] = None
    change_type: EvolutionChangeType
    source_message: Literal[2] = 2
    source_quote: Optional[str] = None
    quote_span: QuoteSpan = Field(default_factory=QuoteSpan)


class EvolutionSummary(BaseModel):
    """Aggregate counts of brief evolution from client_reply."""

    resolved_count: int = Field(default=0, ge=0)
    conflict_count: int = Field(default=0, ge=0)
    answered_questions_count: int = Field(default=0, ge=0)
    added_count: int = Field(default=0, ge=0)


class AnalyzeReplyResponse(AnalyzeResponse):
    """Extended output contract for POST /api/analyze/reply."""

    client_reply: str
    evolution_diff: list[EvolutionDiffItem] = Field(default_factory=list)
    evolution_summary: EvolutionSummary = Field(default_factory=EvolutionSummary)


class LLMExtractedAuditItem(BaseModel):
    """Structured audit item emitted by Stage 2 Gemini extraction."""

    category: CategoryType
    status: AuditStatusType
    summary: str = Field(
        description="Concise factual finding grounded in source_quote, or explicit gap description if Missing."
    )
    source_quote: Optional[str] = Field(
        default=None,
        description="Exact verbatim substring from raw_request for Confirmed or Unclear items; null for Missing.",
    )
    risk_note: str = Field(
        description="Concise explanation of scope, timeline, or ownership risk."
    )
    draft_value: Optional[str] = Field(
        default=None,
        description="Short canonical requirement phrase ONLY when status is Confirmed; null for Unclear or Missing.",
    )


class LLMExtractedQuestion(BaseModel):
    """Structured follow-up question emitted by Stage 2 Gemini extraction."""

    priority: QuestionPriorityType
    category: CategoryType
    question: str


class LLMExtractedContradiction(BaseModel):
    """Structured contradiction or unrealistic trade-off emitted by Stage 2 Gemini extraction."""

    severity: ContradictionSeverityType
    title: str
    explanation: str
    quote_a: Optional[str] = Field(
        default=None,
        description="Exact verbatim substring from raw_request (or client_reply) for the first conflicting statement.",
    )
    source_message_a: Literal[1, 2] = 1
    quote_b: Optional[str] = Field(
        default=None,
        description="Exact verbatim substring from raw_request (or client_reply) for the second conflicting statement.",
    )
    source_message_b: Literal[1, 2] = 1
    recommended_resolution: str


class LLMExtractionOutput(BaseModel):
    """Top-level schema-constrained JSON output expected from Gemini."""

    project_summary: Optional[str] = Field(
        default=None,
        description="Factual 1-sentence project summary built strictly from Confirmed scope; null if no Confirmed scope exists.",
    )
    audit_items: list[LLMExtractedAuditItem]
    client_questions: list[LLMExtractedQuestion]
    contradictions: list[LLMExtractedContradiction] = Field(default_factory=list)


class LLMReplyFinding(BaseModel):
    """Structured finding extracted from Msg 2 client_reply against current_analysis."""

    category: CategoryType
    status: Literal["Confirmed", "Unclear"]
    action: Literal["resolve_gap", "add_new", "conflict"]
    summary: str = Field(
        description="Concise factual finding grounded in source_quote from client_reply."
    )
    source_quote: Optional[str] = Field(
        default=None,
        description="Exact verbatim substring from client_reply.",
    )
    risk_note: str = Field(
        description="Concise explanation of scope, timeline, or conflict risk."
    )
    draft_value: Optional[str] = Field(
        default=None,
        description="Short canonical requirement phrase ONLY when status is Confirmed.",
    )
    conflicting_audit_id: Optional[str] = Field(
        default=None,
        description="ID of the Confirmed Msg 1 audit item contradicted by this finding, if action is conflict.",
    )
    conflict_summary: Optional[str] = Field(
        default=None,
        description="Concise description of the contradiction when action is conflict.",
    )


class LLMResolvedQuestion(BaseModel):
    """Mapping from an existing ClientQuestion ID to the verbatim quote in client_reply that answers it."""

    question_id: str
    source_quote: str = Field(
        description="Exact verbatim substring from client_reply answering this question."
    )


class LLMReplyExtractionOutput(BaseModel):
    """Top-level schema-constrained JSON output expected from Gemini for client_reply."""

    reply_findings: list[LLMReplyFinding] = Field(default_factory=list)
    answered_questions: list[LLMResolvedQuestion] = Field(default_factory=list)
    contradictions: list[LLMExtractedContradiction] = Field(default_factory=list)
