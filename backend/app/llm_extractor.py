"""Stage 2 — Schema-constrained Gemini Interactions API extractor with fast pool rotation."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import time
from pathlib import Path
from typing import Callable, Optional, TypeVar

from dotenv import dotenv_values
from pydantic import BaseModel, ValidationError

from .prescan import PreScanResult
from .profiles import ProjectProfile, format_profile_prompt_section
from .schemas import AnalyzeResponse, LLMExtractionOutput, LLMReplyExtractionOutput

try:
    from google import genai
    from google.genai import errors as genai_errors
    from google.genai import types as genai_types

    _GENAI_IMPORT_ERROR: Optional[Exception] = None
except Exception as exc:  # noqa: BLE001
    genai = None  # type: ignore[assignment]
    genai_errors = None  # type: ignore[assignment]
    genai_types = None  # type: ignore[assignment]
    _GENAI_IMPORT_ERROR = exc

logger = logging.getLogger(__name__)

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
ROTATION_FALLBACK_MODELS: tuple[str, ...] = (
    "gemini-3.8-flash",
    "gemini-2.5-flash-lite",
)
PER_MODEL_TIMEOUT_SECONDS = 6.0
DEFAULT_TOTAL_TIMEOUT_SECONDS = 18.0
RETRYABLE_HTTP_STATUSES = frozenset({404, 429, 500, 502, 503, 504})
_PLACEHOLDER_KEYS = frozenset({"", "your_gemini_api_key_here", "changeme", "none", "null"})
_STATUS_CODE_RE = re.compile(r"\b(404|429|500|502|503|504)\b")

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
- SHORT GREETINGS & NON-SCOPE INPUTS: If the request is a short greeting, chitchat, or non-scope question (e.g., "hello", "hi", "can you do that") with no stated project scope:
  - Return ALL 6 categories (`Deliverables`, `Features`, `Constraints`, `Timeline`, `Responsibilities`, `Definition of Done`) with `status: "Missing"`, `source_quote: null`, `draft_value: null`, and a concise `risk_note`.
  - Set `project_summary: null`.
  - Return 4 `P1` discovery questions asking for concrete deliverables/pages, core features, target launch deadline, and budget/technical constraints.
- Keep `client_questions` concise, actionable, and prioritized:
  - P1: Launch/scope blockers (missing deliverables, deadlines, budget ceiling, core features, sign-off criteria)
  - P2: Clarifications (vague terms, content ownership, hosting/deployment, integrations)
  - P3: Nice-to-have polish or optional edge cases
- CONTRADICTIONS: Populate `contradictions` only when you detect genuine scope/timeline/budget/ownership trade-offs or conflicting expectations. Copy `quote_a` and `quote_b` as EXACT VERBATIM SUBSTRINGS from the client request (or set to null if one side is an unstated gap).
"""

_REPLY_SYSTEM_INSTRUCTION = """You are BriefReady's anti-hallucination requirements diff auditor.
You are given:
1. The original client request (Msg 1)
2. The current audited analysis (audit items, draft brief, and open client questions)
3. A follow-up client reply (Msg 2) inside <client_reply> tags

CRITICAL GROUNDING RULES (NEVER VIOLATE):
- Extract ONLY facts explicitly stated in <client_reply>. NEVER invent, assume, or extrapolate requirements.
- Every finding in `reply_findings` and every item in `answered_questions` MUST include `source_quote` copied as an EXACT VERBATIM SUBSTRING from <client_reply> (exact words, punctuation, and casing).
- Use `action: "resolve_gap"` when Msg 2 answers a `Missing` or `Unclear` audit item or `"To be confirmed"` brief field.
- Use `action: "add_new"` when Msg 2 introduces a new concrete requirement, deliverable, feature, or constraint not already in Msg 1.
- Use `action: "conflict"` ONLY when Msg 2 directly contradicts an existing `Confirmed` Msg 1 fact (e.g., budget, timeline, page count, or core deliverable). Set `conflicting_audit_id` to that Msg 1 audit item's `id` and provide a concise `conflict_summary`.
- If a statement in Msg 2 is subjective or ambiguous, set `status: "Unclear"` and `draft_value: null`.
- Populate `draft_value` ONLY when `status: "Confirmed"` and directly supported by `source_quote`.
- In `answered_questions`, map each resolved `question_id` from `current_analysis.client_questions` to the exact verbatim `source_quote` in <client_reply> that answers it.
- CONTRADICTIONS: Populate `contradictions` for any nuanced trade-offs or conflicts between Msg 1 and Msg 2 (set `source_message_a`/`source_message_b` to 1 or 2 and copy `quote_a`/`quote_b` verbatim from the corresponding message).
"""


