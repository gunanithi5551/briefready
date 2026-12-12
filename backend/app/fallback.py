"""Stage 3B — Deterministic rule-based extractor when Gemini is unavailable or times out."""

from __future__ import annotations

import re
from typing import Optional

from .prescan import PreScanResult
from .profiles import ProjectProfile, find_missing_blind_spots
from .schemas import AuditItem, CategoryType, ClientQuestion, QuoteSpan, TO_BE_CONFIRMED

_SENTENCE_BOUNDARY_RE = re.compile(r"\r?\n+|(?<=[.!?])(?=\s|$)")

_FEATURE_RE = re.compile(
    r"\b(?:"
    r"contact\s+form|lead\s+form|signup|sign\s+up|log\s?in|auth(?:entication)?|SSO|OAuth"
    r"|search|filter(?:ing)?|sort(?:ing)?|checkout|cart|payment(?:s)?|stripe|razorpay|paypal|billing|subscription"
    r"|booking|calendar|scheduling|notifications?|email\s+alerts?|analytics|reporting|export(?:s)?|CSV|PDF"
    r"|CMS|blog|admin\s+panel|dashboard|role-based|permissions?|API\s+integration|webhook(?:s)?|dark\s+mode|multi-language|i18n"
    r")\b",
    re.IGNORECASE,
)

_CONSTRAINT_CONCRETE_RE = re.compile(
    r"\b(?:"
    r"React|Next\.js|Vite|Vue|Svelte|WordPress|Webflow|Shopify|Tailwind|FastAPI|Django|Node\.js|PostgreSQL|Supabase|Firebase|Vercel|AWS|Cloudflare|Docker"
    r"|WCAG|ADA|GDPR|HIPAA|SOC\s*2|SEO|SSL|HTTPS|no\s+backend|static\s+site|budget\s+(?:of|under|max|cap)|under\s+[$€£₹]"
    r"|mobile|tablet|desktop|iOS|Android|\d{3,4}\s*px"
    r")\b",
    re.IGNORECASE,
)

_TIMELINE_VAGUE_RE = re.compile(
    r"\b(?:ASAP|quickly|fast|soon|urgent(?:ly)?|rush|right\s+away|next\s+weekish|this\s+month\s+maybe)\b",
    re.IGNORECASE,
)

_RESPONSIBILITY_CONCRETE_RE = re.compile(
    r"\b(?:"
    r"(?:we|client|our\s+team|i)\s+(?:will\s+)?(?:provide|supply|send|share|handle|own|host|manage)\s+[^.!?\n]*"
    r"|copy\s+is\s+ready|assets?\s+(?:are|will\s+be)\s+(?:ready|provided)|Figma\s+(?:designs?|files?|mockups?)\s+(?:ready|provided|included)"
    r"|you\s+(?:will\s+)?(?:handle|own|manage|set\s+up|deploy)\s+(?:hosting|domain|deployment|DNS|copy)"
    r")\b",
    re.IGNORECASE,
)

_RESPONSIBILITY_MENTION_RE = re.compile(
    r"\b(?:copy|content|photos?|images?|logo|brand(?:ing)?|Figma|hosting|domain|DNS|deploy(?:ment)?|assets?)\b",
    re.IGNORECASE,
)

_DOD_CONCRETE_RE = re.compile(
    r"\b(?:"
    r"acceptance\s+criteria|sign-?off|UAT|QA\s+sign-?off|staging\s+(?:review|environment)|Lighthouse\s+\d+"
    r"|handoff\s+(?:docs|documentation|session)|unit\s+tests?|end-to-end\s+tests?|training\s+session"
    r")\b",
    re.IGNORECASE,
)

_DOD_VAGUE_RE = re.compile(
    r"\b(?:ready\s+to\s+launch|go\s+live|looks?\s+good|works?\s+(?:well|good)|complete\s+project)\b",
    re.IGNORECASE,
)

_DELIVERABLE_BROAD_RE = re.compile(
    r"\b(?:website|site|app|application|platform|system|tool|product|software|redesign)\b",
    re.IGNORECASE,
)


