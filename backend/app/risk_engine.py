"""Hybrid Rule + LLM Scope Contradiction & Deterministic Risk-Scoring Engine."""

from __future__ import annotations

import re
from typing import Literal, Optional

from .profiles import ProjectProfile, find_missing_blind_spots
from .schemas import (
    AuditItem,
    CORE_CATEGORIES,
    CategoryType,
    LLMExtractedContradiction,
    RiskAssessment,
    RiskLevelType,
    ScopeContradiction,
)
from .verifier import verify_quote_span

_TIGHT_DEADLINE_RE = re.compile(
    r"\b(?:"
    r"this\s+(?:friday|thursday|wednesday|tuesday|monday|week|weekend)"
    r"|by\s+(?:tomorrow|tonight|today|friday|end\s+of\s+week|eow)"
    r"|tomorrow|tonight|ASAP|urgent(?:ly)?|rush|right\s+away|immediately"
    r"|(?:in|within|by)\s+[1-6]\s+days?"
    r"|\b[1-6][-\s]?day\b"
    r")\b",
    re.IGNORECASE,
)

_COMPLEX_FEATURE_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("auth", re.compile(r"\b(?:auth(?:entication)?|login|log\s*in|sign\s*up|oauth|sso)\b", re.IGNORECASE)),
    ("payments", re.compile(r"\b(?:payment(?:s)?|stripe|razorpay|paypal|checkout|billing|subscription)\b", re.IGNORECASE)),
    ("admin", re.compile(r"\b(?:admin(?:\s+panel)?|role-based|rbac|permissions?|multi-role)\b", re.IGNORECASE)),
    ("ai", re.compile(r"\b(?:ai|llm|gpt|chatbot|machine\s+learning|rag)\b", re.IGNORECASE)),
    ("dashboard", re.compile(r"\b(?:dashboard|analytics|reporting)\b", re.IGNORECASE)),
    ("booking", re.compile(r"\b(?:booking|calendar|scheduling)\b", re.IGNORECASE)),
    ("api", re.compile(r"\b(?:api\s+integration|webhook(?:s)?|third-party\s+api)\b", re.IGNORECASE)),
    ("ecommerce", re.compile(r"\b(?:e-?commerce|cart|inventory|cms)\b", re.IGNORECASE)),
)

_EXPLICIT_BUDGET_RE = re.compile(
    r"(?:[$€£₹]\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b|\b(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*(?:USD|EUR|GBP|INR|dollars)\b)",
    re.IGNORECASE,
)
_QUALITATIVE_TIGHT_BUDGET_RE = re.compile(
    r"\b(?:cheap|tight\s+budget|low\s+budget|small\s+budget|minimal\s+budget|shoestring)\b",
    re.IGNORECASE,
)
_MULTI_ROLE_OR_PAYMENT_RE = re.compile(
    r"\b(?:payment(?:s)?|stripe|razorpay|paypal|checkout|billing|subscription|admin(?:\s+panel)?|role-based|rbac|permissions?|multi-role|portal)\b",
    re.IGNORECASE,
)


def _find_match_with_source(
    pattern: re.Pattern[str],
    original_text: str,
    client_reply: Optional[str],
) -> Optional[tuple[str, list[int], Literal[1, 2]]]:
    """Find first regex match in original_text or client_reply with exact slice and message index."""
    match = pattern.search(original_text)
    if match is not None:
        return match.group(0), [match.start(), match.end()], 1
    if client_reply:
        match_reply = pattern.search(client_reply)
        if match_reply is not None:
            return match_reply.group(0), [match_reply.start(), match_reply.end()], 2
    return None


def _collect_complex_features(
    original_text: str,
    client_reply: Optional[str],
) -> list[tuple[str, str, list[int], Literal[1, 2]]]:
    """Collect distinct complex feature categories matched across Msg 1 and Msg 2."""
    found: list[tuple[str, str, list[int], Literal[1, 2]]] = []
    for label, pattern in _COMPLEX_FEATURE_PATTERNS:
        hit = _find_match_with_source(pattern, original_text, client_reply)
        if hit is not None:
            quote, span, msg_idx = hit
            found.append((label, quote, span, msg_idx))
    return found


