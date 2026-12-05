"""Stage 2 — Schema-constrained Gemini Interactions API extractor with retry & failover."""

from __future__ import annotations

import asyncio
import logging
import os
import re
import time
from pathlib import Path
from typing import Optional

from dotenv import dotenv_values
from pydantic import ValidationError

from .prescan import PreScanResult
from .schemas import LLMExtractionOutput

try:
    from google import genai
    from google.genai import errors as genai_errors

    _GENAI_IMPORT_ERROR: Optional[Exception] = None
except Exception as exc:  # noqa: BLE001
    genai = None  # type: ignore[assignment]
    genai_errors = None  # type: ignore[assignment]
    _GENAI_IMPORT_ERROR = exc

logger = logging.getLogger(__name__)

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
FALLBACK_GEMINI_MODEL = "gemini-3.8-flash"
DEFAULT_TIMEOUT_SECONDS = 12.0
RETRYABLE_HTTP_STATUSES = frozenset({404, 429, 503})
_PLACEHOLDER_KEYS = frozenset({"", "your_gemini_api_key_here", "changeme", "none", "null"})
_STATUS_CODE_RE = re.compile(r"\b(404|429|503)\b")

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
    if genai is None:
        raise ImportError(f"google-genai package unavailable: {_GENAI_IMPORT_ERROR}")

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
    raw = clean_env_value(os.getenv("GEMINI_TIMEOUT_SECONDS")) or str(DEFAULT_TIMEOUT_SECONDS)
    try:
        parsed = float(raw)
    except ValueError:
        return DEFAULT_TIMEOUT_SECONDS
    return max(0.1, min(parsed, DEFAULT_TIMEOUT_SECONDS))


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


async def extract_with_gemini(
    raw_request: str,
    prescan: PreScanResult,
) -> Optional[LLMExtractionOutput]:
    """Run Stage 2 Gemini extraction with automatic retry on 404/429/503 and explicit fallback diagnostics."""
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

    primary_model = get_configured_model()
    models_to_try = [primary_model]
    if primary_model != FALLBACK_GEMINI_MODEL:
        models_to_try.append(FALLBACK_GEMINI_MODEL)

    total_timeout = _get_configured_timeout()
    deadline = time.monotonic() + total_timeout
    prompt = _build_user_prompt(raw_request, prescan)

    for idx, model_name in enumerate(models_to_try):
        remaining = deadline - time.monotonic()
        if remaining <= 0.05:
            logger.warning(
                "Fallback triggered [timeout_budget_exhausted]: Exceeded %.2fs total timeout before calling model=%s.",
                total_timeout,
                model_name,
            )
            return None

        try:
            return await asyncio.wait_for(
                asyncio.to_thread(
                    _call_gemini_sync,
                    api_key=api_key,
                    model_name=model_name,
                    prompt=prompt,
                    timeout_seconds=remaining,
                ),
                timeout=remaining,
            )
        except ValidationError as exc:
            logger.warning(
                "Fallback triggered [schema_validation_error] on model=%s (%s): %s",
                model_name,
                type(exc).__name__,
                exc,
            )
            return None
        except (TimeoutError, asyncio.TimeoutError) as exc:
            logger.warning(
                "Fallback triggered [timeout] on model=%s after %.2fs (%s): %s",
                model_name,
                total_timeout,
                type(exc).__name__,
                exc,
            )
            return None
        except Exception as exc:  # noqa: BLE001 — Failover invariant requires catching all upstream errors
            status_code = _extract_status_code(exc)
            is_retryable_api_error = (
                status_code in RETRYABLE_HTTP_STATUSES
                and idx + 1 < len(models_to_try)
                and (deadline - time.monotonic()) > 0.5
            )
            if is_retryable_api_error:
                logger.warning(
                    "Gemini model=%s returned HTTP %s (%s: %s); retrying with fallback model=%s.",
                    model_name,
                    status_code,
                    type(exc).__name__,
                    exc,
                    models_to_try[idx + 1],
                )
                continue

            if genai_errors is not None and isinstance(exc, genai_errors.APIError):
                logger.warning(
                    "Fallback triggered [api_error status=%s] on model=%s (%s): %s",
                    status_code,
                    model_name,
                    type(exc).__name__,
                    exc,
                )
            else:
                logger.warning(
                    "Fallback triggered [%s status=%s] on model=%s: %s",
                    type(exc).__name__,
                    status_code,
                    model_name,
                    exc,
                )
            return None

    return None