def _extract_clauses(raw_request: str) -> list[tuple[str, int, int]]:
    """Split raw_request into trimmed sentences/clauses without breaking dotted tokens like Next.js."""
    clauses: list[tuple[str, int, int]] = []
    pos = 0
    for boundary in _SENTENCE_BOUNDARY_RE.finditer(raw_request):
        start, end = pos, boundary.start()
        while start < end and raw_request[start].isspace():
            start += 1
        while end > start and raw_request[end - 1].isspace():
            end -= 1
        if end > start:
            clauses.append((raw_request[start:end], start, end))
        pos = boundary.end()

    if pos < len(raw_request):
        start, end = pos, len(raw_request)
        while start < end and raw_request[start].isspace():
            start += 1
        while end > start and raw_request[end - 1].isspace():
            end -= 1
        if end > start:
            clauses.append((raw_request[start:end], start, end))
    return clauses


def _has_vague_inside(prescan: PreScanResult, start: int, end: int) -> list[str]:
    return [v.term for v in prescan.vague_terms if not (v.end <= start or v.start >= end)]


def _extract_signal_in_range(
    prescan: PreScanResult, kind: str, start: int, end: int
) -> list[str]:
    return [
        m.text
        for m in prescan.signals.get(kind, [])
        if m.start >= start and m.end <= end
    ]


