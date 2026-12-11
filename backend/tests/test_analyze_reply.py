from __future__ import annotations

from types import SimpleNamespace

from fastapi.testclient import TestClient

from app import llm_extractor
from app.main import app
from app.schemas import (
    LLMReplyExtractionOutput,
    LLMReplyFinding,
    LLMResolvedQuestion,
)

client = TestClient(app)


def _run_msg1_fallback(monkeypatch, raw_request: str) -> dict:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    resp = client.post("/api/analyze", json={"raw_request": raw_request})
    assert resp.status_code == 200
    return resp.json()


def test_analyze_reply_422_on_empty_whitespace_or_too_long(monkeypatch) -> None:
    msg1 = "Need a 5-page marketing website."
    analysis = _run_msg1_fallback(monkeypatch, msg1)

    for bad_reply in ("", "   \n\t  ", "a" * 15001):
        resp = client.post(
            "/api/analyze/reply",
            json={
                "original_request": msg1,
                "current_analysis": analysis,
                "client_reply": bad_reply,
            },
        )
        assert resp.status_code == 422

    for bad_orig in ("", "  \t ", "b" * 15001):
        resp = client.post(
            "/api/analyze/reply",
            json={
                "original_request": bad_orig,
                "current_analysis": analysis,
                "client_reply": "Launch by May 15 with a $3,000 budget.",
            },
        )
        assert resp.status_code == 422


def test_analyze_reply_llm_verified_resolves_gaps_questions_and_unicode_spans(monkeypatch) -> None:
    msg1 = "We need a modern website with a contact form."
    analysis = _run_msg1_fallback(monkeypatch, msg1)

    # Leading spaces + emoji to verify unmodified Unicode code-point indices
    client_reply = "  🚀 Target launch is May 15, budget is $4,000 max, and we will provide all copy."

    fake_llm_output = LLMReplyExtractionOutput(
        reply_findings=[
            LLMReplyFinding(
                category="Timeline",
                status="Confirmed",
                action="resolve_gap",
                summary="Target launch date confirmed as May 15",
                source_quote="Target launch is May 15",
                risk_note="Confirm whether May 15 is a hard launch date.",
                draft_value="May 15",
            ),
            LLMReplyFinding(
                category="Constraints",
                status="Confirmed",
                action="resolve_gap",
                summary="Budget ceiling confirmed at $4,000 max",
                source_quote="budget is $4,000 max",
                risk_note="Confirm scope fits within $4,000.",
                draft_value="$4,000 max",
            ),
            LLMReplyFinding(
                category="Responsibilities",
                status="Confirmed",
                action="resolve_gap",
                summary="Client will provide all copy",
                source_quote="we will provide all copy",
                risk_note="Confirm copy delivery deadline.",
                draft_value="Client provides all copy",
            ),
        ],
        answered_questions=[
            LLMResolvedQuestion(
                question_id=q["id"],
                source_quote="Target launch is May 15",
            )
            for q in analysis["client_questions"]
            if q["category"] == "Timeline"
        ],
    )

    async def fake_extract_reply(*args, **kwargs):
        return fake_llm_output

    monkeypatch.setattr("app.main.extract_reply_with_gemini", fake_extract_reply)

    resp = client.post(
        "/api/analyze/reply",
        json={
            "original_request": msg1,
            "current_analysis": analysis,
            "client_reply": client_reply,
        },
    )
    assert resp.status_code == 200
    body = resp.json()

    assert body["mode"] == "llm_verified"
    assert body["client_reply"] == client_reply
    assert body["draft_brief"]["timeline"] == "May 15"
    assert body["draft_brief"]["constraints"] == "$4,000 max"
    assert body["draft_brief"]["responsibilities"] == "Client provides all copy"
    # Definition of Done was not in reply -> remains locked to To be confirmed
    assert body["draft_brief"]["definition_of_done"] == "To be confirmed"

    # Check source_message=2 and exact Unicode code-point spans
    timeline_item = next(i for i in body["audit_items"] if i["category"] == "Timeline")
    assert timeline_item["status"] == "Confirmed"
    assert timeline_item["source_message"] == 2
    span = timeline_item["quote_span"]
    assert client_reply[span["start"] : span["end"]] == "Target launch is May 15"

    # Check resolved client_question
    timeline_qs = [q for q in body["client_questions"] if q["category"] == "Timeline"]
    assert timeline_qs and timeline_qs[0]["resolved"] is True
    q_span = timeline_qs[0]["resolved_span"]
    assert client_reply[q_span[0] : q_span[1]] == "Target launch is May 15"

    # Check evolution_diff and evolution_summary
    assert body["evolution_summary"]["resolved_count"] == 3
    assert body["evolution_summary"]["conflict_count"] == 0
    assert body["evolution_summary"]["answered_questions_count"] == len(timeline_qs)
    assert len(body["evolution_diff"]) == 3


