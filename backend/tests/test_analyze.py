"""Phase 1 Verification Gate tests for BriefReady backend API & 3-stage pipeline."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app
from app.schemas import (
    AnalyzeResponse,
    CORE_CATEGORIES,
    LLMExtractedAuditItem,
    LLMExtractedQuestion,
    LLMExtractionOutput,
    TO_BE_CONFIRMED,
)

client = TestClient(app)


def test_health_endpoint(monkeypatch) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)

    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "llm_configured": False,
        "model": "gemini-3.5-flash-lite",
    }

    monkeypatch.setenv("LLM_API_KEY", '  "sk-quoted-key"  ')
    monkeypatch.setenv("GEMINI_MODEL", " 'gemini-3.8-flash' ")
    configured_resp = client.get("/api/health")
    assert configured_resp.status_code == 200
    assert configured_resp.json() == {
        "status": "ok",
        "llm_configured": True,
        "model": "gemini-3.8-flash",
    }
    assert "sk-quoted-key" not in configured_resp.text


def test_vague_one_liner_flags_terms_locks_brief_and_outputs_questions(monkeypatch) -> None:
    """Gate 1: 'Build a modern website quickly' flags 'modern' and 'quickly', locks TBC fields, and emits questions."""
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    text = "Build a modern website quickly"

    response = client.post("/api/analyze", json={"raw_request": text})
    assert response.status_code == 200

    parsed = AnalyzeResponse.model_validate(response.json())
    assert parsed.mode == "deterministic_fallback"
    assert parsed.original_text == text

    vague_map = {v.term.lower(): v for v in parsed.vague_terms}
    assert "modern" in vague_map
    assert "quickly" in vague_map
    for term in parsed.vague_terms:
        assert parsed.original_text[term.start : term.end] == term.term
        assert term.why_risky

    # Unresolved fields must strictly lock to 'To be confirmed'
    assert parsed.draft_brief.project_summary == TO_BE_CONFIRMED
    assert parsed.draft_brief.deliverables == []
    assert parsed.draft_brief.confirmed_features == []
    assert parsed.draft_brief.constraints == TO_BE_CONFIRMED
    assert parsed.draft_brief.timeline == TO_BE_CONFIRMED
    assert parsed.draft_brief.responsibilities == TO_BE_CONFIRMED
    assert parsed.draft_brief.definition_of_done == TO_BE_CONFIRMED

    # All 6 core categories covered & prioritized questions present
    categories = {item.category for item in parsed.audit_items}
    assert categories == set(CORE_CATEGORIES)
    assert len(parsed.client_questions) >= 3
    assert any(q.priority == "P1" for q in parsed.client_questions)


def test_fabricated_llm_quote_is_caught_and_blocked_from_brief(monkeypatch) -> None:
    """Gate 2: Mocked LLM with fabricated source_quote is downgraded and blocked from Confirmed brief."""
    raw = "Need a landing page with a contact form. Launch date TBD."

    fake_llm_output = LLMExtractionOutput(
        project_summary="Landing page with Stripe billing and AI chatbot launching May 1.",
        audit_items=[
            LLMExtractedAuditItem(
                category="Deliverables",
                status="Confirmed",
                summary="Single landing page",
                source_quote="landing page",
                risk_note="Confirm section count and copy readiness.",
                draft_value="Landing page",
            ),
            LLMExtractedAuditItem(
                category="Features",
                status="Confirmed",
                summary="AI chatbot and Stripe billing",
                source_quote="includes Stripe subscriptions and an AI chatbot assistant",
                risk_note="Payment keys required.",
                draft_value="Stripe subscriptions and AI chatbot",
            ),
            LLMExtractedAuditItem(
                category="Timeline",
                status="Confirmed",
                summary="Hard launch on May 1",
                source_quote="must launch by May 1st sharp",
                risk_note="Tight deadline.",
                draft_value="May 1st",
            ),
        ],
        client_questions=[
            LLMExtractedQuestion(
                priority="P1",
                category="Timeline",
                question="What is your target launch date?",
            )
        ],
    )

    async def mock_extract(*_args, **_kwargs):
        return fake_llm_output

    monkeypatch.setattr("app.main.extract_with_gemini", mock_extract)

    response = client.post("/api/analyze", json={"raw_request": raw})
    assert response.status_code == 200
    parsed = AnalyzeResponse.model_validate(response.json())
    assert parsed.mode == "llm_verified"

    # Grounded deliverable passes
    assert parsed.draft_brief.deliverables == ["Landing page"]

    # Fabricated feature and timeline MUST NOT appear in draft_brief
    assert parsed.draft_brief.confirmed_features == []
    assert parsed.draft_brief.timeline == TO_BE_CONFIRMED
    assert "chatbot" not in parsed.draft_brief.project_summary.lower()
    assert "stripe" not in parsed.draft_brief.project_summary.lower()

    # Fabricated items must be marked quote_verified=False and downgraded to Unclear
    features_items = [i for i in parsed.audit_items if i.category == "Features"]
    assert features_items and features_items[0].quote_verified is False
    assert features_items[0].status == "Unclear"
    assert features_items[0].source_quote is None
    assert features_items[0].quote_span.start == 0 and features_items[0].quote_span.end == 0

    timeline_items = [i for i in parsed.audit_items if i.category == "Timeline"]
    assert timeline_items and timeline_items[0].quote_verified is False
    assert timeline_items[0].status == "Unclear"


def test_llm_timeout_or_error_gracefully_falls_back_to_200(monkeypatch) -> None:
    """Gate 3: Simulated Gemini timeout/error never returns 500 and switches to deterministic_fallback."""
    monkeypatch.setenv("GEMINI_API_KEY", "fake-test-key")
    monkeypatch.setenv("GEMINI_TIMEOUT_SECONDS", "1")

    def boom_call(**_kwargs):
        raise TimeoutError("Simulated upstream 12s timeout")

    monkeypatch.setattr("app.llm_extractor._call_gemini_sync", boom_call)

    response = client.post(
        "/api/analyze",
        json={"raw_request": "We need a 5-page marketing website with a contact form by April 20."},
    )
    assert response.status_code == 200
    parsed = AnalyzeResponse.model_validate(response.json())
    assert parsed.mode == "deterministic_fallback"
    assert parsed.draft_brief.deliverables
    assert parsed.draft_brief.timeline != TO_BE_CONFIRMED


def test_empty_and_whitespace_requests_return_422() -> None:
    """Gate 4: Empty or whitespace-only requests return HTTP 422 with clear detail."""
    for bad in ("", "   ", "\n\t  \n"):
        response = client.post("/api/analyze", json={"raw_request": bad})
        assert response.status_code == 422
        body = response.json()
        assert "detail" in body

    oversized = "a" * 15001
    response = client.post("/api/analyze", json={"raw_request": oversized})
    assert response.status_code == 422


def test_multiparagraph_email_maps_exact_character_spans(monkeypatch) -> None:
    """Gate 5: Multi-paragraph realistic client email maps exact original_text[start:end] spans."""
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    email_text = (
        "Hi there,\n\n"
        "We are launching a new B2B analytics portal and need a clean 5-page marketing website "
        "plus a client portal dashboard. Must include a contact form, SSO login, and Stripe checkout.\n\n"
        "Budget is $8,500 using React and FastAPI. Target launch is June 15, 2026.\n"
        "We will provide copy and Figma designs by May 10, though hosting and QA sign-off are still open."
    )

    response = client.post("/api/analyze", json={"raw_request": email_text})
    assert response.status_code == 200
    parsed = AnalyzeResponse.model_validate(response.json())
    assert parsed.original_text == email_text

    # Every vague term span must slice identically
    assert len(parsed.vague_terms) >= 1
    for term in parsed.vague_terms:
        assert parsed.original_text[term.start : term.end] == term.term

    # Every verified quote span must slice identically to source_quote
    verified_with_quotes = [
        item for item in parsed.audit_items if item.quote_verified and item.source_quote is not None
    ]
    assert len(verified_with_quotes) >= 4
    for item in verified_with_quotes:
        span = item.quote_span
        assert span.end > span.start
        assert parsed.original_text[span.start : span.end] == item.source_quote

    # Concrete items extracted properly
    assert parsed.draft_brief.deliverables
    assert parsed.draft_brief.confirmed_features
    assert parsed.draft_brief.timeline != TO_BE_CONFIRMED
    assert parsed.draft_brief.constraints != TO_BE_CONFIRMED


def test_verifier_whitespace_and_case_normalization_snaps_to_original_slice(monkeypatch) -> None:
    """Extra check: Stage 3 verifier maps whitespace/case/punctuation-normalized quotes back to exact original_text indices."""
    raw = "  Please build a   5\u2013Page Marketing Website\nby July 1, 2026 — client\u2019s priority."
    fake_llm_output = LLMExtractionOutput(
        project_summary="5-page marketing website",
        audit_items=[
            LLMExtractedAuditItem(
                category="Deliverables",
                status="Confirmed",
                summary="5-page marketing website",
                source_quote="5-page marketing website",
                risk_note="Confirm section copy.",
                draft_value="5-page marketing website",
            ),
            LLMExtractedAuditItem(
                category="Timeline",
                status="Confirmed",
                summary="Launch July 1, 2026",
                source_quote="by July 1, 2026 - client's priority.",
                risk_note="Confirm milestone dates.",
                draft_value="July 1, 2026",
            ),
        ],
        client_questions=[],
    )

    async def mock_extract(*_args, **_kwargs):
        return fake_llm_output

    monkeypatch.setattr("app.main.extract_with_gemini", mock_extract)

    response = client.post("/api/analyze", json={"raw_request": raw})
    assert response.status_code == 200
    parsed = AnalyzeResponse.model_validate(response.json())
    # Leading spaces in raw_request MUST NOT be stripped because spans rely on unmodified original_text
    assert parsed.original_text == raw

    deliv = next(i for i in parsed.audit_items if i.category == "Deliverables")
    assert deliv.quote_verified is True
    assert deliv.source_quote == "5\u2013Page Marketing Website"
    assert parsed.original_text[deliv.quote_span.start : deliv.quote_span.end] == deliv.source_quote

    timeline = next(i for i in parsed.audit_items if i.category == "Timeline")
    assert timeline.quote_verified is True
    assert timeline.source_quote == "by July 1, 2026 — client\u2019s priority."
    assert parsed.original_text[timeline.quote_span.start : timeline.quote_span.end] == timeline.source_quote


def test_responsive_term_contextual_detection(monkeypatch) -> None:
    """'responsive' is flagged when breakpoints/devices are absent, and cleared when specified."""
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)

    unspecified = client.post(
        "/api/analyze",
        json={"raw_request": "Build a responsive company website."},
    )
    assert unspecified.status_code == 200
    assert any(
        v["term"].lower() == "responsive" for v in unspecified.json()["vague_terms"]
    )

    specified = client.post(
        "/api/analyze",
        json={"raw_request": "Build a responsive company website tested on mobile (375px) and desktop."},
    )
    assert specified.status_code == 200
    assert not any(
        v["term"].lower() == "responsive" for v in specified.json()["vague_terms"]
    )


def test_gemini_client_invokes_interactions_api_with_schema(monkeypatch) -> None:
    """Verify Stage 2 disables SDK internal retries, sets store=False, and passes structured response_format."""
    from types import SimpleNamespace
    from google.genai import types as genai_types
    from app.llm_extractor import _call_gemini_sync
    from app.prescan import run_prescan

    captured: dict[str, object] = {}

    class FakeInteractions:
        def create(self, **kwargs):
            captured["create_kwargs"] = kwargs
            return SimpleNamespace(
                output_text=LLMExtractionOutput(
                    project_summary="5-page marketing website",
                    audit_items=[
                        LLMExtractedAuditItem(
                            category="Deliverables",
                            status="Confirmed",
                            summary="5-page marketing website",
                            source_quote="5-page marketing website",
                            risk_note="Confirm copy.",
                            draft_value="5-page marketing website",
                        )
                    ],
                    client_questions=[],
                ).model_dump_json()
            )

    class FakeClient:
        def __init__(self, **kwargs):
            captured["client_kwargs"] = kwargs
            self.interactions = FakeInteractions()

    monkeypatch.setattr("app.llm_extractor.genai.Client", FakeClient)

    _ = run_prescan("Need a 5-page marketing website.")
    result = _call_gemini_sync(
        api_key="test-key",
        model_name="gemini-3.5-flash-lite",
        prompt="Need a 5-page marketing website.",
        timeout_seconds=6.0,
    )
    assert result.audit_items[0].category == "Deliverables"
    client_kwargs = captured["client_kwargs"]
    assert isinstance(client_kwargs, dict)
    assert client_kwargs["api_key"] == "test-key"
    http_opts = client_kwargs["http_options"]
    assert isinstance(http_opts, genai_types.HttpOptions)
    assert http_opts.timeout == 6000
    assert http_opts.retry_options is not None
    assert http_opts.retry_options.attempts == 1
    assert http_opts.retry_options.http_status_codes == []

    create_kwargs = captured["create_kwargs"]
    assert isinstance(create_kwargs, dict)
    assert create_kwargs["model"] == "gemini-3.5-flash-lite"
    assert create_kwargs["store"] is False
    assert create_kwargs["timeout"] == 6.0
    assert create_kwargs["response_format"]["type"] == "text"
    assert create_kwargs["response_format"]["mime_type"] == "application/json"
    assert create_kwargs["generation_config"] == {"thinking_level": "low"}


def test_dotted_tech_tokens_not_split_across_sentences(monkeypatch) -> None:
    """Dotted tokens like Next.js and hyphenated counts like 6-page remain intact in quotes."""
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    sample = (
        "We need a 6-page marketing website built in Next.js and Tailwind CSS "
        "for Northstar Legal (Home, Pricing, and Contact)."
    )
    response = client.post("/api/analyze", json={"raw_request": sample})
    assert response.status_code == 200
    parsed = AnalyzeResponse.model_validate(response.json())
    deliv = next(i for i in parsed.audit_items if i.category == "Deliverables")
    assert deliv.source_quote == sample
    assert "6-page" in parsed.draft_brief.deliverables[0]
    assert "Next.js" in parsed.draft_brief.constraints


def test_model_fallback_chain_retries_404_429_503_to_gemini_38_flash(monkeypatch, caplog) -> None:
    """Primary model 404/429/503 retries with gemini-3.8-flash within timeout before fallback."""
    from google.genai import errors as genai_errors

    monkeypatch.setenv("GEMINI_API_KEY", '  "test-key-with-quotes" ')
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

    called_models: list[str] = []

    def fake_call_gemini(*, api_key: str, model_name: str, prompt: str, timeout_seconds: float):
        assert api_key == "test-key-with-quotes"
        called_models.append(model_name)
        if model_name == "gemini-3.5-flash-lite":
            raise genai_errors.APIError(503, {"error": {"message": "Service unavailable", "status": "UNAVAILABLE"}})
        return LLMExtractionOutput(
            project_summary="Landing page",
            audit_items=[
                LLMExtractedAuditItem(
                    category="Deliverables",
                    status="Confirmed",
                    summary="Landing page",
                    source_quote="landing page",
                    risk_note="Confirm copy.",
                    draft_value="Landing page",
                )
            ],
            client_questions=[],
        )

    monkeypatch.setattr("app.llm_extractor._call_gemini_sync", fake_call_gemini)

    with caplog.at_level("WARNING"):
        response = client.post("/api/analyze", json={"raw_request": "Need a landing page"})

    assert response.status_code == 200
    parsed = AnalyzeResponse.model_validate(response.json())
    assert parsed.mode == "llm_verified"
    assert called_models == ["gemini-3.5-flash-lite", "gemini-3.8-flash"]
    assert "HTTP 503" in caplog.text
    assert "gemini-3.8-flash" in caplog.text


def test_fallback_logs_explicit_reason_when_key_missing(monkeypatch, caplog) -> None:
    """Missing key logs explicit fallback diagnostic reason."""
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)

    with caplog.at_level("WARNING"):
        response = client.post("/api/analyze", json={"raw_request": "Build a modern website"})

    assert response.status_code == 200
    assert response.json()["mode"] == "deterministic_fallback"
    assert "missing_api_key" in caplog.text


def test_emoji_unicode_codepoint_indices_match_slice(monkeypatch) -> None:
    """Non-BMP emojis like 🔥 align exact code-point spans in backend output."""
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    raw = "Need 🔥 modern website quickly 🚀"

    response = client.post("/api/analyze", json={"raw_request": raw})
    assert response.status_code == 200
    parsed = AnalyzeResponse.model_validate(response.json())
    for vt in parsed.vague_terms:
        assert parsed.original_text[vt.start : vt.end] == vt.term
    assert parsed.vague_terms[0].start == 7
    assert parsed.vague_terms[0].term == "modern"


def test_three_model_rotation_503_then_timeout_reaches_third_pool(monkeypatch, caplog) -> None:
    """HTTP 503 on 3.5-flash-lite and TimeoutError on 3.8-flash rotate immediately to 2.5-flash-lite."""
    from google.genai import errors as genai_errors

    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

    called_models: list[str] = []

    def fake_call_gemini(*, api_key: str, model_name: str, prompt: str, timeout_seconds: float):
        assert timeout_seconds <= 6.0
        called_models.append(model_name)
        if model_name == "gemini-3.5-flash-lite":
            raise genai_errors.APIError(503, {"error": {"message": "Unavailable", "status": "UNAVAILABLE"}})
        if model_name == "gemini-3.8-flash":
            raise TimeoutError("Simulated 6s attempt timeout")
        return LLMExtractionOutput(
            project_summary="Landing page",
            audit_items=[
                LLMExtractedAuditItem(
                    category="Deliverables",
                    status="Confirmed",
                    summary="Landing page",
                    source_quote="landing page",
                    risk_note="Confirm copy.",
                    draft_value="Landing page",
                )
            ],
            client_questions=[],
        )

    monkeypatch.setattr("app.llm_extractor._call_gemini_sync", fake_call_gemini)

    with caplog.at_level("WARNING"):
        response = client.post("/api/analyze", json={"raw_request": "Need a landing page"})

    assert response.status_code == 200
    parsed = AnalyzeResponse.model_validate(response.json())
    assert parsed.mode == "llm_verified"
    assert called_models == ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash-lite"]
    assert "gemini-3.5-flash-lite" in caplog.text
    assert "HTTP 503" in caplog.text
    assert "gemini-3.8-flash" in caplog.text
    assert "TimeoutError" in caplog.text


def test_non_scope_greeting_zero_confirmed_items_accepted_cleanly(monkeypatch) -> None:
    """Short non-scope input returning 0 confirmed items, 6 Missing categories, and 4 P1 questions passes Stage 3."""
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

    fake_greeting_output = LLMExtractionOutput(
        project_summary=None,
        audit_items=[
            LLMExtractedAuditItem(
                category=cat,
                status="Missing",
                summary=f"No {cat.lower()} stated",
                source_quote=None,
                risk_note=f"{cat} is missing from greeting.",
                draft_value=None,
            )
            for cat in CORE_CATEGORIES
        ],
        client_questions=[
            LLMExtractedQuestion(priority="P1", category="Deliverables", question="What are you looking to build?"),
            LLMExtractedQuestion(priority="P1", category="Features", question="Which core features are required?"),
            LLMExtractedQuestion(priority="P1", category="Timeline", question="What is your target deadline?"),
            LLMExtractedQuestion(priority="P1", category="Constraints", question="What is your budget and tech stack?"),
        ],
    )

    def fake_call_gemini(**_kwargs):
        return fake_greeting_output

    monkeypatch.setattr("app.llm_extractor._call_gemini_sync", fake_call_gemini)

    response = client.post("/api/analyze", json={"raw_request": "hello"})
    assert response.status_code == 200
    parsed = AnalyzeResponse.model_validate(response.json())
    assert parsed.mode == "llm_verified"
    assert parsed.draft_brief.project_summary == TO_BE_CONFIRMED
    assert parsed.draft_brief.deliverables == []
    assert parsed.draft_brief.confirmed_features == []
    assert parsed.draft_brief.constraints == TO_BE_CONFIRMED
    assert parsed.draft_brief.timeline == TO_BE_CONFIRMED
    assert parsed.draft_brief.responsibilities == TO_BE_CONFIRMED
    assert parsed.draft_brief.definition_of_done == TO_BE_CONFIRMED
    assert all(item.status == "Missing" and item.quote_verified for item in parsed.audit_items)
    assert sum(1 for q in parsed.client_questions if q.priority == "P1") == 4
