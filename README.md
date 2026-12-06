# BriefReady — Evidence-Backed Scope & Brief Workbench

> **CodeAstra India 2026 — Round 2 Submission**
> Paste a raw client email, Slack thread, or vague one-liner and immediately receive a verbatim-grounded requirement audit, live evidence highlights, an inline-editable brief locked against invented requirements, and prioritized client questions.

---

## 1. The Problem & Split-Pane Evidence Workbench

Freelancers and small product teams regularly start projects from messy client messages such as `"Build a modern website quickly"` or multi-paragraph emails full of unstated assumptions around deadlines, hosting, content ownership, and acceptance criteria. Standard LLM summarizers silently fill in those blanks—turning guesses into apparent commitments.

**BriefReady** takes the opposite stance: **never invent missing scope.**

- **Zero-Login Instant Entry:** Opens directly into a dark monochromatic (`#09090B` / `#111113`) split-pane workbench usable in any Incognito window—no accounts, no database, no marketing clutter.
- **Left Pane (Original Request & Live Evidence Highlighter):** Preserves the exact client text with inline highlights for verified quotes (Emerald) and vague/ambiguous terms (Amber). Clicking any finding or question on the right scrolls smoothly to and pulses the exact character span on the left.
- **Right Pane (3-Tab Action Workbench):**
  1. **Requirement Audit:** 6-dimension Scope Clarity Meter (`Deliverables`, `Features`, `Constraints`, `Timeline`, `Responsibilities`, `Definition of Done`), status filters (`All`, `Confirmed`, `Unclear`, `Missing`), verified quote chips with `[start:end]` character spans, risk notes, and a clickable Vague Terms strip.
  2. **Editable Brief & Checklist:** Inline-editable draft brief where unconfirmed fields stay visibly locked to `"To be confirmed"`, paired with an interactive deliverables checklist persisted in `localStorage`.
  3. **Client Questions:** Editable, reorderable `P1` (Blocker) / `P2` (Clarify) / `P3` (Optional) questions linked back to source evidence.
- **Sticky Export Bar:** One-click `Copy Draft Brief` (Markdown), `Copy Client Questions` (ready-to-send client message), and `Download .md` (`briefready-draft.md`).

---

## 2. 3-Stage Anti-Hallucination Architecture

```mermaid
flowchart LR
    Req["POST /api/analyze<br/>(1..15,000 chars)"] --> S1["Stage 1: Deterministic Pre-Scan<br/>(Vague terms + Regex signals)"]
    S1 --> Gate{"GEMINI_API_KEY configured<br/>& responds within 12s?"}
    Gate -->|"Yes"| S2["Stage 2: Gemini Interactions API<br/>(gemini-3.5-flash-lite -> 3.8-flash · JSON)"]
    Gate -->|"No / Timeout / Error"| S3B["Stage 3B: Deterministic Fallback<br/>(Clause + Signal Extractor)"]
    S2 --> S3A["Stage 3A: Substring Grounding Verifier<br/>(Exact & normalized span mapping)"]
    S3A -->|"Ungrounded quotes downgraded<br/>Confirmed -> Unclear"| S3C["Stage 3C: Strict 'To be confirmed' Lock<br/>& Response Assembler"]
    S3B --> S3C
    S3C --> Res["HTTP 200 JSON<br/>(mode: llm_verified | deterministic_fallback)"]
```

### Key Technical Decisions

1. **Stage 1 — Deterministic Pre-Scan (`backend/app/prescan.py`):**
   Word-boundary scanner flags 17 subjective risk words (`modern`, `simple`, `clean`, `ASAP`, `quickly`, `fast`, `soon`, `user-friendly`, `standard`, `cheap`, `nice`, `good`, `best`, `professional`, `polished`, `seamless`, plus context-aware `responsive` only when devices/breakpoints are absent) with exact `[start, end]` indices before any LLM call runs.
2. **Stage 2 — Schema-Constrained Gemini Extraction (`backend/app/llm_extractor.py`):**
   Uses the official `google-genai` (>= 3.2.0) **Interactions API** (`client.interactions.create`) with `GEMINI_API_KEY` (or `LLM_API_KEY`, loaded from root `.env` and `backend/.env`), `GEMINI_MODEL` defaulting to `gemini-3.5-flash-lite` (retrying `gemini-3.8-flash` on HTTP 404/429/503), JSON Schema `response_format`, `store=False`, and a strict 12-second total timeout.
3. **Stage 3A — Substring Grounding Verifier (`backend/app/verifier.py`):**
   Verifies every non-null `source_quote` against unmodified `original_text` (exact lookup first, then whitespace/punctuation/case-tolerant token regex mapped back to exact original `[start, end]` indices). Any fabricated or paraphrased quote is marked `quote_verified: false`, stripped of `Confirmed` status (downgraded to `Unclear`), and blocked from `draft_brief`.
