"""Stage 3A — Deterministic substring grounding verifier against unmodified original_text."""

from __future__ import annotations

import re
from typing import Optional

from .schemas import AuditItem, LLMExtractedAuditItem, QuoteSpan

_CHAR_EQUIV: dict[str, str] = {
    "'": "['\u2018\u2019]",
    "\u2018": "['\u2018\u2019]",
    "\u2019": "['\u2018\u2019]",
    '"': '["\u201c\u201d]',
    "\u201c": '["\u201c\u201d]',
    "\u201d": '["\u201c\u201d]',
    "-": r"[-\u2013\u2014]",
    "\u2013": r"[-\u2013\u2014]",
    "\u2014": r"[-\u2013\u2014]",
}


def _token_to_regex(token: str) -> str:
    return "".join(_CHAR_EQUIV[ch] if ch in _CHAR_EQUIV else re.escape(ch) for ch in token)


def _build_flexible_token_pattern(quote: str) -> Optional[re.Pattern[str]]:
    """Build a whitespace- and punctuation-tolerant regex mapped back to original_text."""
    tokens = quote.strip().split()
    if not tokens:
        return None

    pattern_str = r"\s+".join(_token_to_regex(token) for token in tokens)
    return re.compile(pattern_str, re.IGNORECASE | re.MULTILINE)


def verify_quote_span(
    original_text: str,
    source_quote: Optional[str],
) -> tuple[bool, Optional[str], QuoteSpan]:
    """Verify source_quote exists in original_text and return (verified, exact_slice, QuoteSpan)."""
    if not source_quote or not source_quote.strip():
        return False, None, QuoteSpan(start=0, end=0)

    # 1. Exact substring match (fast path)
    exact_idx = original_text.find(source_quote)
    if exact_idx != -1:
        end = exact_idx + len(source_quote)
        return True, original_text[exact_idx:end], QuoteSpan(start=exact_idx, end=end)

    # 2. Exact match after trimming leading/trailing spaces on quote
    trimmed = source_quote.strip()
    trimmed_idx = original_text.find(trimmed)
    if trimmed_idx != -1:
        end = trimmed_idx + len(trimmed)
        return True, original_text[trimmed_idx:end], QuoteSpan(start=trimmed_idx, end=end)

    # 3. Normalized whitespace / punctuation / case-insensitive regex mapped back to exact slice
    flex_regex = _build_flexible_token_pattern(trimmed)
    if flex_regex is not None:
        match = flex_regex.search(original_text)
        if match is not None:
            start, end = match.start(), match.end()
            return True, original_text[start:end], QuoteSpan(start=start, end=end)

    return False, None, QuoteSpan(start=0, end=0)


def verify_llm_audit_items(
    original_text: str,
    extracted_items: list[LLMExtractedAuditItem],
) -> tuple[list[AuditItem], list[Optional[str]]]:
    """Ground all Stage 2 audit items against original_text and downgrade unverified Confirmed claims."""
    verified_items: list[AuditItem] = []
    verified_draft_values: list[Optional[str]] = []

    for idx, raw_item in enumerate(extracted_items, start=1):
        item_id = f"audit-{idx}"

        if raw_item.status == "Missing":
            verified_items.append(
                AuditItem(
                    id=item_id,
                    category=raw_item.category,
                    status="Missing",
                    summary=raw_item.summary.strip(),
                    source_quote=None,
                    quote_span=QuoteSpan(start=0, end=0),
                    quote_verified=True,
                    risk_note=raw_item.risk_note.strip(),
                )
            )
            verified_draft_values.append(None)
            continue

        is_verified, exact_quote, span = verify_quote_span(original_text, raw_item.source_quote)

        if is_verified and exact_quote is not None:
            status = raw_item.status
            risk_note = raw_item.risk_note.strip()
            draft_val = raw_item.draft_value.strip() if (status == "Confirmed" and raw_item.draft_value) else None
            verified_items.append(
                AuditItem(
                    id=item_id,
                    category=raw_item.category,
                    status=status,
                    summary=raw_item.summary.strip(),
                    source_quote=exact_quote,
                    quote_span=span,
                    quote_verified=True,
                    risk_note=risk_note,
                )
            )
            verified_draft_values.append(draft_val)
        else:
            # Anti-hallucination guard: never let ungrounded quotes enter Confirmed or draft_brief
            downgraded_note = (
                "Unverified quote blocked by grounding verifier: "
                "the claimed requirement could not be matched verbatim in the original request. "
                f"({raw_item.risk_note.strip()})"
            )
            verified_items.append(
                AuditItem(
                    id=item_id,
                    category=raw_item.category,
                    status="Unclear",
                    summary=f"[Unverified claim] {raw_item.summary.strip()}",
                    source_quote=None,
                    quote_span=QuoteSpan(start=0, end=0),
                    quote_verified=False,
                    risk_note=downgraded_note,
                )
            )
            verified_draft_values.append(None)

    return verified_items, verified_draft_values
