# BriefReady — Progress Log

## Phase 0 — Workspace Skill, Failover Spec & Git Hygiene
- [x] `.agents/skills/briefready-invariants/SKILL.md` created with anti-hallucination, grounding, fallback, and UI invariants
- [x] `SPEC.md` created documenting API contract, 3-stage pipeline, and acceptance criteria
- [x] `.gitignore` created excluding `.env`, `node_modules`, `.venv`, `__pycache__`, `dist`, and test caches
- [x] Phase 0 verification check (`Phase 0 check OK` — valid frontmatter, `SPEC.md`, `PROGRESS.md`, `.gitignore` present)

## Phase 1 — Backend & 3-Stage Anti-Hallucination Pipeline (`/backend`)
- [x] `backend/requirements.txt` and Python 3.12 virtual environment (`google-genai==3.7.0`, FastAPI, Pydantic v2, Uvicorn, pytest, httpx)
- [x] `backend/app/` schemas, Stage 1 prescan, Stage 2 Gemini Interactions API extractor (`gemini-4-hydrogen`, 12s timeout), Stage 3 verifier/fallback/assembler, FastAPI `/api/health` and `/api/analyze`
- [x] `backend/tests/test_analyze.py` passing (`9 passed in 0.95s`, zero warnings)

## Phase 2 — Minimalist Split-Pane Evidence Workbench (`/frontend`)
- [x] React 18 + TypeScript + Vite + Tailwind + Lucide frontend scaffold and `/api` proxy
- [x] Command Bar, Left Evidence Pane, 3 Right Tabs, Sticky Export Bar, `localStorage` persistence
- [x] `npm run build` (`tsc && vite build`) and `npx tsc --noEmit` passing cleanly (`dist/assets/index-CScy-UsG.js`, `dist/assets/index-DuBaApe5.css`)
- [x] End-to-end live browser verification (`http://127.0.0.1:5173`): all 3 samples analyzed, `Locate` activated `[data-evidence-active="true"]` with intact `Next.js` sentence span, inline edits persisted across full page reload, clipboard exports matched edits, 0 console/page errors, desktop (1440x900) and mobile (390x844) layouts verified

## Phase 3 — Server Deployment Bundle & Judge-Ready Documentation
- [x] `backend/Dockerfile`, `compose.yaml`, `Caddyfile`, `deploy.sh` (LF line endings verified), `.env.example`
- [x] `README.md` with Mermaid 3-Stage architecture, local & Docker/Caddy deployment guide, Submission Integrity Disclosures, and 3 Round 3 Improvements
- [x] Final verification passed (`docker compose config OK`, `pytest backend/tests -v`: `10 passed in 0.88s`, `npm run build` (`tsc && vite build` `✓ built in 2.83s`), `npx tsc --noEmit` exit `0`)

## Post-Phase 3 — Live Gemini `.env` Loading, Failover Chain & Emoji Span Fixes
- [x] Loaded both root `.env` and `backend/.env` via `Path(__file__).resolve()`, stripped quotes/whitespace, and added `LLM_API_KEY` fallback in [llm_extractor.py](backend/app/llm_extractor.py) & [main.py](backend/app/main.py)
- [x] Configured `gemini-3.5-flash-lite` primary model with automatic `gemini-3.8-flash` retry on HTTP 404/429/503 within 12s budget, explicit fallback reason logging, and `/api/health` reporting `{"status":"ok","llm_configured":bool,"model":str}`
- [x] Updated [spans.ts](frontend/src/utils/spans.ts) and [EvidencePane.tsx](frontend/src/components/EvidencePane.tsx) to slice by Unicode code points (`Array.from`) so emojis do not shift quote highlights
- [x] Verified `pytest backend/tests -v` (`13 passed in 0.88s`), `npm run build` + `npx tsc --noEmit` (`✓ built in 3.43s`), live `GET /api/health` (`200`), and live `POST /api/analyze` (`mode: llm_verified`, `processing_ms: 5174`)

## Vercel Deployment Readiness
- [x] Added [vercel.json](vercel.json) (Vercel Services: `frontend/` Vite + `backend/` FastAPI `app.main:app` with `/api/(.*)` -> backend and `/(.*)` -> frontend rewrites)
- [x] Verified cross-platform [requirements.txt](backend/requirements.txt), added [backend/.python-version](backend/.python-version) (`3.12`), confirmed process env reading without `.env`, and confirmed relative `/api/analyze` call in [App.tsx](frontend/src/App.tsx)
- [x] Added [.vercelignore](.vercelignore) and `Deploy on Vercel` section in [README.md](README.md); verified `backend/Dockerfile`, `compose.yaml`, `Caddyfile`, `deploy.sh`, and `.env` remain untouched
- [x] Local verification gate passed: `pytest backend\tests -v` (`13 passed in 1.42s`) and `npm run build` (`✓ built in 18.15s`)

