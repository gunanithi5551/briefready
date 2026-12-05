# BriefReady — Technical Specification (CodeAstra Round 2)

## 1. Product Purpose
BriefReady converts messy, raw client project requests (emails, WhatsApp/Slack messages, one-liners) into:
- **Live Evidence Highlights** anchored directly to character spans in the unaltered original text.
- **6-Dimension Requirement Audit** (`Deliverables`, `Features`, `Constraints`, `Timeline`, `Responsibilities`, `Definition of Done`).
- **Inline-Editable Draft Brief & Deliverables Checklist** with explicit `"To be confirmed"` placeholders instead of invented scope.
- **Prioritized Client Questions (`P1`, `P2`, `P3`)** ready to copy or export as Markdown.

**Hard Non-Goals:** No login/signup flows, no user accounts, no external database, no third-party SaaS integrations, no marketing landing page animations.

---

## 2. API Contract

### `GET /api/health`
Returns service readiness and non-secret LLM configuration status:
```json
{
  "status": "ok",
  "llm_configured": true,
  "model": "gemini-3.5-flash-lite"
}
```

### `POST /api/analyze`
**Request:**
```json
{
  "raw_request": "string (1..15000 chars, non-whitespace)"
}
```
- Returns **HTTP 422** with a clear validation message if `raw_request` is missing, empty, whitespace-only, or exceeds 15,000 characters.
- Preserves exact character offsets of `raw_request` in `original_text` without stripping leading/trailing characters during span indexing.

**Response (HTTP 200, Pydantic v2 Strict Schema):**
```json
{
  "mode": "llm_verified | deterministic_fallback",
  "processing_ms": 0,
  "original_text": "string",
  "vague_terms": [
    { "term": "string", "start": 0, "end": 0, "why_risky": "string" }
  ],
  "audit_items": [
    {
      "id": "string",
      "category": "Deliverables | Features | Constraints | Timeline | Responsibilities | Definition of Done",
      "status": "Confirmed | Unclear | Missing",
      "summary": "string",
      "source_quote": "string | null",
      "quote_span": { "start": 0, "end": 0 },
      "quote_verified": true,
      "risk_note": "string"
    }
  ],
  "draft_brief": {
    "project_summary": "string",
    "deliverables": ["string"],
    "confirmed_features": ["string"],
    "constraints": "string",
    "timeline": "string",
    "responsibilities": "string",
    "definition_of_done": "string"
  },
  "checklist": [
    { "id": "string", "text": "string", "status": "Confirmed | To be confirmed", "checked": false }
  ],
  "client_questions": [
    { "id": "string", "priority": "P1 | P2 | P3", "category": "string", "question": "string", "linked_audit_id": "string | null" }
  ]
}
```

### Span & Verification Semantics
- When `source_quote` is verified in `original_text`, `quote_verified` is `true`, `quote_span.end > quote_span.start`, and `original_text[quote_span.start:quote_span.end] == source_quote`.
- When `status == "Missing"` or `quote_verified == false`, `quote_span` is `{ "start": 0, "end": 0 }`.
- Every `vague_terms` entry satisfies `original_text[start:end]` matching the flagged term.

---

## 3. 3-Stage Anti-Hallucination Pipeline

### Stage 1 — Deterministic Pre-Scan (Zero-LLM)
- Word-boundary scanner flags vague/subjective terms (`modern`, `simple`, `clean`, `ASAP`, `quickly`, `fast`, `soon`, `user-friendly`, `standard`, `cheap`, `nice`, `good`, `best`, `professional`, `polished`, `seamless`, plus context-sensitive `responsive` when breakpoints/devices/viewports are absent) with exact `[start, end]` indices and concise `why_risky` explanations.
- Regex extractors detect concrete signals: dates/deadlines, page/screen/item counts, currency/budget figures, URLs/domains, explicit deliverables, tech/platform constraints, and responsibility clues.

### Stage 2 — Schema-Constrained LLM Extraction
- Uses official `google-genai >= 3.2.0` Python SDK via the **Interactions API** (`client.interactions.create`) with `GEMINI_API_KEY` (or `LLM_API_KEY`), loaded from both root `.env` and `backend/.env`. `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite` and retries automatically with `gemini-3.8-flash` on HTTP 404, 429, or 503 within a strict **12-second total timeout**, `response_format={"type": "text", "mime_type": "application/json", "schema": ...}`, and `store=False`.
- Audits all 6 categories (`Deliverables`, `Features`, `Constraints`, `Timeline`, `Responsibilities`, `Definition of Done`).
- Requires verbatim `source_quote` for `Confirmed` and `Unclear` items (`null` for `Missing`) plus `risk_note`.

### Stage 3 — Deterministic Quote Verifier, Strict Lock & Graceful Fallback
1. **Substring Grounding Verifier:** Matches each non-null `source_quote` against `original_text` (exact match first; fallback normalized whitespace/punctuation/case regex mapped back to exact `[start, end]` character indices in `original_text`). Unmatched/paraphrased quotes are flagged `quote_verified = false`, `quote_span = {0, 0}`, and any `Confirmed` item is automatically downgraded to `Unclear`.
2. **Strict `"To be confirmed"` Lock:** `draft_brief` accepts claims strictly from verified `Confirmed` items; missing or unverified fields default to `"To be confirmed"`.
3. **Deterministic Fallback Mode:** Missing/invalid `GEMINI_API_KEY`, rate limit, network error, schema failure, or timeout seamlessly runs the rule-based Stage 1 + sentence-segmentation extractor and returns HTTP 200 with `"mode": "deterministic_fallback"`.

---

## 4. Frontend Workbench & Acceptance Criteria
- **Zero Auth & Instant Entry:** Top bar (`BriefReady`, mode pill, 3 one-click samples), Left Pane (paste/edit input + `Ctrl/Cmd+Enter` + live Emerald/Amber evidence highlights), Right Pane (3 accessible tabs: `Requirement Audit`, `Editable Brief & Checklist`, `Client Questions`), and Sticky Export Bar (`Copy Draft Brief`, `Copy Client Questions`, `Download .md`).
- **Cross-Pane Traceability:** Clicking an audit card, vague term chip, or linked question scrolls smoothly to and pulses the exact span in the left pane.
- **Overlapping Highlight Safety:** Character boundaries are partitioned cleanly so nested/overlapping verified quotes and vague terms never duplicate or drop original characters.
- **Persistence:** Edits to draft brief fields, checklist items, and client questions persist in `localStorage` across page reloads and include a `Reset to Extracted` action.
- **Deployment Target:** Docker Compose with internal FastAPI/Uvicorn (`8000`) and `caddy:2.11` serving static `frontend/dist` and proxying `/api/*`.