def test_analyze_reply_blocks_ungrounded_llm_claims_from_upgrading_brief(monkeypatch) -> None:
    msg1 = "Need a website."
    analysis = _run_msg1_fallback(monkeypatch, msg1)
    client_reply = "We will send feedback next week."

    fake_llm_output = LLMReplyExtractionOutput(
        reply_findings=[
            LLMReplyFinding(
                category="Timeline",
                status="Confirmed",
                action="resolve_gap",
                summary="Launch date is June 30",
                source_quote="Launch date is June 30",
                risk_note="Hard deadline",
                draft_value="June 30",
            ),
        ],
        answered_questions=[
            LLMResolvedQuestion(
                question_id=analysis["client_questions"][0]["id"],
                source_quote="Fabricated quote not in reply",
            )
        ],
    )

    async def fake_extract_reply(*args, **kwargs):
        return fake_extract_reply_result if False else fake_llm_output

    monkeypatch.setattr("app.main.extract_reply_with_gemini", fake_extract_reply)

    resp = client.post(
        "/api/analyze/reply",
        json={
            "original_request": msg1,
            "current_analysis": analysis,
            "client_reply": client_reply,
        },
    )
    assert resp.status_code == 200
    body = resp.json()

    assert body["draft_brief"]["timeline"] == "To be confirmed"
    assert body["evolution_diff"] == []
    assert body["evolution_summary"]["resolved_count"] == 0
    assert body["evolution_summary"]["answered_questions_count"] == 0
    assert all(not q["resolved"] for q in body["client_questions"])
    assert any(i["quote_verified"] is False and i["source_message"] == 2 for i in body["audit_items"])


