# BriefReady — Evidence-Backed Scope & Brief Workbench

**Live App:** [https://briefready-six.vercel.app](https://briefready-six.vercel.app)

> Paste any raw client email, WhatsApp/Slack thread, or vague one-liner and turn it into a verbatim-grounded requirement audit, live Unicode evidence highlight view, Message 2 evolution diff, project-type risk assessment, inline-editable brief locked against invented requirements, prioritized client questions, and a Client Sign-Off Pack PDF + portable `.briefready.json` snapshot.

---

## 1. Complete Feature Set

### Core Workbench (Round 2)
- **Zero-Login Instant Entry:** Opens cleanly into an Apple-inspired dark monochromatic (`#09090B` / `#111113`) UI usable in any Incognito window—zero accounts, zero external DBs, zero lock-in.
- **Original Request & Live Evidence Highlighter:** Preserves exact original text (`Array.from` Unicode code-point slicing so emojis never skew span indices) with Emerald verified quotes, Amber vague terms, and click-to-locate bidirectional pulsing.
- **Requirement Audit (6 Core Dimensions):** Audits `Deliverables`, `Features`, `Constraints`, `Timeline`, `Responsibilities`, and `Definition of Done` with status filters (`All`, `Confirmed`, `Unclear`, `Missing`, `Conflict`), clickable Vague Terms strip, and risk notes.
- **Strict `"To be confirmed"` Lock:** Only verbatim-grounded `Confirmed` claims enter the Draft Brief; everything missing or unverified stays locked transparently to `"To be confirmed"`.
- **Editable Brief, Checklist & Prioritized Questions:** Inline-editable fields and deliverable checklist persisted safely in `localStorage`, plus editable `P1` / `P2` / `P3` client discovery questions and Markdown export/copy actions.

### Functional Expansion (Round 3 — Improvements 1, 2 & 3)
1. **Client-Reply Re-Ingestion & Diff-Based Brief Evolution (`POST /api/analyze/reply`):**
   - Paste or load a matching sample **Message 2** reply; only facts verbatim-verified inside `client_reply` upgrade `"To be confirmed"` items (`source_message: 2`).
   - Direct contradictions against Message 1 facts (budget, deadline, deliverables, page counts) preserve **both** verbatim quotes as `Conflict` cards with `Keep Msg 1` / `Use Msg 2` controls instead of silently overwriting history.
   - Answered `client_questions` automatically check off with `Answered in Msg 2` quote links.
2. **Scope Contradiction & Risk-Scoring Engine with Project-Type Templates:**
   - 6 selectable project profiles (`Auto`, `Web App`, `Marketing Site`, `Mobile App`, `Internal Tool`, `Design / Brand`) inject domain blind-spot checklists into both LLM extraction and deterministic fallback.
   - Hybrid deterministic rule engine + Gemini verifier scores overall risk (`0–100`: `Low` / `Moderate` / `High` / `Critical`) across all 6 categories, flags cross-clause contradictions with clickable `span_a` / `span_b` quote chips, and calculates pre/post-reply risk deltas (`Risk: 78 -> 42`).
3. **Client Sign-Off Pack PDF & Portable `.briefready.json` Audit Snapshots:**
   - Generates a client-side multi-page A4 Statement of Work Sign-Off PDF (`briefready-signoff-<slug>.pdf` via `jspdf`) with 5 sections (Confirmed Scope with `Msg 1`/`Msg 2` tags, To-Be-Confirmed & Contradictions Callout, Deliverables Checklist, Open Questions grouped `P1`/`P2`/`P3`, and Client Approval & Sign-Off Block).
   - Exports & imports schema-validated `.briefready.json` (`schema_version: "1.0"`) audit snapshots capturing Message 1, Message 2, risk scores, diffs, and manual edits—preserving active workspace state on malformed files.

### Editorial Motion & Hardening (Phase 4)
- **Centered Glassmorphic Header & Quick Jump:** Fixed `backdrop-blur-md` navbar with live engine status pill, centered `BriefReady` wordmark, hairline showcase scroll progress bar, and instant `Open Workbench ->` / `^ Overview` toggle (`briefready_skip_intro` persistence on returning sessions).
- **3-Beat GSAP `ScrollTrigger` Showcase:** Lightweight GPU-composited scroll walkthrough (`gsap` + `@gsap/react`, zero WebGL/Three.js/Lenis) showing Beat 1 cursor scans (`@Pre-Scanner`, `@Quote-Verifier`, `@Risk-Auditor`), Beat 2 Message 2 diff + risk alert, and Beat 3 `clip-path: inset(...)` reveal cleanly handing off to native workbench scrolling (with `prefers-reduced-motion: reduce` support).
- **Micro Agentic Build Loader & Pure CSS 3D Brief Flip:** In-flight 3-stage pipeline progress indicator plus pure CSS `perspective: 1200px` / `rotateY(180deg)` flip inside the Sign-Off Preview modal between Front (`Client Sign-Off Summary`) and Back (`Internal Risk & Contradiction Breakdown`).
- **Stress-Test Hardening:** Friendly inline validation on blank and `>15,000`-code-point inputs (Message 1 & Message 2), synchronous double-click locks, `AbortController` cancellation on Reset/re-analyze, and schema-checked `localStorage` hydration recovery.

---

## 2. System & Anti-Hallucination Architecture

```mermaid
flowchart LR
    UI["Frontend Workbench<br/>(GSAP Showcase + Split-Pane UI + PDF/JSON Export)"] -->|"POST /api/analyze<br/>POST /api/analyze/reply"| S1["Stage 1: Deterministic Pre-Scan<br/>(Vague terms + Signals + Project Profile)"]
    S1 --> Gate{"GEMINI_API_KEY valid &<br/>model pool responds?"}
    Gate -->|"3-Model Pool Rotation (6s each / 18s cap, store=False)<br/>3.5-flash-lite -> 3.8-flash -> 2.5-flash-lite"| S2["Stage 2: Schema-Constrained<br/>Gemini Interactions API JSON"]
    Gate -->|"Missing Key / Timeout / 429 / 503"| S3B["Stage 3B: Deterministic Fallback<br/>(Rule + Contradiction + Profile Extractor)"]
    S2 --> S3A["Stage 3A: Substring Grounding Verifier<br/>(Exact & normalized span mapping in Msg 1 / Msg 2)"]
    S3A -->|"Ungrounded quotes downgraded<br/>Confirmed -> Unclear"| S3C["Stage 3C: Strict 'To be confirmed' Lock,<br/>Msg 2 Diff Engine & Hybrid Risk Scorer"]
    S3B --> S3C
    S3C --> Res["HTTP 200 JSON<br/>(mode: llm_verified | deterministic_fallback)"]
    Res -->|"Client-side only (zero backend PDF deps)"| Export["Sign-Off PDF (jsPDF) &<br/>.briefready.json Snapshot I/O"]
```

---

## 3. Clone-and-Run Local Setup

### Prerequisites
- Python **3.12+**
- Node.js **20+** and `npm`

### 1. Clone Repository & Configure Environment (Optional LLM Key)
```bash
git clone <your-repo-url> BriefReady
cd BriefReady
cp .env.example .env
```
Edit `.env` to set `GEMINI_API_KEY=<your-google-gemini-api-key>` (optional `GEMINI_MODEL=gemini-3.5-flash-lite`).
Without `GEMINI_API_KEY`, BriefReady automatically runs cleanly in `deterministic_fallback` mode (HTTP 200) using Stage 1 pre-scan, deterministic rules, and Stage 3 verification.

### 2. Start the Backend API (FastAPI + Uvicorn)
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate
pip install -r requirements.txt
cd ..
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload
```
Health check: `GET http://127.0.0.1:8000/api/health`

### 3. Start the Frontend Dev Server (Vite + React 18)
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open **`http://127.0.0.1:5173`** (Vite automatically proxies `/api/*` to `http://127.0.0.1:8000`).

### 4. Automated Test & Build Commands
```bash
# Backend unit & integration tests (29 pytest cases)
backend/.venv/Scripts/python.exe -m pytest backend/tests -v

# Frontend snapshot & PDF exporter tests (Node built-in runner)
node --test frontend/tests/snapshotAndPdf.test.mjs

# TypeScript check + Vite production bundle
cd frontend && npx tsc --noEmit && npm run build
```

---

## 4. Production Deployment (Vercel or Docker + Caddy 2.11)

### Option A: Single-Project Vercel Services Deployment
BriefReady includes [vercel.json](vercel.json), [backend/.python-version](backend/.python-version) (`3.12`), and [.vercelignore](.vercelignore):
1. Import the repository into Vercel with **Root Directory** set to `.` so `vercel.json` builds both `frontend/` (`vite`) and `backend/` (`fastapi`, entrypoint `app.main:app`).
2. Add Environment Variables in Vercel Project Settings:
   - `GEMINI_API_KEY` *(optional — falls back cleanly to `deterministic_fallback` if unset)*
   - `GEMINI_MODEL` *(optional — defaults to `gemini-3.5-flash-lite`)*
3. `/api/(.*)` routes directly to the Python serverless backend and `/(.*)` serves the Vite SPA (`https://briefready-six.vercel.app`).

### Option B: VPS Server Deployment (Docker Compose + Caddy 2.11)
BriefReady retains an independent VPS bundle ([backend/Dockerfile](backend/Dockerfile), [compose.yaml](compose.yaml), [Caddyfile](Caddyfile), [deploy.sh](deploy.sh)):
- Non-root `python:3.12-slim` backend runs on internal port `8000` only.
- `caddy:2.11` terminates automatic HTTPS for `{$DOMAIN:localhost}`, compresses with `zstd`/`gzip`, serves `./frontend/dist`, and proxies `/api/*` to `backend:8000`.
```bash
cp .env.example .env
# Edit .env with GEMINI_API_KEY and DOMAIN
chmod +x deploy.sh
./deploy.sh
```

---

## 5. Submission Integrity Disclosures

- **Open-Source Libraries & Frameworks:**
  - Backend: `fastapi`, `uvicorn`, `pydantic` (v2), `google-genai` (>= 3.2.0), `python-dotenv`, `pytest`, `httpx`.
  - Frontend: `react` (v18), `react-dom`, `typescript`, `vite`, `tailwindcss`, `lucide-react`, `jspdf`, `gsap`, `@gsap/react`.
  - Infrastructure: `python:3.12-slim`, `caddy:2.11`.
- **Runtime AI Model & API Usage:** Structured extraction and contradiction analysis run through Google's official `google-genai` SDK (`client.interactions.create` with `store=False`, `HttpRetryOptions(attempts=1)`, and fast 3-pool rotation `gemini-3.5-flash-lite` -> `gemini-3.8-flash` -> `gemini-2.5-flash-lite` under a 6s/model timeout and 18s total budget), strictly bounded by JSON Schema and verified deterministically against verbatim substrings before anything enters `draft_brief`.
- **Development AI Assistance Disclosure:** Built with assistance from **Google Antigravity** (Gemini models) for architectural planning, code generation, automated test scaffolding, and Chrome DevTools browser verification under human review and strict anti-hallucination engineering invariants.

---

## 6. Product Roadmap
- **Workspace Persistence Adapters (Optional Sync):** Export/sync approved BriefReady packs directly to Notion, Linear, or Google Docs via opt-in OAuth connectors while preserving zero-auth Incognito mode as the default.
- **Multi-Round Thread Timeline (`Msg 1..N`):** Generalize Message 2 diff evolution into N-turn client email/Slack thread tracking with automatic Change-Order PDF deltas when scope expands post-kickoff.
- **Custom Freelancer Profile Rules:** Let agencies save custom blind-spot checklists, minimum viable budget heuristics, and house payment/revision terms inside `.briefready.json` studio templates.