def _find_tight_budget(
    original_text: str,
    client_reply: Optional[str],
) -> Optional[tuple[str, list[int], Literal[1, 2]]]:
    """Detect a tight explicit numeric budget (< 2500) or qualitative low-budget phrasing."""
    for msg_idx, text in ((1, original_text), (2, client_reply or "")):
        if not text:
            continue
        for match in _EXPLICIT_BUDGET_RE.finditer(text):
            raw_num = match.group(1) or match.group(3)
            k_suffix = match.group(2) or match.group(4)
            if not raw_num:
                continue
            amount = float(raw_num.replace(",", ""))
            if k_suffix:
                amount *= 1000.0
            if amount < 2500:
                return match.group(0), [match.start(), match.end()], msg_idx  # type: ignore[return-value]

        qual = _QUALITATIVE_TIGHT_BUDGET_RE.search(text)
        if qual is not None:
            return qual.group(0), [qual.start(), qual.end()], msg_idx  # type: ignore[return-value]
    return None


def detect_deterministic_contradictions(
    *,
    original_text: str,
    audit_items: list[AuditItem],
    client_reply: Optional[str] = None,
) -> list[ScopeContradiction]:
    """Run deterministic contradiction rules across Msg 1 (and Msg 2 when present)."""
    contradictions: list[ScopeContradiction] = []
    counter = 1

    def next_id() -> str:
        nonlocal counter
        cid = f"contra-{counter}"
        counter += 1
        return cid

    deadline_hit = _find_match_with_source(_TIGHT_DEADLINE_RE, original_text, client_reply)
    complex_features = _collect_complex_features(original_text, client_reply)

    # Rule 1: Tight/relative deadline paired with 4+ complex features
    if deadline_hit is not None and len(complex_features) >= 4:
        d_quote, d_span, d_msg = deadline_hit
        # Use the span from first to last complex feature in the same message if possible
        same_msg_feats = [f for f in complex_features if f[3] == d_msg] or complex_features
        target_msg = same_msg_feats[0][3]
        target_text = original_text if target_msg == 1 else (client_reply or "")
        min_start = min(f[2][0] for f in same_msg_feats if f[3] == target_msg)
        max_end = max(f[2][1] for f in same_msg_feats if f[3] == target_msg)
        if 0 <= min_start < max_end <= len(target_text) and (max_end - min_start) <= 240:
            feat_quote = target_text[min_start:max_end]
            feat_span = [min_start, max_end]
        else:
            _, feat_quote, feat_span, target_msg = same_msg_feats[0]

        feat_labels = ", ".join(f[0] for f in complex_features[:6])
        contradictions.append(
            ScopeContradiction(
                id=next_id(),
                severity="high",
                source="deterministic_rule",
                title="Aggressive deadline vs. multi-system feature scope",
                explanation=(
                    f"Urgent timeline ('{d_quote}') is paired with {len(complex_features)} complex capabilities "
                    f"({feat_labels}), creating high delivery and QA risk."
                ),
                quote_a=d_quote,
                span_a=d_span,
                source_message_a=d_msg,
                quote_b=feat_quote,
                span_b=feat_span,
                source_message_b=target_msg,
                recommended_resolution="Split into a phased v1 MVP or extend the launch deadline to match feature complexity.",
            )
        )

    # Rule 2: Tight explicit budget paired with multi-role or payment scope
    budget_hit = _find_tight_budget(original_text, client_reply)
    role_pay_hit = _find_match_with_source(_MULTI_ROLE_OR_PAYMENT_RE, original_text, client_reply)
    if budget_hit is not None and role_pay_hit is not None:
        b_quote, b_span, b_msg = budget_hit
        rp_quote, rp_span, rp_msg = role_pay_hit
        contradictions.append(
            ScopeContradiction(
                id=next_id(),
                severity="high",
                source="deterministic_rule",
                title="Tight budget vs. payment or multi-role scope",
                explanation=(
                    f"Constrained budget ('{b_quote}') conflicts with high-effort scope ('{rp_quote}') "
                    "requiring security, edge-case handling, and testing."
                ),
                quote_a=b_quote,
                span_a=b_span,
                source_message_a=b_msg,
                quote_b=rp_quote,
                span_b=rp_span,
                source_message_b=rp_msg,
                recommended_resolution="Defer payments or role-based access to Phase 2, or increase the budget ceiling.",
            )
        )

    # Rule 3: Urgent launch with missing/unclear approval or content owner
    if deadline_hit is not None:
        d_quote, d_span, d_msg = deadline_hit
        has_confirmed_owner = any(
            item.category == "Responsibilities" and item.status == "Confirmed"
            for item in audit_items
        )
        if not has_confirmed_owner:
            unclear_resp = next(
                (item for item in audit_items if item.category == "Responsibilities" and item.source_quote),
                None,
            )
            quote_b = unclear_resp.source_quote if unclear_resp else None
            span_b = (
                [unclear_resp.quote_span.start, unclear_resp.quote_span.end]
                if unclear_resp and unclear_resp.quote_span.end > unclear_resp.quote_span.start
                else None
            )
            msg_b: Literal[1, 2] = unclear_resp.source_message if unclear_resp else 1
            contradictions.append(
                ScopeContradiction(
                    id=next_id(),
                    severity="medium",
                    source="deterministic_rule",
                    title="Urgent launch without confirmed content or approval owner",
                    explanation=(
                        f"Timeline urgency ('{d_quote}') is stated, but Responsibilities/content ownership "
                        "is unconfirmed, risking launch-blocking handoff delays."
                    ),
                    quote_a=d_quote,
                    span_a=d_span,
                    source_message_a=d_msg,
                    quote_b=quote_b,
                    span_b=span_b,
                    source_message_b=msg_b,
                    recommended_resolution="Confirm who owns final copy, assets, and sign-off turnaround before kickoff.",
                )
            )

    # Rule 4: Unresolved Message 1 vs Message 2 conflicts
    for item in audit_items:
        if item.status != "Conflict":
            continue
        if item.conflict_details is not None:
            cd = item.conflict_details
            contradictions.append(
                ScopeContradiction(
                    id=next_id(),
                    severity="high",
                    source="deterministic_rule",
                    title=f"Message 1 vs. Message 2 conflict in {item.category}",
                    explanation=cd.summary,
                    quote_a=cd.msg1_quote,
                    span_a=[cd.msg1_span.start, cd.msg1_span.end],
                    source_message_a=1,
                    quote_b=cd.msg2_quote,
                    span_b=[cd.msg2_span.start, cd.msg2_span.end],
                    source_message_b=2,
                    recommended_resolution="Get written confirmation on whether Message 2 supersedes the original requirement.",
                )
            )
        else:
            contradictions.append(
                ScopeContradiction(
                    id=next_id(),
                    severity="high",
                    source="deterministic_rule",
                    title=f"Unresolved conflict in {item.category}",
                    explanation=item.summary,
                    quote_a=item.source_quote,
                    span_a=(
                        [item.quote_span.start, item.quote_span.end]
                        if item.quote_span.end > item.quote_span.start
                        else None
                    ),
                    source_message_a=item.source_message,
                    recommended_resolution="Clarify the conflicting requirement with the client before finalizing scope.",
                )
            )

    return contradictions


