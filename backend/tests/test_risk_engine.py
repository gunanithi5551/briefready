"""Tests for Round 3 Improvement 2: Project-Type Templates, Scope Contradictions, and Risk-Scoring Engine."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.profiles import PROFILES
from app.schemas import (
    AnalyzeReplyResponse,
    AnalyzeResponse,
    CORE_CATEGORIES,
    ProjectType,
)

client = TestClient(app)

EXPLICIT_PROJECT_TYPES: tuple[ProjectType, ...] = (
    "web_app",
    "marketing_website",
    "mobile_app",
    "internal_tool",
    "design_branding",
)


@pytest.mark.parametrize("project_type", EXPLICIT_PROJECT_TYPES)
def test_all_project_type_templates_inject_domain_blind_spots(
    monkeypatch, project_type: ProjectType
) -> None:
    """(a) All 5 explicit project-type templates inject their domain blind spots and questions."""
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)

    response = client.post(
        "/api/analyze",
        json={
            "raw_request": "Build something clean and modern for our business.",
            "project_type": project_type,
        },
    )
    assert response.status_code == 200
    parsed = AnalyzeResponse.model_validate(response.json())

    expected_labels = PROFILES[project_type].blind_spot_labels
    assert parsed.active_project_type == project_type
    assert parsed.profile_blind_spots_checked == expected_labels
    assert len(parsed.profile_blind_spots_checked) >= 4

    # Generic vague prompt triggers domain blind-spot questions from the active profile
    question_texts = {q.question for q in parsed.client_questions}
    profile_questions = {bs.question for bs in PROFILES[project_type].blind_spots}
    assert question_texts & profile_questions


def test_contradictory_scope_yields_high_or_critical_risk_and_verified_spans(
    monkeypatch,
) -> None:
    """(b) Auth + admin + payments + AI + 'this Friday' + tight budget -> High/Critical & verified spans."""
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)

    raw_request = (
        "We need a SaaS web app with login authentication, an admin panel with role-based permissions, "
        "Stripe payments, and an AI chatbot. Launch is this Friday on a tight budget of $800."
    )
    response = client.post(
        "/api/analyze",
        json={"raw_request": raw_request, "project_type": "web_app"},
    )
    assert response.status_code == 200
    parsed = AnalyzeResponse.model_validate(response.json())

    assert parsed.risk_assessment.risk_level in {"High", "Critical"}
    assert parsed.risk_assessment.overall_score >= 55
    assert parsed.risk_assessment.previous_score is None
    assert set(parsed.risk_assessment.category_scores.keys()) == set(CORE_CATEGORIES)

    det_contradictions = [
        c for c in parsed.risk_assessment.contradictions if c.source == "deterministic_rule"
    ]
    assert len(det_contradictions) >= 1

    for c in det_contradictions:
        if c.quote_a is not None and c.span_a is not None:
            source_text_a = raw_request if c.source_message_a == 1 else ""
            assert source_text_a[c.span_a[0] : c.span_a[1]] == c.quote_a
        if c.quote_b is not None and c.span_b is not None:
            source_text_b = raw_request if c.source_message_b == 1 else ""
            assert source_text_b[c.span_b[0] : c.span_b[1]] == c.quote_b


def test_analyze_reply_lowers_risk_score_and_sets_previous_score(monkeypatch) -> None:
    """(c) /api/analyze/reply lowers overall_score and sets previous_score when Msg 2 resolves gaps."""
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)

    msg1 = "Build a modern web app for our team quickly."
    resp1 = client.post(
        "/api/analyze",
        json={"raw_request": msg1, "project_type": "web_app"},
    )
    assert resp1.status_code == 200
    initial = AnalyzeResponse.model_validate(resp1.json())
    assert initial.risk_assessment.previous_score is None

    msg2 = (
        "Deliverables: responsive React web app with email/password login and basic admin role, "
        "deployed to Vercel with PostgreSQL database owned by us. "
        "Budget is $12,000 USD. Timeline: launch on May 30, 2026. "
        "Responsibilities: we provide all copy, brand assets, and hosting credentials. "
        "Definition of Done: staging QA sign-off including error states and mobile breakpoints."
    )
    resp2 = client.post(
        "/api/analyze/reply",
        json={
            "original_request": msg1,
            "current_analysis": initial.model_dump(),
            "client_reply": msg2,
            "project_type": "web_app",
        },
    )
    assert resp2.status_code == 200
    updated = AnalyzeReplyResponse.model_validate(resp2.json())

    assert updated.risk_assessment.previous_score == initial.risk_assessment.overall_score
    assert updated.risk_assessment.overall_score < initial.risk_assessment.overall_score


def test_deterministic_fallback_parity_for_analyze_and_reply(monkeypatch) -> None:
    """(d) Deterministic fallback emits complete RiskAssessment & profile metadata on both endpoints."""
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)

    msg1 = "Need a marketing website with a hero section and pricing page ASAP."
    resp1 = client.post(
        "/api/analyze",
        json={"raw_request": msg1, "project_type": "auto"},
    )
    assert resp1.status_code == 200
    initial = AnalyzeResponse.model_validate(resp1.json())

    assert initial.mode == "deterministic_fallback"
    assert initial.active_project_type == "marketing_website"
    assert initial.profile_blind_spots_checked == PROFILES["marketing_website"].blind_spot_labels
    assert 0 <= initial.risk_assessment.overall_score <= 100
    assert initial.risk_assessment.previous_score is None
    assert set(initial.risk_assessment.category_scores.keys()) == set(CORE_CATEGORIES)

    msg2 = "Target launch is June 15, 2026 and budget is $6,000 USD. We will provide copy and photos."
    resp2 = client.post(
        "/api/analyze/reply",
        json={
            "original_request": msg1,
            "current_analysis": initial.model_dump(),
            "client_reply": msg2,
            "project_type": "auto",
        },
    )
    assert resp2.status_code == 200
    updated = AnalyzeReplyResponse.model_validate(resp2.json())

    assert updated.mode == "deterministic_fallback"
    assert updated.active_project_type == "marketing_website"
    assert updated.profile_blind_spots_checked == PROFILES["marketing_website"].blind_spot_labels
    assert 0 <= updated.risk_assessment.overall_score <= 100
    assert updated.risk_assessment.previous_score == initial.risk_assessment.overall_score
    assert set(updated.risk_assessment.category_scores.keys()) == set(CORE_CATEGORIES)