4. **Stage 3B & 3C — Failover & Strict Lock (`backend/app/fallback.py`, `backend/app/assembler.py`):**
   - `POST /api/analyze` **never** throws HTTP 500 on missing/invalid API keys, rate limits, or timeouts; it seamlessly switches to `"mode": "deterministic_fallback"` (HTTP 200).
   - `draft_brief.project_summary` and scalar fields (`constraints`, `timeline`, `responsibilities`, `definition_of_done`) are synthesized strictly from verified `Confirmed` items and locked to `"To be confirmed"` whenever evidence is absent or unverified.

---

## 3. Running Locally

### Prerequisites
- Python 3.12+
- Node.js 20+ & npm

### Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Optional: copy `.env.example` to `.env` in the repo root and set `GEMINI_API_KEY`. Without a key, BriefReady runs cleanly in `deterministic_fallback` mode.

### Frontend (Vite + React 18)
```bash
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:5173`. Vite proxies `/api/*` directly to `http://127.0.0.1:8000`.

### Automated Tests & Checks
```bash
# Backend pytest verification suite
backend/.venv/Scripts/python.exe -m pytest backend/tests -v

# Frontend TypeScript check & production build
cd frontend && npm run build && npx tsc --noEmit
```

---

## 4. Production Deployment (Vercel or Docker + Caddy 2.11)

### Option A: Deploy on Vercel (Single Project via Vercel Services)

BriefReady includes [vercel.json](vercel.json), [backend/.python-version](backend/.python-version) (`3.12`), and [.vercelignore](.vercelignore) to deploy both the React/Vite frontend (`frontend/`) and FastAPI backend (`backend/app/main.py`) together in a single Vercel project:

1. Import this repository in Vercel (keep the project **Root Directory** at the repo root `.` so [vercel.json](vercel.json) orchestrates both services).
2. In **Project Settings -> Environment Variables**, add:
   - `GEMINI_API_KEY`: Your Google Gemini API key (if omitted, BriefReady still boots cleanly in `deterministic_fallback` mode).
   - `GEMINI_MODEL` *(optional)*: Defaults to `gemini-3.5-flash-lite` (with automatic retry on `gemini-3.8-flash` for HTTP 404/429/503).
3. Deploy — `/api/*` routes directly to the FastAPI backend (`app.main:app`) and all other paths serve the Vite SPA.

### Option B: VPS Server Deployment (Docker + Caddy 2.11)

BriefReady also ships with a production server bundle (`backend/Dockerfile`, `compose.yaml`, `Caddyfile`, `deploy.sh`):
- `backend` runs as a non-root user on internal port `8000` only (not exposed directly to the public internet).
- `caddy:2.11` terminates TLS (`{$DOMAIN:localhost}`), enables `zstd` and `gzip` compression, serves the static `./frontend/dist` SPA with `try_files {path} /index.html`, and reverse-proxies `/api/*` to `backend:8000`.

```bash
cp .env.example .env
# Edit .env to set GEMINI_API_KEY and DOMAIN (e.g. briefready.example.com)
chmod +x deploy.sh
./deploy.sh
```

---

## 5. Submission Integrity Disclosures

- **Open-Source Libraries & Frameworks:**
  - Backend: `fastapi`, `uvicorn`, `pydantic` (v2), `google-genai` (>= 3.2.0), `python-dotenv`, `pytest`, `httpx`.
  - Frontend: `react` (v18), `react-dom`, `typescript`, `vite`, `tailwindcss`, `lucide-react`.
  - Infrastructure: `python:3.12-slim`, `caddy:2.11`.
- **AI Model & SDK Usage:** Runtime extraction uses Google's official `google-genai` SDK (`client.interactions.create`, default `gemini-3.5-flash-lite` with `gemini-3.8-flash` fallback) strictly bounded by a Pydantic JSON schema and deterministic substring verification.
- **Development AI Assistance Disclosure:** Built with assistance from **Google Antigravity** (powered by Gemini models) for planning, code generation, test scaffolding, and end-to-end verification under human review and explicit engineering invariants.

---

## 6. Three Major Functional Round 3 Improvements

1. **Client-Reply Re-Ingestion & Diff-Based Brief Evolution:**
   Paste a client's follow-up email answering `P1`/`P2` questions, automatically match answers to open `audit_items`, promote resolved `"To be confirmed"` fields to verified `Confirmed` requirements with dual-source citations, and render a scope-evolution diff (`v1 -> v2`) highlighting newly added vs. changed scope.
2. **Scope Contradiction & Risk-Scoring Engine with Project-Type Templates:**
   Detect internal contradictions across multi-message threads (e.g., `"simple 3-day static site"` combined with `"custom multi-tenant role-based billing"`), compute a weighted commercial risk score, and offer freelancer-selectable presets (SaaS MVP, Marketing Site, E-Commerce, Mobile App) that tighten category gap rules.
3. **Client Sign-Off Pack PDF & Portable JSON Audit Snapshots:**
   Generate a clean, printable client sign-off Statement of Work (SoW) summary PDF alongside a verifiable `.briefready.json` snapshot containing exact character offsets, verification hashes, and revision history for zero-account team handoff and dispute protection.