## Round 3 Improvement 1 — Client-Reply Re-Ingestion & Diff-Based Brief Evolution
- [x] Backend `POST /api/analyze/reply` implemented in [schemas.py](backend/app/schemas.py), [llm_extractor.py](backend/app/llm_extractor.py), [assembler.py](backend/app/assembler.py), [reply_analyzer.py](backend/app/reply_analyzer.py), and [main.py](backend/app/main.py) with Stage 3 `verify_quote_span` grounding, conflict detection (`status: "Conflict"` + `conflict_details`), question resolution, and deterministic fallback parity
- [x] Frontend reply workbench implemented in [briefready.ts](frontend/src/types/briefready.ts), [samples.ts](frontend/src/data/samples.ts), [spans.ts](frontend/src/utils/spans.ts), [storage.ts](frontend/src/utils/storage.ts), [exportMarkdown.ts](frontend/src/utils/exportMarkdown.ts), [EvidencePane.tsx](frontend/src/components/EvidencePane.tsx), [AuditTab.tsx](frontend/src/components/AuditTab.tsx), [QuestionsTab.tsx](frontend/src/components/QuestionsTab.tsx), and [App.tsx](frontend/src/App.tsx)
- [x] Schema parity audited (`previous_value` / `new_value` aligned as `string | null` in `EvolutionDiffItem`) and 6 reply tests added in [test_analyze_reply.py](backend/tests/test_analyze_reply.py)
- [x] Verified `pytest backend\tests -v` (`21 passed in 0.99s`), `npm run build` + `npx tsc --noEmit` (exit `0`), live browser E2E (`Brief Evolution Diff`, `Resolved (Msg 2)`, `Conflict (Msg 1 vs Msg 2)`, `Keep Msg 1` / `Use Msg 2`, Msg 2 span highlight, `localStorage` reload persistence, zero JS/page errors), and clean `git status`

## Round 3 Improvement 2 — Scope Contradiction & Risk-Scoring Engine with Project-Type Templates
- [x] Backend project-type templates (`auto`, `web_app`, `marketing_website`, `mobile_app`, `internal_tool`, `design_branding`) and hybrid rule + LLM contradiction & risk-scoring engine implemented in [profiles.py](backend/app/profiles.py), [risk_engine.py](backend/app/risk_engine.py), [schemas.py](backend/app/schemas.py), [llm_extractor.py](backend/app/llm_extractor.py), [fallback.py](backend/app/fallback.py), [assembler.py](backend/app/assembler.py), [reply_analyzer.py](backend/app/reply_analyzer.py), and [main.py](backend/app/main.py)
- [x] Frontend template selector, `Scope Risk Score` gauge (`0–100` + `Low`/`Moderate`/`High`/`Critical` badge, post-reply `Risk: previous -> current` delta, expandable 6-category breakdown), and `Scope Contradictions` alert cards with clickable `Msg 1`/`Msg 2` quote chips implemented in [briefready.ts](frontend/src/types/briefready.ts), [projectTypes.ts](frontend/src/data/projectTypes.ts), [storage.ts](frontend/src/utils/storage.ts), [EvidencePane.tsx](frontend/src/components/EvidencePane.tsx), [RiskAssessmentCard.tsx](frontend/src/components/RiskAssessmentCard.tsx), [AuditTab.tsx](frontend/src/components/AuditTab.tsx), and [App.tsx](frontend/src/App.tsx)
- [x] Verified 1:1 Pydantic (`backend/app/schemas.py`) <-> TypeScript (`frontend/src/types/briefready.ts`) parity and added 8 tests in [test_risk_engine.py](backend/tests/test_risk_engine.py) covering all 5 templates, contradictory scope with verified spans, post-reply risk score reduction, and deterministic fallback parity
- [x] Verified `backend\.venv\Scripts\python.exe -m pytest backend\tests -v` (`29 passed in 1.12s`), `npm run build` + `npx tsc --noEmit` (exit `0`), live browser E2E (`http://127.0.0.1:5173`: template switching, `Scope Risk Score` `77 / 100` `Critical`, 4 `Scope Contradictions` cards, quote chip click highlighting `[data-evidence-active="true"]`, `Load Matching Sample Reply` post-reply delta, zero page/API errors), and clean `git status`

## Round 3 Improvement 3 — Client Sign-Off Pack PDF & Portable `.briefready.json` Audit Snapshots
- [x] Installed `jspdf` in `frontend/` and implemented client-side 5-section PDF generator in [exportSignOffPdf.ts](frontend/src/utils/exportSignOffPdf.ts) (`buildSignOffPdfData` + `exportSignOffPdf`, WinAnsi-safe sanitization via `sanitizePdfText`, `briefready-signoff-<slug>.pdf`, automatic pagination, `[Msg 1]`/`[Msg 2]` tags, To-Be-Confirmed/Contradictions callout, Deliverables Checklist, P1/P2/P3 Open Questions excluding resolved items, and Client Approval & Sign-Off Block)
- [x] Built [SignOffPreviewModal.tsx](frontend/src/components/SignOffPreviewModal.tsx) using native `<dialog>` (`showModal()`, `closedby="any"` + pointer light-dismiss fallback, scroll containment in [index.css](frontend/src/index.css)) with decoupled `SignOffFrontCard` (`Front · Client Sign-Off`) and `SignOffBackCard` (`Back · Internal Risk`) components ready for a Phase 4 CSS 3D card flip
- [x] Implemented portable `.briefready.json` export/import in [snapshotIO.ts](frontend/src/utils/snapshotIO.ts), [ExportActionBar.tsx](frontend/src/components/ExportActionBar.tsx), [storage.ts](frontend/src/utils/storage.ts), and [App.tsx](frontend/src/App.tsx) with `schema_version: "1.0"`, strict runtime validation, empty-state `Import Snapshot (.briefready.json)` button, and `role="alert"` error handling preserving current state on invalid files (plus legacy `localStorage` `risk_assessment` hydration guards)
- [x] Verified `node --test frontend\tests\snapshotAndPdf.test.mjs` (`3 passed, 0 failed`), `npx tsc --noEmit` + `npm run build` (exit `0`), `backend\.venv\Scripts\python.exe -m pytest backend\tests -v` (`29 passed in 1.09s`), live browser E2E (`briefready-signoff-*.pdf` & `briefready-snapshot-*.briefready.json` downloads, Reset -> valid snapshot restore -> malformed JSON `role="alert"` banner with state preserved, `0` console/page errors), and clean `git status` (`backend/Dockerfile`, `compose.yaml`, `Caddyfile`, `deploy.sh`, `vercel.json`, and `.env` untouched)
