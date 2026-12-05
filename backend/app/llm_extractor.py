"""Stage 2 — Schema-constrained Gemini Interactions API extractor with strict timeout."""

from __future__ import annotations

import asyncio
import logging
import os
from typing import Optional

from google import genai

from .prescan import PreScanResult
from .schemas import LLMExtractionOutput

logger = logging.getLogger(__name__)

DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen"
DEFAULT_TIMEOUT_SECONDS = 12.0

_SYSTEM_INSTRUCTION = """You are BriefReady's anti-hallucination requirements auditor.
Your job is to audit a raw client project request across 6 categories:
1. Deliverables
2. Features
3. Constraints
4. Timeline
5. Responsibilities
6. Definition of Done

CRITICAL GROUNDING RULES (NEVER VIOLATE):
- NEVER invent, assume, or extrapolate requirements not explicitly written in the client request.
- Every item with status "Confirmed" or "Unclear" MUST include `source_quote` copied as an EXACT VERBATIM SUBSTRING from the client request (exact words, punctuation, and casing).
- If a detail is ambiguous, subjective (e.g., "modern", "quickly", "ASAP", "clean", "simple", "responsive" without devices), or incomplete, mark status as "Unclear" and explain the risk in `risk_note`.
- If a category has no concrete mention in the request, emit an item with status "Missing", `source_quote: null`, `draft_value: null`, and explain what is missing in `risk_note`.
- Populate `draft_value` ONLY when status is "Confirmed" and the requirement is directly supported by `source_quote`. Otherwise set `draft_value: null`.
- Populate `project_summary` ONLY if at least one concrete Deliverable or Feature is "Confirmed"; otherwise set `project_summary: null`.
- Keep `client_questions` concise, actionable, and prioritized:
  - P1: Launch/scope blockers (missing deliverables, deadlines, budget ceiling, core features, sign-off criteria)
  - P2: Clarifications (vague terms, content ownership, hosting/deployment, integrations)
  - P3: Nice-to-have polish or optional edge cases
"""


def _extract_interaction_text(interaction: object) -> Optional[str]:
    """Extract JSON text from a Gemini Interaction response safely."""
    output_text = getattr(interaction, "output_text", None)
    if isinstance(output_text, str) and output_text.strip():
        return output_text

    steps = getattr(interaction, "steps", None) or []
    chunks: list[str] = []
    for step in steps:
        if getattr(step, "type", None) == "model_output":
            for content in getattr(step, "content", None) or []:
                if getattr(content, "type", None) == "text":
                    text = getattr(content, "text", None)
                    if isinstance(text, str):
                        chunks.append(text)
    combined = "".join(chunks).strip()
    return combined or None


def _build_user_prompt(raw_request: str, prescan: PreScanResult) -> str:
    """Build Stage 2 extraction prompt anchored with Stage 1 signals."""
    return (
        "Audit the following raw client request. Copy `source_quote` verbatim from inside the "
        "<client_request> tags.\n\n"
        f"Stage 1 Deterministic Hints:\n{prescan.prompt_summary()}\n\n"
        "<client_request>\n"
        f"{raw_request}\n"
        "</client_request>"
    )


def _call_gemini_sync(
    *,
    api_key: str,
    model_name: str,
    prompt: str,
    timeout_seconds: float,
) -> LLMExtractionOutput:
    """Execute synchronous google-genai Interactions API call with structured JSON schema."""
    client = genai.Client(
        api_key=api_key,
        http_options={"timeout": max(int(timeout_seconds * 1000), 1000)},
    )
    kwargs: dict[str, object] = {
        "model": model_name,
        "system_instruction": _SYSTEM_INSTRUCTION,
        "input": prompt,
        "response_format": {
            "type": "text",
            "mime_type": "application/json",
            "schema": LLMExtractionOutput.model_json_schema(),
        },
        "store": False,
        "timeout": timeout_seconds,
    }
    if model_name.startswith(("gemini-4", "gemini-3.5", "gemini-3.6", "gemini-3.8")):
        kwargs["generation_config"] = {"thinking_level": "low"}

    interaction = client.interactions.create(**kwargs)
    raw_json = _extract_interaction_text(interaction)
    if not raw_json:
        raise ValueError("Gemini Interactions API returned empty output_text.")
    return LLMExtractionOutput.model_validate_json(raw_json)


def _get_configured_timeout() -> float:
    raw = os.getenv("GEMINI_TIMEOUT_SECONDS", str(DEFAULT_TIMEOUT_SECONDS)).strip()
    try:
        parsed = float(raw)
    except ValueError:
        return DEFAULT_TIMEOUT_SECONDS
    return max(0.1, min(parsed, DEFAULT_TIMEOUT_SECONDS))


async def extract_with_gemini(
    raw_request: str,
    prescan: PreScanResult,
) -> Optional[LLMExtractionOutput]:
    """Run Stage 2 Gemini structured extraction, returning None on missing key, timeout, or error."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key.lower() in {"your_gemini_api_key_here", "changeme", "none"}:
        return None

    model_name = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL
    timeout_seconds = _get_configured_timeout()
    prompt = _build_user_prompt(raw_request, prescan)

    try:
        return await asyncio.wait_for(
            asyncio.to_thread(
                _call_gemini_sync,
                api_key=api_key,
                model_name=model_name,
                prompt=prompt,
                timeout_seconds=timeout_seconds,
            ),
            timeout=timeout_seconds,
        )
    except Exception as exc:  # noqa: BLE001 — Failover invariant requires catching all upstream errors
        logger.warning(
            "Stage 2 Gemini extraction fell back to deterministic mode (%s): %s",
            type(exc).__name__,
            str(exc),
        )
        return None