def run_deterministic_fallback(
    raw_request: str,
    prescan: PreScanResult,
    profile: Optional[ProjectProfile] = None,
) -> tuple[list[AuditItem], list[Optional[str]], list[ClientQuestion]]:
    """Produce grounded audit items, draft values, and questions deterministically from Stage 1 + clauses."""
    clauses = _extract_clauses(raw_request)
    audit_items: list[AuditItem] = []
    draft_values: list[Optional[str]] = []
    seen_categories: set[CategoryType] = set()
    counter = 1

    def add_item(
        *,
        category: CategoryType,
        status: str,
        summary: str,
        quote: Optional[str],
        start: int,
        end: int,
        risk_note: str,
        draft_value: Optional[str] = None,
    ) -> str:
        nonlocal counter
        item_id = f"audit-{counter}"
        counter += 1
        seen_categories.add(category)
        audit_items.append(
            AuditItem(
                id=item_id,
                category=category,
                status=status,  # type: ignore[arg-type]
                summary=summary,
                source_quote=quote,
                quote_span=QuoteSpan(start=start, end=end) if quote else QuoteSpan(start=0, end=0),
                quote_verified=True,
                risk_note=risk_note,
            )
        )
        draft_values.append(draft_value)
        return item_id

    for clause_text, c_start, c_end in clauses:
        vague_in_clause = _has_vague_inside(prescan, c_start, c_end)
        deliv_matches = _extract_signal_in_range(prescan, "deliverables", c_start, c_end)
        count_matches = _extract_signal_in_range(prescan, "counts", c_start, c_end)
        date_matches = _extract_signal_in_range(prescan, "dates_deadlines", c_start, c_end)
        budget_matches = _extract_signal_in_range(prescan, "budgets", c_start, c_end)

        # 1. Deliverables
        if deliv_matches or count_matches:
            parts = count_matches + deliv_matches
            canonical = "; ".join(dict.fromkeys(parts))
            risk = (
                f"Includes subjective modifiers ({', '.join(vague_in_clause)}); confirm visual and UX expectations."
                if vague_in_clause
                else "Concrete deliverable stated; confirm exact page/screen inventory and asset readiness."
            )
            add_item(
                category="Deliverables",
                status="Confirmed",
                summary=f"Explicit deliverable stated: {canonical}",
                quote=clause_text,
                start=c_start,
                end=c_end,
                risk_note=risk,
                draft_value=canonical,
            )
        elif _DELIVERABLE_BROAD_RE.search(clause_text) and "Deliverables" not in seen_categories:
            add_item(
                category="Deliverables",
                status="Unclear",
                summary="High-level artifact mentioned without page count, scope, or platform details",
                quote=clause_text,
                start=c_start,
                end=c_end,
                risk_note="Broad artifact term leaves page count, user roles, and technical scope undefined.",
            )

        # 2. Features
        feat_matches = [m.group(0) for m in _FEATURE_RE.finditer(clause_text)]
        if feat_matches:
            canonical_feats = ", ".join(dict.fromkeys(feat_matches))
            add_item(
                category="Features",
                status="Confirmed",
                summary=f"Requested functionality: {canonical_feats}",
                quote=clause_text,
                start=c_start,
                end=c_end,
                risk_note="Confirm edge cases, third-party credentials, and admin controls for listed features.",
                draft_value=canonical_feats,
            )

        # 3. Constraints
        tech_matches = [m.group(0) for m in _CONSTRAINT_CONCRETE_RE.finditer(clause_text)]
        if budget_matches or tech_matches:
            constraint_bits = budget_matches + tech_matches
            canonical_constraints = ", ".join(dict.fromkeys(constraint_bits))
            add_item(
                category="Constraints",
                status="Confirmed",
                summary=f"Stated constraint/stack: {canonical_constraints}",
                quote=clause_text,
                start=c_start,
                end=c_end,
                risk_note="Verify whether listed stack/budget is strict or open to alternatives.",
                draft_value=canonical_constraints,
            )
        elif any(t.lower() in {"cheap", "standard", "responsive"} for t in vague_in_clause):
            add_item(
                category="Constraints",
                status="Unclear",
                summary="Implicit quality, budget, or device constraint needs measurable boundaries",
                quote=clause_text,
                start=c_start,
                end=c_end,
                risk_note="Replace subjective budget/device wording with explicit figures and target breakpoints.",
            )

        # 4. Timeline
        if date_matches:
            canonical_dates = ", ".join(dict.fromkeys(date_matches))
            add_item(
                category="Timeline",
                status="Confirmed",
                summary=f"Target schedule mentioned: {canonical_dates}",
                quote=clause_text,
                start=c_start,
                end=c_end,
                risk_note="Confirm whether date is hard launch vs. milestone review and client feedback SLA.",
                draft_value=canonical_dates,
            )
        elif _TIMELINE_VAGUE_RE.search(clause_text):
            add_item(
                category="Timeline",
                status="Unclear",
                summary="Urgent phrasing used without a fixed calendar deadline",
                quote=clause_text,
                start=c_start,
                end=c_end,
                risk_note="Relative urgency ('ASAP', 'quickly', 'soon') causes expectation mismatch without calendar dates.",
            )

        # 5. Responsibilities
        resp_match = _RESPONSIBILITY_CONCRETE_RE.search(clause_text)
        if resp_match:
            add_item(
                category="Responsibilities",
                status="Confirmed",
                summary=f"Ownership stated: {resp_match.group(0).strip()}",
                quote=clause_text,
                start=c_start,
                end=c_end,
                risk_note="Confirm delivery format and deadline for client-provided assets or credentials.",
                draft_value=resp_match.group(0).strip(),
            )
        elif _RESPONSIBILITY_MENTION_RE.search(clause_text):
            add_item(
                category="Responsibilities",
                status="Unclear",
                summary="Assets, copy, or hosting referenced without clear party ownership",
                quote=clause_text,
                start=c_start,
                end=c_end,
                risk_note="Unclear whether client or contractor supplies copy, brand assets, domain, and hosting.",
            )

        # 6. Definition of Done
        dod_match = _DOD_CONCRETE_RE.search(clause_text)
        if dod_match:
            add_item(
                category="Definition of Done",
                status="Confirmed",
                summary=f"Acceptance criterion stated: {dod_match.group(0).strip()}",
                quote=clause_text,
                start=c_start,
                end=c_end,
                risk_note="Document exact sign-off threshold and revision cap in the final agreement.",
                draft_value=dod_match.group(0).strip(),
            )
        elif _DOD_VAGUE_RE.search(clause_text):
            add_item(
                category="Definition of Done",
                status="Unclear",
                summary="Launch/completion mentioned without objective sign-off criteria",
                quote=clause_text,
                start=c_start,
                end=c_end,
                risk_note="Define measurable QA, staging approval, and handoff deliverables before kickoff.",
            )

    questions = generate_fallback_questions(
        audit_items, prescan, profile=profile, raw_request=raw_request
    )
    return audit_items, draft_values, questions