def clean_env_value(raw: Optional[str]) -> str:
    """Strip surrounding whitespace and matching quote pairs from an environment value."""
    if not raw:
        return ""
    cleaned = raw.strip()
    while len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in ('"', "'"):
        cleaned = cleaned[1:-1].strip()
    return cleaned


def load_env_files() -> list[Path]:
    """Load root .env and backend/.env without overwriting pre-set non-empty OS env vars."""
    backend_dir = Path(__file__).resolve().parents[1]
    root_dir = Path(__file__).resolve().parents[2]
    loaded: list[Path] = []

    for env_path in (root_dir / ".env", backend_dir / ".env"):
        if not env_path.is_file():
            continue
        loaded.append(env_path)
        values = dotenv_values(env_path)
        for key, val in values.items():
            if not key or val is None:
                continue
            cleaned = clean_env_value(val)
            if cleaned and not clean_env_value(os.environ.get(key)):
                os.environ[key] = cleaned

    return loaded


def get_api_key() -> str:
    """Return cleaned GEMINI_API_KEY (or fallback LLM_API_KEY), empty string if unset/placeholder."""
    for env_name in ("GEMINI_API_KEY", "LLM_API_KEY"):
        candidate = clean_env_value(os.getenv(env_name))
        if candidate and candidate.lower() not in _PLACEHOLDER_KEYS:
            return candidate
    return ""


def get_configured_model() -> str:
    """Return cleaned GEMINI_MODEL defaulting to gemini-3.5-flash-lite."""
    return clean_env_value(os.getenv("GEMINI_MODEL")) or DEFAULT_GEMINI_MODEL


def build_model_rotation_chain() -> list[str]:
    """Return ordered list of distinct models across separate capacity pools."""
    primary = get_configured_model()
    chain = [primary]
    for candidate in ROTATION_FALLBACK_MODELS:
        if candidate not in chain:
            chain.append(candidate)
    return chain


def is_llm_configured() -> bool:
    """Return True when a non-placeholder Gemini API key and SDK are available."""
    return _GENAI_IMPORT_ERROR is None and bool(get_api_key())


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


def _build_user_prompt(
    raw_request: str,
    prescan: PreScanResult,
    profile: Optional[ProjectProfile] = None,
) -> str:
    """Build Stage 2 extraction prompt anchored with Stage 1 signals and active profile blind spots."""
    profile_block = f"{format_profile_prompt_section(profile)}\n\n" if profile is not None else ""
    return (
        "Audit the following raw client request. Copy `source_quote` verbatim from inside the "
        "<client_request> tags.\n\n"
        f"{profile_block}"
        f"Stage 1 Deterministic Hints:\n{prescan.prompt_summary()}\n\n"
        "<client_request>\n"
        f"{raw_request}\n"
        "</client_request>"
    )


def _build_reply_user_prompt(
    original_request: str,
    current_analysis: AnalyzeResponse,
    client_reply: str,
    reply_prescan: PreScanResult,
    profile: Optional[ProjectProfile] = None,
) -> str:
    """Build Stage 2 reply-diff prompt anchored with Msg 1 analysis, profile blind spots, and Stage 1 hints."""
    compact_items = [
        {
            "id": item.id,
            "category": item.category,
            "status": item.status,
            "summary": item.summary,
            "source_quote": item.source_quote,
        }
        for item in current_analysis.audit_items
    ]
    compact_questions = [
        {
            "id": q.id,
            "category": q.category,
            "priority": q.priority,
            "question": q.question,
            "resolved": q.resolved,
        }
        for q in current_analysis.client_questions
    ]
    profile_block = f"{format_profile_prompt_section(profile)}\n\n" if profile is not None else ""
    return (
        "Analyze the follow-up <client_reply> against the existing analysis. "
        "Copy every `source_quote` verbatim from inside <client_reply>.\n\n"
        f"{profile_block}"
        f"<original_request>\n{original_request}\n</original_request>\n\n"
        f"Current Audit Items:\n{json.dumps(compact_items, ensure_ascii=False)}\n\n"
        f"Current Draft Brief:\n{current_analysis.draft_brief.model_dump_json()}\n\n"
        f"Open Client Questions:\n{json.dumps(compact_questions, ensure_ascii=False)}\n\n"
        f"Stage 1 Deterministic Hints on Reply:\n{reply_prescan.prompt_summary()}\n\n"
        f"<client_reply>\n{client_reply}\n</client_reply>"
    )


