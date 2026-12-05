---
name: briefready-invariants
description: Core anti-hallucination, failover, and UX invariants for BriefReady that every contributor and subagent must uphold.
---

# BriefReady Invariants

Follow these non-negotiable engineering and product invariants across all backend, frontend, and documentation work:

1. **Zero Silent Fabrication:** Never present inferred, assumed, or unstated requirements as `Confirmed`.
2. **Verbatim Substring Grounding:** Every `Confirmed` and `Unclear` audit item MUST cite a `source_quote` that is verified to appear in `original_text`, mapped to exact `[start, end]` character indices (`original_text[start:end]`). If an upstream LLM returns a fabricated or ungrounded quote, mark `quote_verified: false`, downgrade `Confirmed` to `Unclear`, and exclude it from `draft_brief`.
3. **Strict `"To be confirmed"` Lock:** Any `draft_brief` scalar field (`project_summary`, `constraints`, `timeline`, `responsibilities`, `definition_of_done`) lacking a verified `Confirmed` requirement MUST default strictly to `"To be confirmed"`. Lists (`deliverables`, `confirmed_features`) must only contain claims backed by verified `Confirmed` audit items.
4. **Never Crash on LLM Failure:** `POST /api/analyze` must NEVER return HTTP 500 due to a missing `GEMINI_API_KEY`, invalid key, upstream rate limit, schema mismatch, or 12-second timeout. Always fall back cleanly to `"mode": "deterministic_fallback"` with HTTP 200 and a valid schema payload.
5. **Minimalist Dark Zero-Auth UI:** Keep the interface dark monochromatic (`#09090B` / `#111113`), crisp 1px zinc borders, zero login/signup screens, zero external databases, and immediately usable in an Incognito browser.
6. **Git & Secret Safety:** Never commit `.env` or API keys. Keep `.gitignore` clean and never push automatically to remote repositories.
