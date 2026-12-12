"""Stage 3C — Response assembler enforcing 6-category coverage and strict 'To be confirmed' lock."""

from __future__ import annotations

from typing import Optional

from .fallback import _CATEGORY_QUESTIONS
from .prescan import PreScanResult
from .profiles import ProjectProfile, resolve_project_profile
from .risk_engine import compute_risk_assessment
from .schemas import (
    AnalyzeResponse,
    AuditItem,
    CORE_CATEGORIES,
    CategoryType,
    ChecklistItem,
    ClientQuestion,
    DraftBrief,
    LLMExtractedContradiction,
    LLMExtractedQuestion,
    ModeType,
    QuoteSpan,
    TO_BE_CONFIRMED,
)

_PRIORITY_ORDER = {"P1": 0, "P2": 1, "P3": 2}


def _dedupe_preserve_order(items: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        cleaned = item.strip()
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            result.append(cleaned)
    return result


def _ensure_all_categories(
    audit_items: list[AuditItem],
    draft_values: list[Optional[str]],
) -> tuple[list[AuditItem], list[Optional[str]]]:
    """Ensure all 6 core categories appear in audit_items by inserting Missing entries where absent."""
    present = {item.category for item in audit_items}
    extended_items = list(audit_items)
    extended_values = list(draft_values)

    next_num = len(extended_items) + 1
    for category in CORE_CATEGORIES:
        if category not in present:
            _, _, missing_risk = _CATEGORY_QUESTIONS[category]
            extended_items.append(
                AuditItem(
                    id=f"audit-{next_num}",
                    category=category,
                    status="Missing",
                    summary=f"No confirmed {category.lower()} stated in request",
                    source_quote=None,
                    quote_span=QuoteSpan(start=0, end=0),
                    quote_verified=True,
                    risk_note=missing_risk,
                )
            )
            extended_values.append(None)
            next_num += 1

    return extended_items, extended_values


def _confirmed_values_for(
    category: CategoryType,
    audit_items: list[AuditItem],
    draft_values: list[Optional[str]],
) -> list[str]:
    values: list[str] = []
    for item, draft_val in zip(audit_items, draft_values):
        if item.category == category and item.status == "Confirmed" and item.quote_verified:
            candidate = (draft_val or item.source_quote or "").strip()
            if candidate:
                values.append(candidate)
    return _dedupe_preserve_order(values)


def _join_or_tbc(values: list[str]) -> str:
    return "; ".join(values) if values else TO_BE_CONFIRMED


def build_checklist(draft_brief: DraftBrief) -> list[ChecklistItem]:
    """Build freelancer checklist from verified DraftBrief fields."""
    checklist: list[ChecklistItem] = []
    chk_idx = 1
    for deliv in draft_brief.deliverables:
        checklist.append(
            ChecklistItem(id=f"chk-{chk_idx}", text=deliv, status="Confirmed", checked=False)
        )
        chk_idx += 1
    for feat in draft_brief.confirmed_features:
        checklist.append(
            ChecklistItem(id=f"chk-{chk_idx}", text=f"Implement {feat}", status="Confirmed", checked=False)
        )
        chk_idx += 1

    if not draft_brief.deliverables:
        checklist.append(
            ChecklistItem(
                id=f"chk-{chk_idx}",
                text="Confirm exact deliverables and page/screen list",
                status=TO_BE_CONFIRMED,
                checked=False,
            )
        )
        chk_idx += 1
    if not draft_brief.confirmed_features:
        checklist.append(
            ChecklistItem(
                id=f"chk-{chk_idx}",
                text="Confirm required interactive features and integrations",
                status=TO_BE_CONFIRMED,
                checked=False,
            )
        )
        chk_idx += 1
    if draft_brief.timeline == TO_BE_CONFIRMED:
        checklist.append(
            ChecklistItem(
                id=f"chk-{chk_idx}",
                text="Confirm target kickoff and launch dates",
                status=TO_BE_CONFIRMED,
                checked=False,
            )
        )
        chk_idx += 1
    if draft_brief.constraints == TO_BE_CONFIRMED:
        checklist.append(
            ChecklistItem(
                id=f"chk-{chk_idx}",
                text="Confirm budget range, stack, and browser/device targets",
                status=TO_BE_CONFIRMED,
                checked=False,
            )
        )
        chk_idx += 1
    if draft_brief.responsibilities == TO_BE_CONFIRMED:
        checklist.append(
            ChecklistItem(
                id=f"chk-{chk_idx}",
                text="Confirm ownership of copy, assets, domain, and hosting",
                status=TO_BE_CONFIRMED,
                checked=False,
            )
        )
        chk_idx += 1
    if draft_brief.definition_of_done == TO_BE_CONFIRMED:
        checklist.append(
            ChecklistItem(
                id=f"chk-{chk_idx}",
                text="Confirm QA, acceptance sign-off, and handoff criteria",
                status=TO_BE_CONFIRMED,
                checked=False,
            )
        )
    return checklist


def assemble_response(
    *,
    mode: ModeType,
    processing_ms: int,
    original_text: str,
    prescan: PreScanResult,
    audit_items: list[AuditItem],
    draft_values: list[Optional[str]],
    raw_llm_questions: Optional[list[LLMExtractedQuestion]] = None,
    fallback_questions: Optional[list[ClientQuestion]] = None,
    llm_project_summary: Optional[str] = None,
    profile: Optional[ProjectProfile] = None,
    raw_llm_contradictions: Optional[list[LLMExtractedContradiction]] = None,
) -> AnalyzeResponse:
    """Assemble final strictly-locked AnalyzeResponse from verified audit items."""
    active_profile = profile or resolve_project_profile("auto", original_text)
    complete_items, complete_values = _ensure_all_categories(audit_items, draft_values)

    deliverables = _confirmed_values_for("Deliverables", complete_items, complete_values)
    confirmed_features = _confirmed_values_for("Features", complete_items, complete_values)
    constraints_list = _confirmed_values_for("Constraints", complete_items, complete_values)
    timeline_list = _confirmed_values_for("Timeline", complete_items, complete_values)
    responsibilities_list = _confirmed_values_for("Responsibilities", complete_items, complete_values)
    dod_list = _confirmed_values_for("Definition of Done", complete_items, complete_values)

    # Strict 'To be confirmed' lock on project_summary:
    # Build strictly from verified Confirmed deliverables/features so ungrounded LLM text cannot leak in.
    if deliverables or confirmed_features:
        summary_parts: list[str] = []
        if deliverables:
            summary_parts.append(f"Deliverables: {', '.join(deliverables)}")
        if confirmed_features:
            summary_parts.append(f"Features: {', '.join(confirmed_features)}")
        project_summary = " | ".join(summary_parts)
    else:
        project_summary = TO_BE_CONFIRMED

    draft_brief = DraftBrief(
        project_summary=project_summary,
        deliverables=deliverables,
        confirmed_features=confirmed_features,
        constraints=_join_or_tbc(constraints_list),
        timeline=_join_or_tbc(timeline_list),
        responsibilities=_join_or_tbc(responsibilities_list),
        definition_of_done=_join_or_tbc(dod_list),
    )

    checklist = build_checklist(draft_brief)

    # Link & assemble prioritized client questions
    audit_by_cat_non_confirmed: dict[str, str] = {}
    audit_by_cat_any: dict[str, str] = {}
    for item in complete_items:
        audit_by_cat_any.setdefault(item.category, item.id)
        if item.status != "Confirmed":
            audit_by_cat_non_confirmed.setdefault(item.category, item.id)

    assembled_questions: list[ClientQuestion] = []
    if raw_llm_questions is not None:
        seen_q: set[str] = set()
        for q in raw_llm_questions:
            q_text = q.question.strip()
            if not q_text or q_text.lower() in seen_q:
                continue
            seen_q.add(q_text.lower())
            linked_id = audit_by_cat_non_confirmed.get(q.category) or audit_by_cat_any.get(q.category)
            assembled_questions.append(
                ClientQuestion(
                    id=f"q-{len(assembled_questions) + 1}",
                    priority=q.priority,
                    category=q.category,
                    question=q_text,
                    linked_audit_id=linked_id,
                )
            )
        # Ensure any category that is Missing or has unverified downgraded claims gets a question
        covered_cats = {q.category for q in assembled_questions}
        for item in complete_items:
            if item.status != "Confirmed" and item.category not in covered_cats:
                prio, text, _ = _CATEGORY_QUESTIONS[item.category]
                assembled_questions.append(
                    ClientQuestion(
                        id=f"q-{len(assembled_questions) + 1}",
                        priority=prio,  # type: ignore[arg-type]
                        category=item.category,
                        question=text,
                        linked_audit_id=item.id,
                    )
                )
                covered_cats.add(item.category)
    elif fallback_questions is not None:
        for q in fallback_questions:
            linked_id = q.linked_audit_id or audit_by_cat_non_confirmed.get(q.category) or audit_by_cat_any.get(q.category)
            assembled_questions.append(
                ClientQuestion(
                    id=q.id,
                    priority=q.priority,
                    category=q.category,
                    question=q.question,
                    linked_audit_id=linked_id,
                )
            )

    assembled_questions.sort(key=lambda q: (_PRIORITY_ORDER.get(q.priority, 9), q.id))
    for i, q in enumerate(assembled_questions, start=1):
        q.id = f"q-{i}"

    risk_assessment = compute_risk_assessment(
        profile=active_profile,
        original_text=original_text,
        audit_items=complete_items,
        raw_llm_contradictions=raw_llm_contradictions,
        previous_score=None,
    )

    return AnalyzeResponse(
        mode=mode,
        processing_ms=max(0, processing_ms),
        original_text=original_text,
        vague_terms=prescan.vague_terms,
        audit_items=complete_items,
        draft_brief=draft_brief,
        checklist=checklist,
        client_questions=assembled_questions,
        active_project_type=active_profile.project_type,
        profile_blind_spots_checked=active_profile.blind_spot_labels,
        risk_assessment=risk_assessment,
    )