def verify_llm_contradictions(
    *,
    raw_contradictions: list[LLMExtractedContradiction],
    original_text: str,
    client_reply: Optional[str] = None,
    existing_contradictions: Optional[list[ScopeContradiction]] = None,
) -> list[ScopeContradiction]:
    """Verify Stage 2 LLM contradictions against original_text/client_reply; strip or downgrade unverified quotes."""
    verified: list[ScopeContradiction] = []
    existing_titles = {c.title.lower() for c in (existing_contradictions or [])}
    start_idx = len(existing_contradictions or []) + 1

    for raw in raw_contradictions:
        if raw.title.strip().lower() in existing_titles:
            continue

        def _verify_side(
            quote: Optional[str], msg_num: Literal[1, 2]
        ) -> tuple[bool, Optional[str], Optional[list[int]], Literal[1, 2]]:
            if not quote or not quote.strip():
                return True, None, None, msg_num
            target_text = client_reply if (msg_num == 2 and client_reply is not None) else original_text
            ok, exact, span = verify_quote_span(target_text, quote)
            if ok and exact is not None:
                return True, exact, [span.start, span.end], msg_num
            # Fallback check against the other message in case LLM mislabeled source_message
            if client_reply is not None:
                other_num: Literal[1, 2] = 1 if msg_num == 2 else 2
                other_text = original_text if other_num == 1 else client_reply
                ok2, exact2, span2 = verify_quote_span(other_text, quote)
                if ok2 and exact2 is not None:
                    return True, exact2, [span2.start, span2.end], other_num
            return False, None, None, msg_num

        ok_a, qa, sa, ma = _verify_side(raw.quote_a, raw.source_message_a)
        ok_b, qb, sb, mb = _verify_side(raw.quote_b, raw.source_message_b)

        # If both quotes were provided and neither verified, drop the hallucinated contradiction
        if raw.quote_a and raw.quote_b and not ok_a and not ok_b:
            continue

        severity = raw.severity
        if (raw.quote_a and not ok_a) or (raw.quote_b and not ok_b):
            severity = "medium"

        verified.append(
            ScopeContradiction(
                id=f"contra-{start_idx}",
                severity=severity,
                source="llm_verified",
                title=raw.title.strip(),
                explanation=raw.explanation.strip(),
                quote_a=qa,
                span_a=sa,
                source_message_a=ma,
                quote_b=qb,
                span_b=sb,
                source_message_b=mb,
                recommended_resolution=raw.recommended_resolution.strip(),
            )
        )
        start_idx += 1

    return verified


