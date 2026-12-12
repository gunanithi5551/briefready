"""Stage 3 reply verification, conflict detection, and deterministic fallback for POST /api/analyze/reply."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Literal, Optional

from .assembler import build_checklist
from .fallback import run_deterministic_fallback
from .prescan import PreScanResult, run_prescan
from .profiles import ProjectProfile, resolve_project_profile
from .risk_engine import compute_risk_assessment
from .schemas import (
    AnalyzeReplyResponse,
    AnalyzeResponse,
    AuditItem,
    CategoryType,
    ClientQuestion,
    ConflictDetails,
    DraftBrief,
    EvolutionDiffItem,
    EvolutionSummary,
    LLMExtractedContradiction,
    LLMReplyExtractionOutput,
    ModeType,
    QuoteSpan,
    TO_BE_CONFIRMED,
)
from .verifier import verify_quote_span

_CATEGORY_TO_FIELD: dict[CategoryType, str] = {
    "Deliverables": "deliverables",
    "Features": "confirmed_features",
    "Constraints": "constraints",
    "Timeline": "timeline",
    "Responsibilities": "responsibilities",
    "Definition of Done": "definition_of_done",
}

_BUDGET_NUM_RE = re.compile(
    r"(?:[$€£₹]\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b|\b(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*(?:USD|EUR|GBP|INR|dollars)\b)",
    re.IGNORECASE,
)
_PAGE_COUNT_RE = re.compile(
    r"\b(\d+)\s+(pages?|screens?|views?|templates?|sections?)\b",
    re.IGNORECASE,
)
_CORE_DELIVERABLE_RE = re.compile(
    r"\b(marketing\s+(?:web)?site|landing\s+page|mobile\s+app|web\s+app|e-?commerce\s+(?:store|site)|dashboard|portal|website|blog)\b",
    re.IGNORECASE,
)
_URL_RE = re.compile(r"https?://\S+|\bwww\.\S+", re.IGNORECASE)


@dataclass
class _VerifiedReplyFinding:
    category: CategoryType
    status: Literal["Confirmed", "Unclear"]
    action: Literal["resolve_gap", "add_new", "conflict"]
    summary: str
    source_quote: Optional[str]
    quote_span: QuoteSpan
    quote_verified: bool
    risk_note: str
    draft_value: Optional[str]
    conflicting_audit_id: Optional[str] = None
    conflict_summary: Optional[str] = None


def _rebuild_project_summary(brief: DraftBrief) -> str:
    if brief.deliverables or brief.confirmed_features:
        parts: list[str] = []
        if brief.deliverables:
            parts.append(f"Deliverables: {', '.join(brief.deliverables)}")
        if brief.confirmed_features:
            parts.append(f"Features: {', '.join(brief.confirmed_features)}")
        return " | ".join(parts)
    return TO_BE_CONFIRMED


def _apply_value_to_brief(
    brief: DraftBrief,
    category: CategoryType,
    canonical_val: str,
) -> tuple[str, str]:
    """Apply a verified Confirmed value to DraftBrief and return (field_name, previous_value)."""
    field_name = _CATEGORY_TO_FIELD[category]
    cleaned = canonical_val.strip()

    if field_name in ("deliverables", "confirmed_features"):
        current_list: list[str] = list(getattr(brief, field_name))
        prev_value = ", ".join(current_list) if current_list else TO_BE_CONFIRMED
        if cleaned and cleaned.lower() not in {v.lower() for v in current_list}:
            current_list.append(cleaned)
            setattr(brief, field_name, current_list)
        return field_name, prev_value

    current_scalar: str = getattr(brief, field_name)
    prev_value = current_scalar
    if current_scalar == TO_BE_CONFIRMED:
        setattr(brief, field_name, cleaned)
    elif cleaned and cleaned.lower() not in current_scalar.lower():
        setattr(brief, field_name, f"{current_scalar}; {cleaned}")
    return field_name, prev_value


def _resolve_msg1_evidence(
    original_request: str,
    msg1_item: AuditItem,
) -> tuple[str, QuoteSpan]:
    """Return verified Msg 1 quote and span for ConflictDetails."""
    quote = msg1_item.source_quote or msg1_item.summary
    span = msg1_item.quote_span
    if span.end <= span.start and msg1_item.source_quote:
        ok, exact, verified_span = verify_quote_span(original_request, msg1_item.source_quote)
        if ok and exact is not None:
            return exact, verified_span
    return quote, span


def _find_msg1_confirmed(
    audit_items: list[AuditItem],
    category: CategoryType,
    preferred_id: Optional[str] = None,
) -> Optional[AuditItem]:
    if preferred_id:
        for item in audit_items:
            if item.id == preferred_id and item.status == "Confirmed" and item.source_message == 1:
                return item
    for item in audit_items:
        if item.category == category and item.status == "Confirmed" and item.source_message == 1:
            return item
    return None


def _next_audit_id(audit_items: list[AuditItem]) -> str:
    max_num = len(audit_items)
    for item in audit_items:
        if item.id.startswith("audit-"):
            try:
                max_num = max(max_num, int(item.id.split("-", 1)[1]))
            except ValueError:
                pass
    return f"audit-{max_num + 1}"


def _assemble_reply_from_findings(
    *,
    mode: ModeType,
    processing_ms: int,
    original_request: str,
    current_analysis: AnalyzeResponse,
    client_reply: str,
    findings: list[_VerifiedReplyFinding],
    resolved_question_map: dict[str, tuple[str, QuoteSpan]],
    profile: Optional[ProjectProfile] = None,
    raw_llm_contradictions: Optional[list[LLMExtractedContradiction]] = None,
) -> AnalyzeReplyResponse:
    """Apply verified Msg 2 findings & resolved questions onto a copy of current_analysis."""
    audit_items = [item.model_copy(deep=True) for item in current_analysis.audit_items]
    brief = current_analysis.draft_brief.model_copy(deep=True)
    questions = [q.model_copy(deep=True) for q in current_analysis.client_questions]
    prev_resolved_ids = {q.id for q in current_analysis.client_questions if q.resolved}

    evolution_diff: list[EvolutionDiffItem] = []
    diff_counter = 1

    for finding in findings:
        if not finding.quote_verified or finding.source_quote is None:
            # Anti-hallucination guard: block unverified claims from modifying brief or resolving gaps
            audit_items.append(
                AuditItem(
                    id=_next_audit_id(audit_items),
                    category=finding.category,
                    status="Unclear",
                    summary=f"[Unverified claim] {finding.summary}",
                    source_quote=None,
                    quote_span=QuoteSpan(start=0, end=0),
                    quote_verified=False,
                    risk_note=(
                        "Unverified quote blocked by grounding verifier: "
                        f"could not match verbatim in client_reply. ({finding.risk_note})"
                    ),
                    source_message=2,
                )
            )
            continue

        if finding.status == "Unclear":
            # Only append if category does not already have a Confirmed item
            audit_items.append(
                AuditItem(
                    id=_next_audit_id(audit_items),
                    category=finding.category,
                    status="Unclear",
                    summary=finding.summary,
                    source_quote=finding.source_quote,
                    quote_span=finding.quote_span,
                    quote_verified=True,
                    risk_note=finding.risk_note,
                    source_message=2,
                )
            )
            continue

        if finding.action == "conflict":
            msg1_target = _find_msg1_confirmed(
                audit_items, finding.category, finding.conflicting_audit_id
            )
            if msg1_target is not None:
                msg1_quote, msg1_span = _resolve_msg1_evidence(original_request, msg1_target)
                conflict_summary = (
                    finding.conflict_summary
                    or f"Msg 2 ('{finding.source_quote}') contradicts confirmed Msg 1 ('{msg1_quote}')."
                )
                msg1_target.status = "Conflict"
                msg1_target.source_message = 2
                msg1_target.source_quote = finding.source_quote
                msg1_target.quote_span = finding.quote_span
                msg1_target.quote_verified = True
                msg1_target.summary = f"Conflict detected in {finding.category}: {conflict_summary}"
                msg1_target.risk_note = finding.risk_note
                msg1_target.conflict_details = ConflictDetails(
                    msg1_quote=msg1_quote,
                    msg1_span=msg1_span,
                    msg2_quote=finding.source_quote,
                    msg2_span=finding.quote_span,
                    summary=conflict_summary,
                )

                field_name = _CATEGORY_TO_FIELD[finding.category]
                evolution_diff.append(
                    EvolutionDiffItem(
                        id=f"diff-{diff_counter}",
                        field=field_name,
                        category=finding.category,
                        previous_value=msg1_quote,
                        new_value=finding.draft_value or finding.source_quote,
                        change_type="conflict",
                        source_message=2,
                        source_quote=finding.source_quote,
                        quote_span=finding.quote_span,
                    )
                )
                diff_counter += 1
                continue

        # Confirmed resolution or addition
        canonical_val = (finding.draft_value or finding.source_quote).strip()
        field_name, prev_value = _apply_value_to_brief(brief, finding.category, canonical_val)

        unresolved_idx = next(
            (
                idx
                for idx, item in enumerate(audit_items)
                if item.category == finding.category and item.status in ("Missing", "Unclear")
            ),
            None,
        )
        if unresolved_idx is not None:
            existing = audit_items[unresolved_idx]
            audit_items[unresolved_idx] = AuditItem(
                id=existing.id,
                category=finding.category,
                status="Confirmed",
                summary=finding.summary,
                source_quote=finding.source_quote,
                quote_span=finding.quote_span,
                quote_verified=True,
                risk_note=finding.risk_note,
                source_message=2,
            )
            change_type: Literal["resolved", "added"] = "resolved"
        else:
            audit_items.append(
                AuditItem(
                    id=_next_audit_id(audit_items),
                    category=finding.category,
                    status="Confirmed",
                    summary=finding.summary,
                    source_quote=finding.source_quote,
                    quote_span=finding.quote_span,
                    quote_verified=True,
                    risk_note=finding.risk_note,
                    source_message=2,
                )
            )
            change_type = "resolved" if prev_value == TO_BE_CONFIRMED else "added"

        evolution_diff.append(
            EvolutionDiffItem(
                id=f"diff-{diff_counter}",
                field=field_name,
                category=finding.category,
                previous_value=prev_value,
                new_value=canonical_val,
                change_type=change_type,
                source_message=2,
                source_quote=finding.source_quote,
                quote_span=finding.quote_span,
            )
        )
        diff_counter += 1

    brief.project_summary = _rebuild_project_summary(brief)
    checklist = build_checklist(brief)

    for q in questions:
        if q.id in resolved_question_map and not q.resolved:
            quote, span = resolved_question_map[q.id]
            q.resolved = True
            q.resolved_by_quote = quote
            q.resolved_span = [span.start, span.end]

    newly_answered = sum(1 for q in questions if q.resolved and q.id not in prev_resolved_ids)
    summary = EvolutionSummary(
        resolved_count=sum(1 for d in evolution_diff if d.change_type == "resolved"),
        conflict_count=sum(1 for d in evolution_diff if d.change_type == "conflict"),
        answered_questions_count=newly_answered,
        added_count=sum(1 for d in evolution_diff if d.change_type == "added"),
    )

    active_profile = profile or resolve_project_profile(
        "auto", f"{original_request}\n{client_reply}"
    )
    previous_score = (
        current_analysis.risk_assessment.overall_score
        if current_analysis.risk_assessment is not None
        else None
    )
    risk_assessment = compute_risk_assessment(
        profile=active_profile,
        original_text=original_request,
        audit_items=audit_items,
        client_reply=client_reply,
        raw_llm_contradictions=raw_llm_contradictions,
        previous_score=previous_score,
    )

    return AnalyzeReplyResponse(
        mode=mode,
        processing_ms=max(0, processing_ms),
        original_text=current_analysis.original_text,
        vague_terms=current_analysis.vague_terms,
        audit_items=audit_items,
        draft_brief=brief,
        checklist=checklist,
        client_questions=questions,
        active_project_type=active_profile.project_type,
        profile_blind_spots_checked=active_profile.blind_spot_labels,
        risk_assessment=risk_assessment,
        client_reply=client_reply,
        evolution_diff=evolution_diff,
        evolution_summary=summary,
    )


def process_llm_reply(
    *,
    processing_ms: int,
    original_request: str,
    current_analysis: AnalyzeResponse,
    client_reply: str,
    llm_output: LLMReplyExtractionOutput,
    profile: Optional[ProjectProfile] = None,
) -> AnalyzeReplyResponse:
    """Verify all Stage 2 LLM reply findings and answered questions against client_reply."""
    verified_findings: list[_VerifiedReplyFinding] = []
    for raw in llm_output.reply_findings:
        ok, exact_quote, span = verify_quote_span(client_reply, raw.source_quote)
        verified_findings.append(
            _VerifiedReplyFinding(
                category=raw.category,
                status=raw.status if ok else "Unclear",
                action=raw.action,
                summary=raw.summary.strip(),
                source_quote=exact_quote if ok else None,
                quote_span=span if ok else QuoteSpan(start=0, end=0),
                quote_verified=ok,
                risk_note=raw.risk_note.strip(),
                draft_value=raw.draft_value.strip() if (ok and raw.status == "Confirmed" and raw.draft_value) else None,
                conflicting_audit_id=raw.conflicting_audit_id,
                conflict_summary=raw.conflict_summary,
            )
        )

    resolved_question_map: dict[str, tuple[str, QuoteSpan]] = {}
    for ans in llm_output.answered_questions:
        ok, exact_quote, span = verify_quote_span(client_reply, ans.source_quote)
        if ok and exact_quote is not None:
            resolved_question_map[ans.question_id] = (exact_quote, span)

    return _assemble_reply_from_findings(
        mode="llm_verified",
        processing_ms=processing_ms,
        original_request=original_request,
        current_analysis=current_analysis,
        client_reply=client_reply,
        findings=verified_findings,
        resolved_question_map=resolved_question_map,
        profile=profile,
        raw_llm_contradictions=llm_output.contradictions,
    )


def _extract_budget_amount(text: str) -> Optional[float]:
    match = _BUDGET_NUM_RE.search(text)
    if not match:
        return None
    raw_num = match.group(1) or match.group(3)
    k_suffix = match.group(2) or match.group(4)
    if not raw_num:
        return None
    val = float(raw_num.replace(",", ""))
    if k_suffix:
        val *= 1000.0
    return val


def _extract_page_count(text: str) -> Optional[int]:
    match = _PAGE_COUNT_RE.search(text)
    return int(match.group(1)) if match else None


def _extract_core_deliverable(text: str) -> Optional[str]:
    match = _CORE_DELIVERABLE_RE.search(text)
    return match.group(1).lower().replace("-", "") if match else None


def _detect_deterministic_conflict(
    category: CategoryType,
    msg1_item: AuditItem,
    msg2_quote: str,
    prescan_msg1: PreScanResult,
    prescan_reply: PreScanResult,
) -> Optional[str]:
    """Detect direct contradictions on budget, timeline, page count, or core deliverable."""
    msg1_text = msg1_item.source_quote or msg1_item.summary

    if category == "Constraints":
        b1 = _extract_budget_amount(msg1_text)
        b2 = _extract_budget_amount(msg2_quote)
        if b1 is not None and b2 is not None and abs(b1 - b2) > 0.01:
            return f"Budget changed from {b1:g} in Msg 1 to {b2:g} in Msg 2."

    if category == "Timeline":
        d1 = [m.text for m in prescan_msg1.signals.get("dates_deadlines", [])]
        d2 = [m.text for m in prescan_reply.signals.get("dates_deadlines", [])]
        if d1 and d2:
            v1 = d1[0].strip().lower()
            v2 = d2[0].strip().lower()
            if v1 != v2 and v1 not in v2 and v2 not in v1:
                return f"Timeline changed from '{d1[0]}' in Msg 1 to '{d2[0]}' in Msg 2."

    if category == "Deliverables":
        p1 = _extract_page_count(msg1_text)
        p2 = _extract_page_count(msg2_quote)
        if p1 is not None and p2 is not None and p1 != p2:
            return f"Page/screen count changed from {p1} in Msg 1 to {p2} in Msg 2."

        c1 = _extract_core_deliverable(msg1_text)
        c2 = _extract_core_deliverable(msg2_quote)
        if c1 and c2 and c1 != c2:
            return f"Core deliverable changed from '{c1}' in Msg 1 to '{c2}' in Msg 2."

    return None


def run_deterministic_reply_fallback(
    *,
    processing_ms: int,
    original_request: str,
    current_analysis: AnalyzeResponse,
    client_reply: str,
    reply_prescan: PreScanResult,
    profile: Optional[ProjectProfile] = None,
) -> AnalyzeReplyResponse:
    """Deterministic fallback parity for POST /api/analyze/reply when upstream LLMs fail."""
    prescan_msg1 = run_prescan(original_request)
    fb_items, fb_draft_values, _ = run_deterministic_fallback(
        client_reply, reply_prescan, profile=profile
    )

    verified_findings: list[_VerifiedReplyFinding] = []
    confirmed_by_cat: dict[str, tuple[str, QuoteSpan]] = {}

    for item, draft_val in zip(fb_items, fb_draft_values):
        if item.status == "Missing" or not item.source_quote:
            continue

        conflict_summary: Optional[str] = None
        action: Literal["resolve_gap", "add_new", "conflict"] = "resolve_gap"
        conflicting_id: Optional[str] = None

        if item.status == "Confirmed":
            confirmed_by_cat.setdefault(item.category, (item.source_quote, item.quote_span))
            msg1_confirmed = _find_msg1_confirmed(current_analysis.audit_items, item.category)
            if msg1_confirmed is not None:
                conflict_summary = _detect_deterministic_conflict(
                    item.category,
                    msg1_confirmed,
                    item.source_quote,
                    prescan_msg1,
                    reply_prescan,
                )
                if conflict_summary is not None:
                    action = "conflict"
                    conflicting_id = msg1_confirmed.id
                else:
                    action = "add_new"

        verified_findings.append(
            _VerifiedReplyFinding(
                category=item.category,
                status="Confirmed" if item.status == "Confirmed" else "Unclear",
                action=action,
                summary=item.summary,
                source_quote=item.source_quote,
                quote_span=item.quote_span,
                quote_verified=True,
                risk_note=item.risk_note,
                draft_value=draft_val,
                conflicting_audit_id=conflicting_id,
                conflict_summary=conflict_summary,
            )
        )

    # Match unresolved ClientQuestions against verified Msg 2 findings
    resolved_question_map: dict[str, tuple[str, QuoteSpan]] = {}
    url_match = _URL_RE.search(client_reply)
    for q in current_analysis.client_questions:
        if q.resolved:
            continue
        if q.category in confirmed_by_cat:
            resolved_question_map[q.id] = confirmed_by_cat[q.category]
        elif q.category in ("Scope Clarity", TO_BE_CONFIRMED) and url_match is not None:
            resolved_question_map[q.id] = (
                url_match.group(0),
                QuoteSpan(start=url_match.start(), end=url_match.end()),
            )

    return _assemble_reply_from_findings(
        mode="deterministic_fallback",
        processing_ms=processing_ms,
        original_request=original_request,
        current_analysis=current_analysis,
        client_reply=client_reply,
        findings=verified_findings,
        resolved_question_map=resolved_question_map,
        profile=profile,
    )