_CATEGORY_QUESTIONS: dict[CategoryType, tuple[str, str, str]] = {
    "Deliverables": (
        "P1",
        "Which exact deliverables, pages, or screens are included in v1 (and what should wait for a later phase)?",
        "Deliverables scope is missing or underspecified.",
    ),
    "Features": (
        "P1",
        "What core user actions and integrations (forms, auth, payments, CMS, APIs) must work on day one?",
        "Required interactive features and integrations are not defined.",
    ),
    "Timeline": (
        "P1",
        "What is your target calendar launch date, and are there hard external milestones or review windows?",
        "Timeline is missing or anchored only to vague urgency terms.",
    ),
    "Constraints": (
        "P2",
        "Do you have a fixed budget range, required tech stack/platform, or specific device/accessibility requirements?",
        "Budget, technical stack, or device/compliance constraints were not provided.",
    ),
    "Responsibilities": (
        "P2",
        "Who is responsible for providing final copy, images/brand assets, domain/DNS access, and hosting setup?",
        "Content, asset, and infrastructure ownership is unstated.",
    ),
    "Definition of Done": (
        "P2",
        "What constitutes final sign-off (e.g., staging review, QA checklist, Lighthouse targets, documentation handoff)?",
        "Acceptance and handoff criteria are missing.",
    ),
}


def generate_fallback_questions(
    audit_items: list[AuditItem],
    prescan: PreScanResult,
    profile: Optional[ProjectProfile] = None,
    raw_request: str = "",
) -> list[ClientQuestion]:
    """Generate prioritized client questions directly tied to Missing/Unclear audit findings and profile blind spots."""
    questions: list[ClientQuestion] = []
    by_category: dict[str, AuditItem] = {}
    any_by_category: dict[str, AuditItem] = {}
    for item in audit_items:
        any_by_category.setdefault(item.category, item)
        if item.status != "Confirmed" and item.category not in by_category:
            by_category[item.category] = item

    q_index = 1
    seen_q_texts: set[str] = set()

    if profile is not None and profile.project_type != "auto" and raw_request:
        for bs in find_missing_blind_spots(profile, raw_request):
            linked = by_category.get(bs.category) or any_by_category.get(bs.category)
            q_key = bs.question.strip().lower()
            if q_key in seen_q_texts:
                continue
            seen_q_texts.add(q_key)
            questions.append(
                ClientQuestion(
                    id=f"q-{q_index}",
                    priority=bs.priority,
                    category=bs.category,
                    question=bs.question,
                    linked_audit_id=linked.id if linked else None,
                )
            )
            q_index += 1

    for cat, (default_prio, question_text, _) in _CATEGORY_QUESTIONS.items():
        linked = by_category.get(cat)
        if linked is not None or cat not in {item.category for item in audit_items}:
            q_key = question_text.strip().lower()
            if q_key in seen_q_texts:
                continue
            seen_q_texts.add(q_key)
            questions.append(
                ClientQuestion(
                    id=f"q-{q_index}",
                    priority=default_prio,  # type: ignore[arg-type]
                    category=cat,
                    question=question_text,
                    linked_audit_id=linked.id if linked else None,
                )
            )
            q_index += 1

    if prescan.vague_terms:
        sample_terms = ", ".join(dict.fromkeys(v.term for v in prescan.vague_terms[:4]))
        first_unclear = next((i.id for i in audit_items if i.status == "Unclear"), None)
        questions.append(
            ClientQuestion(
                id=f"q-{q_index}",
                priority="P3" if len(questions) >= 3 else "P2",
                category="Scope Clarity",
                question=f"You mentioned '{sample_terms}' — could you share 2–3 reference links or concrete benchmarks for what success looks like?",
                linked_audit_id=first_unclear,
            )
        )

    # Guarantee at least one question if everything somehow looked confirmed
    if not questions:
        questions.append(
            ClientQuestion(
                id="q-1",
                priority="P3",
                category=TO_BE_CONFIRMED,
                question="Are there any post-launch maintenance expectations or out-of-scope items we should document explicitly?",
                linked_audit_id=None,
            )
        )

    return questions