def _score_to_risk_level(score: int) -> RiskLevelType:
    if score < 25:
        return "Low"
    if score < 50:
        return "Moderate"
    if score < 75:
        return "High"
    return "Critical"


def compute_risk_assessment(
    *,
    profile: ProjectProfile,
    original_text: str,
    audit_items: list[AuditItem],
    client_reply: Optional[str] = None,
    raw_llm_contradictions: Optional[list[LLMExtractedContradiction]] = None,
    previous_score: Optional[int] = None,
) -> RiskAssessment:
    """Compute deterministic overall_score, risk_level, 6 category_scores, and merged contradictions."""
    det_contradictions = detect_deterministic_contradictions(
        original_text=original_text,
        audit_items=audit_items,
        client_reply=client_reply,
    )
    llm_contradictions = (
        verify_llm_contradictions(
            raw_contradictions=raw_llm_contradictions,
            original_text=original_text,
            client_reply=client_reply,
            existing_contradictions=det_contradictions,
        )
        if raw_llm_contradictions
        else []
    )
    all_contradictions = det_contradictions + llm_contradictions

    combined_text = f"{original_text}\n{client_reply}" if client_reply else original_text
    missing_blind_spots = find_missing_blind_spots(profile, combined_text)
    blind_spot_counts: dict[CategoryType, int] = {cat: 0 for cat in CORE_CATEGORIES}
    for bs in missing_blind_spots:
        blind_spot_counts[bs.category] += 1

    category_scores: dict[str, int] = {}
    for cat in CORE_CATEGORIES:
        cat_items = [item for item in audit_items if item.category == cat]
        if any(item.status == "Conflict" for item in cat_items):
            base = 90
        elif not cat_items or any(item.status == "Missing" for item in cat_items):
            base = 75
        elif any(item.status == "Unclear" or not item.quote_verified for item in cat_items):
            unclear_count = sum(
                1 for item in cat_items if item.status == "Unclear" or not item.quote_verified
            )
            base = min(70, 45 + max(0, unclear_count - 1) * 12)
        else:
            base = 10

        bs_penalty = blind_spot_counts[cat] * 8
        category_scores[cat] = max(0, min(100, base + bs_penalty))

    weighted_base = sum(
        category_scores[cat] * profile.category_weights.get(cat, 1.0 / len(CORE_CATEGORIES))
        for cat in CORE_CATEGORIES
    )
    contradiction_boost = sum(14 if c.severity == "high" else 7 for c in all_contradictions)
    overall_score = max(0, min(100, int(round(weighted_base + contradiction_boost))))

    return RiskAssessment(
        overall_score=overall_score,
        previous_score=previous_score,
        risk_level=_score_to_risk_level(overall_score),
        category_scores=category_scores,
        contradictions=all_contradictions,
    )
