"""BriefReady FastAPI entrypoint exposing /api/health and /api/analyze."""

from __future__ import annotations

import logging
import os
import time

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .assembler import assemble_response
from .fallback import run_deterministic_fallback
from .llm_extractor import (
    extract_reply_with_gemini,
    extract_with_gemini,
    get_configured_model,
    is_llm_configured,
    load_env_files,
)
from .prescan import run_prescan
from .profiles import resolve_project_profile
from .reply_analyzer import process_llm_reply, run_deterministic_reply_fallback
from .schemas import (
    AnalyzeReplyRequest,
    AnalyzeReplyResponse,
    AnalyzeRequest,
    AnalyzeResponse,
    HealthResponse,
)
from .verifier import verify_llm_audit_items

# Ensure app.* diagnostic logs appear visibly in Uvicorn stderr without breaking pytest caplog
_app_logger = logging.getLogger("app")
if not _app_logger.handlers and not logging.getLogger().handlers:
    _handler = logging.StreamHandler()
    _handler.setFormatter(logging.Formatter("%(levelname)s: %(name)s - %(message)s"))
    _app_logger.addHandler(_handler)
_app_logger.setLevel(logging.INFO)

# Load both repo-root .env and backend/.env reliably regardless of CWD
load_env_files()

app = FastAPI(
    title="BriefReady API",
    version="1.0.0",
    description="Evidence-backed scope auditing and anti-hallucination brief extraction API.",
)

_CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    """Return service liveness and non-secret LLM configuration status."""
    return HealthResponse(
        status="ok",
        llm_configured=is_llm_configured(),
        model=get_configured_model(),
    )


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    """Run the 3-stage anti-hallucination pipeline over raw client text."""
    started = time.perf_counter()
    raw_request = payload.raw_request

    # Stage 1: Deterministic Pre-Scan (Zero-LLM) + Project-Type Profile Resolution
    prescan = run_prescan(raw_request)
    profile = resolve_project_profile(payload.project_type, raw_request)

    # Stage 2: Schema-Constrained Gemini Extraction (retry chain + strict timeout)
    llm_result = await extract_with_gemini(raw_request, prescan, profile=profile)

    # Stage 3: Deterministic Quote Verification OR Graceful Deterministic Fallback
    if llm_result is not None:
        verified_items, verified_draft_values = verify_llm_audit_items(
            raw_request, llm_result.audit_items
        )
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        return assemble_response(
            mode="llm_verified",
            processing_ms=elapsed_ms,
            original_text=raw_request,
            prescan=prescan,
            audit_items=verified_items,
            draft_values=verified_draft_values,
            raw_llm_questions=llm_result.client_questions,
            llm_project_summary=llm_result.project_summary,
            profile=profile,
            raw_llm_contradictions=llm_result.contradictions,
        )

    fb_items, fb_draft_values, fb_questions = run_deterministic_fallback(
        raw_request, prescan, profile=profile
    )
    elapsed_ms = int((time.perf_counter() - started) * 1000)
    return assemble_response(
        mode="deterministic_fallback",
        processing_ms=elapsed_ms,
        original_text=raw_request,
        prescan=prescan,
        audit_items=fb_items,
        draft_values=fb_draft_values,
        fallback_questions=fb_questions,
        profile=profile,
    )


@app.post("/api/analyze/reply", response_model=AnalyzeReplyResponse)
async def analyze_reply(payload: AnalyzeReplyRequest) -> AnalyzeReplyResponse:
    """Analyze a follow-up client reply against current_analysis with strict anti-hallucination verification."""
    started = time.perf_counter()
    reply_prescan = run_prescan(payload.client_reply)
    profile = resolve_project_profile(
        payload.project_type, f"{payload.original_request}\n{payload.client_reply}"
    )

    llm_reply_result = await extract_reply_with_gemini(
        payload.original_request,
        payload.current_analysis,
        payload.client_reply,
        reply_prescan,
        profile=profile,
    )

    elapsed_ms = int((time.perf_counter() - started) * 1000)
    if llm_reply_result is not None:
        return process_llm_reply(
            processing_ms=elapsed_ms,
            original_request=payload.original_request,
            current_analysis=payload.current_analysis,
            client_reply=payload.client_reply,
            llm_output=llm_reply_result,
            profile=profile,
        )

    return run_deterministic_reply_fallback(
        processing_ms=elapsed_ms,
        original_request=payload.original_request,
        current_analysis=payload.current_analysis,
        client_reply=payload.client_reply,
        reply_prescan=reply_prescan,
        profile=profile,
    )