def test_analyze_reply_deterministic_fallback_resolves_and_detects_conflicts(monkeypatch) -> None:
    msg1 = (
        "Build a 5-page marketing website with a contact form. "
        "Budget is $3,000 and launch by May 15."
    )
    analysis = _run_msg1_fallback(monkeypatch, msg1)
    assert analysis["draft_brief"]["responsibilities"] == "To be confirmed"

    client_reply = (
        "Actually we need a 10-page mobile app instead, budget is $1,500, "
        "launch by June 20, and we will provide all copy."
    )

    resp = client.post(
        "/api/analyze/reply",
        json={
            "original_request": msg1,
            "current_analysis": analysis,
            "client_reply": client_reply,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["mode"] == "deterministic_fallback"

    # Responsibilities was To be confirmed -> resolved
    assert body["draft_brief"]["responsibilities"] != "To be confirmed"
    assert body["evolution_summary"]["resolved_count"] >= 1

    # Conflicts on Deliverables (page count/core deliverable), Constraints (budget), Timeline (date)
    conflicts = [i for i in body["audit_items"] if i["status"] == "Conflict"]
    conflict_cats = {i["category"] for i in conflicts}
    assert {"Deliverables", "Constraints", "Timeline"}.issubset(conflict_cats)
    assert body["evolution_summary"]["conflict_count"] >= 3

    for c_item in conflicts:
        assert c_item["source_message"] == 2
        details = c_item["conflict_details"]
        assert details is not None
        assert msg1[details["msg1_span"]["start"] : details["msg1_span"]["end"]] == details["msg1_quote"]
        assert client_reply[details["msg2_span"]["start"] : details["msg2_span"]["end"]] == details["msg2_quote"]

    # Msg 1 timeline should not be silently overwritten by June 20
    assert "May 15" in body["draft_brief"]["timeline"]
    assert "June 20" not in body["draft_brief"]["timeline"]

    # Responsibilities question should be marked resolved with valid span
    resp_qs = [q for q in body["client_questions"] if q["category"] == "Responsibilities"]
    assert resp_qs and resp_qs[0]["resolved"] is True
    r_span = resp_qs[0]["resolved_span"]
    assert client_reply[r_span[0] : r_span[1]] == resp_qs[0]["resolved_by_quote"]


def test_reply_interactions_api_uses_store_false_and_single_attempt_retry(monkeypatch) -> None:
    captured: dict = {}

    class FakeInteractions:
        def create(self, **kwargs):
            captured["kwargs"] = kwargs
            return SimpleNamespace(
                output_text='{"reply_findings": [], "answered_questions": []}'
            )

    class FakeClient:
        def __init__(self, *, api_key: str, http_options):
            captured["http_options"] = http_options
            self.interactions = FakeInteractions()

    monkeypatch.setattr(llm_extractor.genai, "Client", FakeClient)

    result = llm_extractor._call_gemini_reply_sync(
        api_key="test-key",
        model_name="gemini-3.5-flash-lite",
        prompt="test prompt",
        timeout_seconds=6.0,
    )
    assert isinstance(result, LLMReplyExtractionOutput)
    assert captured["kwargs"]["store"] is False
    retry_opts = captured["http_options"].retry_options
    assert retry_opts.attempts == 1
    assert retry_opts.http_status_codes == []


def test_analyze_reply_emoji_unicode_offsets_and_llm_conflict_preservation(monkeypatch) -> None:
    msg1 = "🔥🚀✨ We need a 5-page marketing website with budget $3,000 and launch by May 15."
    analysis = _run_msg1_fallback(monkeypatch, msg1)
    budget_audit = next(i for i in analysis["audit_items"] if i["category"] == "Constraints")

    client_reply = "👨‍👩‍👧‍👦🎉 Update: our budget is now $2,000 max and we will provide all images."

    fake_llm_output = LLMReplyExtractionOutput(
        reply_findings=[
            LLMReplyFinding(
                category="Constraints",
                status="Confirmed",
                action="conflict",
                summary="Budget reduced from $3,000 to $2,000 max",
                source_quote="budget is now $2,000 max",
                risk_note="Budget contradiction between Msg 1 and Msg 2.",
                draft_value="$2,000 max",
                conflicting_audit_id=budget_audit["id"],
                conflict_summary="Msg 1 stated $3,000; Msg 2 reduced it to $2,000 max.",
            ),
            LLMReplyFinding(
                category="Responsibilities",
                status="Confirmed",
                action="resolve_gap",
                summary="Client will provide all images",
                source_quote="we will provide all images",
                risk_note="Confirm image delivery format.",
                draft_value="Client provides all images",
            ),
        ],
        answered_questions=[],
    )

    async def fake_extract_reply(*args, **kwargs):
        return fake_llm_output

    monkeypatch.setattr("app.main.extract_reply_with_gemini", fake_extract_reply)

    resp = client.post(
        "/api/analyze/reply",
        json={
            "original_request": msg1,
            "current_analysis": analysis,
            "client_reply": client_reply,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["mode"] == "llm_verified"

    conflict_item = next(i for i in body["audit_items"] if i["status"] == "Conflict")
    details = conflict_item["conflict_details"]
    assert details is not None
    assert msg1[details["msg1_span"]["start"] : details["msg1_span"]["end"]] == details["msg1_quote"]
    assert client_reply[details["msg2_span"]["start"] : details["msg2_span"]["end"]] == details["msg2_quote"]
    assert details["msg2_quote"] == "budget is now $2,000 max"

    resolved_item = next(
        i for i in body["audit_items"] if i["category"] == "Responsibilities" and i["source_message"] == 2
    )
    r_span = resolved_item["quote_span"]
    assert client_reply[r_span["start"] : r_span["end"]] == "we will provide all images"
