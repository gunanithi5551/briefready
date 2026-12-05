"""BriefReady FastAPI entrypoint exposing /api/health and /api/analyze."""

from __future__ import annotations

import os
import time
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .assembler import assemble_response
from .fallback import run_deterministic_fallback
from .llm_extractor import extract_with_gemini
from .prescan import run_prescan
from .schemas import AnalyzeRequest, AnalyzeResponse, HealthResponse
from .verifier import verify_llm_audit_items

# Load repo-root .env if present (safe no-op in container or test runs without .env)
_ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(dotenv_path=_ROOT_ENV, override=False)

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
    """Return service liveness and pipeline mode summary."""
    return HealthResponse(status="ok", mode_default="llm_verified_or_fallback")


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    """Run the 3-stage anti-hallucination pipeline over raw client text."""
    started = time.perf_counter()
    raw_request = payload.raw_request

    # Stage 1: Deterministic Pre-Scan (Zero-LLM)
    prescan = run_prescan(raw_request)

    # Stage 2: Schema-Constrained Gemini Extraction (strict timeout, graceful None on failure)
    llm_result = await extract_with_gemini(raw_request, prescan)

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
        )

    fb_items, fb_draft_values, fb_questions = run_deterministic_fallback(raw_request, prescan)
    elapsed_ms = int((time.perf_counter() - started) * 1000)
    return assemble_response(
        mode="deterministic_fallback",
        processing_ms=elapsed_ms,
        original_text=raw_request,
        prescan=prescan,
        audit_items=fb_items,
        draft_values=fb_draft_values,
        fallback_questions=fb_questions,
    )