_TModel = TypeVar("_TModel", bound=BaseModel)


def _call_gemini_sync_schema(
    *,
    api_key: str,
    model_name: str,
    system_instruction: str,
    prompt: str,
    response_schema: type[_TModel],
    timeout_seconds: float,
) -> _TModel:
    """Execute synchronous google-genai Interactions API call for any Pydantic schema."""
    if genai is None or genai_types is None:
        raise ImportError(f"google-genai package unavailable: {_GENAI_IMPORT_ERROR}")

    http_options = genai_types.HttpOptions(
        timeout=max(int(timeout_seconds * 1000), 1000),
        retry_options=genai_types.HttpRetryOptions(
            attempts=1,
            http_status_codes=[],
        ),
    )
    client = genai.Client(api_key=api_key, http_options=http_options)

    kwargs: dict[str, object] = {
        "model": model_name,
        "system_instruction": system_instruction,
        "input": prompt,
        "response_format": {
            "type": "text",
            "mime_type": "application/json",
            "schema": response_schema.model_json_schema(),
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
    return response_schema.model_validate_json(raw_json)


def _call_gemini_sync(
    *,
    api_key: str,
    model_name: str,
    prompt: str,
    timeout_seconds: float,
) -> LLMExtractionOutput:
    """Execute synchronous google-genai Interactions API call with internal SDK retries disabled."""
    return _call_gemini_sync_schema(
        api_key=api_key,
        model_name=model_name,
        system_instruction=_SYSTEM_INSTRUCTION,
        prompt=prompt,
        response_schema=LLMExtractionOutput,
        timeout_seconds=timeout_seconds,
    )


def _call_gemini_reply_sync(
    *,
    api_key: str,
    model_name: str,
    prompt: str,
    timeout_seconds: float,
) -> LLMReplyExtractionOutput:
    """Execute synchronous google-genai Interactions API call for client_reply extraction."""
    return _call_gemini_sync_schema(
        api_key=api_key,
        model_name=model_name,
        system_instruction=_REPLY_SYSTEM_INSTRUCTION,
        prompt=prompt,
        response_schema=LLMReplyExtractionOutput,
        timeout_seconds=timeout_seconds,
    )


def _get_per_attempt_timeout_cap() -> float:
    raw = clean_env_value(os.getenv("GEMINI_TIMEOUT_SECONDS"))
    if not raw:
        return PER_MODEL_TIMEOUT_SECONDS
    try:
        parsed = float(raw)
    except ValueError:
        return PER_MODEL_TIMEOUT_SECONDS
    return max(0.1, min(parsed, PER_MODEL_TIMEOUT_SECONDS))


def _get_total_timeout_budget() -> float:
    raw = clean_env_value(os.getenv("GEMINI_TOTAL_TIMEOUT_SECONDS"))
    if not raw:
        return DEFAULT_TOTAL_TIMEOUT_SECONDS
    try:
        parsed = float(raw)
    except ValueError:
        return DEFAULT_TOTAL_TIMEOUT_SECONDS
    return max(0.1, min(parsed, DEFAULT_TOTAL_TIMEOUT_SECONDS))


def _extract_status_code(exc: Exception) -> Optional[int]:
    """Extract numeric HTTP status code from google-genai APIError or similar exceptions."""
    for attr in ("code", "status_code"):
        val = getattr(exc, attr, None)
        if isinstance(val, int):
            return val
    response = getattr(exc, "response", None)
    resp_status = getattr(response, "status_code", None)
    if isinstance(resp_status, int):
        return resp_status
    match = _STATUS_CODE_RE.search(str(exc))
    if match:
        return int(match.group(1))
    return None


def _is_timeout_exception(exc: Exception) -> bool:
    return isinstance(exc, (TimeoutError, asyncio.TimeoutError)) or "timeout" in type(exc).__name__.lower()


async def _run_with_model_rotation(
    prompt: str,
    sync_caller: Callable[..., _TModel],
) -> Optional[_TModel]:
    """Run a Gemini extraction call across 3 model pools with 6s per-model timeout and 18s total budget."""
    if _GENAI_IMPORT_ERROR is not None:
        logger.warning(
            "Fallback triggered [import_error]: google-genai could not be imported (%s: %s)",
            type(_GENAI_IMPORT_ERROR).__name__,
            _GENAI_IMPORT_ERROR,
        )
        return None

    api_key = get_api_key()
    if not api_key:
        logger.warning(
            "Fallback triggered [missing_api_key]: Neither GEMINI_API_KEY nor LLM_API_KEY is configured in environment or .env files."
        )
        return None

    models_to_try = build_model_rotation_chain()
    per_attempt_cap = _get_per_attempt_timeout_cap()
    total_timeout = _get_total_timeout_budget()
    deadline = time.monotonic() + total_timeout

    for idx, model_name in enumerate(models_to_try):
        remaining = deadline - time.monotonic()
        if remaining <= 0.05:
            logger.warning(
                "Fallback triggered [timeout_budget_exhausted]: Exhausted %.2fs overall budget before calling model=%s.",
                total_timeout,
                model_name,
            )
            return None

        attempt_timeout = min(per_attempt_cap, remaining)
        attempt_started = time.monotonic()
        has_next = idx + 1 < len(models_to_try)

        try:
            return await asyncio.wait_for(
                asyncio.to_thread(
                    sync_caller,
                    api_key=api_key,
                    model_name=model_name,
                    prompt=prompt,
                    timeout_seconds=attempt_timeout,
                ),
                timeout=attempt_timeout,
            )
        except ValidationError as exc:
            elapsed_ms = int((time.monotonic() - attempt_started) * 1000)
            logger.warning(
                "Fallback triggered [schema_validation_error] on model=%s elapsed=%dms (%s): %s",
                model_name,
                elapsed_ms,
                type(exc).__name__,
                exc,
            )
            return None
        except Exception as exc:  # noqa: BLE001 — Failover invariant requires catching all upstream errors
            elapsed_ms = int((time.monotonic() - attempt_started) * 1000)
            status_code = _extract_status_code(exc)
            is_timeout = _is_timeout_exception(exc)
            is_retryable = is_timeout or (status_code in RETRYABLE_HTTP_STATUSES)

            if is_retryable and has_next and (deadline - time.monotonic()) > 0.1:
                reason = f"HTTP {status_code}" if status_code is not None else "TimeoutError"
                logger.warning(
                    "Gemini model=%s failed (%s, elapsed=%dms, %s: %s); rotating immediately to %s.",
                    model_name,
                    reason,
                    elapsed_ms,
                    type(exc).__name__,
                    exc,
                    models_to_try[idx + 1],
                )
                continue

            if genai_errors is not None and isinstance(exc, genai_errors.APIError):
                logger.warning(
                    "Fallback triggered [api_error model=%s status=%s elapsed=%dms] (%s): %s",
                    model_name,
                    status_code,
                    elapsed_ms,
                    type(exc).__name__,
                    exc,
                )
            else:
                logger.warning(
                    "Fallback triggered [model=%s status=%s elapsed=%dms] (%s): %s",
                    model_name,
                    status_code if status_code is not None else ("timeout" if is_timeout else "error"),
                    elapsed_ms,
                    type(exc).__name__,
                    exc,
                )
            return None

    return None


async def extract_with_gemini(
    raw_request: str,
    prescan: PreScanResult,
    profile: Optional[ProjectProfile] = None,
) -> Optional[LLMExtractionOutput]:
    """Run Stage 2 Gemini extraction across 3 model pools with 6s per-model timeout and 18s total budget."""
    prompt = _build_user_prompt(raw_request, prescan, profile=profile)
    return await _run_with_model_rotation(prompt, _call_gemini_sync)


async def extract_reply_with_gemini(
    original_request: str,
    current_analysis: AnalyzeResponse,
    client_reply: str,
    reply_prescan: PreScanResult,
    profile: Optional[ProjectProfile] = None,
) -> Optional[LLMReplyExtractionOutput]:
    """Run Stage 2 Gemini reply-diff extraction across 3 model pools."""
    prompt = _build_reply_user_prompt(
        original_request,
        current_analysis,
        client_reply,
        reply_prescan,
        profile=profile,
    )
    return await _run_with_model_rotation(prompt, _call_gemini_reply_sync)
