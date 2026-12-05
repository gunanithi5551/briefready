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
ChecklistStatusType = Literal["Confirmed", "To be confirmed"]
QuestionPriorityType = Literal["P1", "P2", "P3"]
ModeType = Literal["llm_verified", "deterministic_fallback"]

TO_BE_CONFIRMED = "To be confirmed"


class HealthResponse(BaseModel):
    """Health check response payload."""

    status: Literal["ok"] = "ok"
    mode_default: str = "llm_verified_or_fallback"


class AnalyzeRequest(BaseModel):
    """Input payload for POST /api/analyze."""

    model_config = ConfigDict(str_strip_whitespace=False)

    raw_request: str = Field(
        ...,
        description="Raw client email or chat message (1 to 15,000 characters).",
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


class AuditItem(BaseModel):
    """Single audited scope finding backed by verbatim quote verification."""

    id: str
    category: CategoryType
    status: AuditStatusType
    summary: str
    source_quote: Optional[str] = None
    quote_span: QuoteSpan = Field(default_factory=QuoteSpan)
    quote_verified: bool
    risk_note: str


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


class LLMExtractionOutput(BaseModel):
    """Top-level schema-constrained JSON output expected from Gemini."""

    project_summary: Optional[str] = Field(
        default=None,
        description="Factual 1-sentence project summary built strictly from Confirmed scope; null if no Confirmed scope exists.",
    )
    audit_items: list[LLMExtractedAuditItem]
    client_questions: list[LLMExtractedQuestion]
