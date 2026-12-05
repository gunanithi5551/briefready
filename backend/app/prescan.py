"""Stage 1 — Deterministic zero-LLM pre-scan for vague terms and concrete scope signals."""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from .schemas import VagueTerm

VAGUE_TERM_DEFINITIONS: tuple[tuple[str, str], ...] = (
    (
        r"\bmodern\b",
        "'modern' is subjective — could mean minimalist SaaS UI, 3D motion, or dark mode; define visual references and layout expectations.",
    ),
    (
        r"\bsimple\b",
        "'simple' hides scope boundaries — clarify exact user flows, page count, and what features are intentionally excluded.",
    ),
    (
        r"\bclean\b",
        "'clean' is an aesthetic preference, not a measurable spec — ask for 2-3 reference URLs or design guidelines.",
    ),
    (
        r"\bASAP\b",
        "'ASAP' sets an unanchored deadline — confirm a calendar launch date, review turnaround, and rush pricing if urgent.",
    ),
    (
        r"\bquickly\b",
        "'quickly' is unmeasurable — agree on concrete milestone dates and feedback SLA before quoting.",
    ),
    (
        r"\bfast\b",
        "'fast' may refer to delivery speed or runtime performance — clarify target dates vs. Core Web Vitals / load-time budgets.",
    ),
    (
        r"\bsoon\b",
        "'soon' lacks a fixed date — establish target kickoff and launch dates to avoid schedule drift.",
    ),
    (
        r"\buser[-\s]+friendly\b",
        "'user-friendly' does not specify workflows or accessibility targets — clarify user roles, onboarding needs, and WCAG level.",
    ),
    (
        r"\bstandard\b",
        "'standard' assumes shared expectations — spell out exact included pages, integrations, and security/SEO baselines.",
    ),
    (
        r"\bcheap\b",
        "'cheap' signals price sensitivity without a ceiling — confirm an explicit budget range to scope trade-offs up front.",
    ),
    (
        r"\bnice\b",
        "'nice' is purely subjective — replace with concrete UI references or brand guidelines.",
    ),
    (
        r"\bgood\b",
        "'good' provides no acceptance threshold — define measurable quality criteria (browser support, speed, copy readiness).",
    ),
    (
        r"\bbest\b",
        "'best' invites gold-plating and endless revisions — establish explicit 'good enough for v1' acceptance criteria.",
    ),
    (
        r"\bprofessional\b",
        "'professional' varies across industries — clarify brand tone, custom photography/copy availability, and design depth.",
    ),
    (
        r"\bpolished\b",
        "'polished' often implies micro-interactions, custom assets, and QA rounds — define animation/QA scope explicitly.",
    ),
    (
        r"\bseamless\b",
        "'seamless' hides integration and edge-case complexity — clarify third-party APIs, auth state, and error-handling scope.",
    ),
)

_RESPONSIVE_BREAKPOINT_RE = re.compile(
    r"\b(?:mobile|tablet|desktop|ios|android|phone|smartphone|iphone|ipad|widescreen|laptop|breakpoints?|viewports?)\b|\b\d{3,4}\s*px\b",
    re.IGNORECASE,
)
_RESPONSIVE_TERM_RE = re.compile(r"\bresponsive\b", re.IGNORECASE)
_RESPONSIVE_RISK_NOTE = (
    "'responsive' lacks target devices or breakpoints — confirm mobile, tablet, and desktop layouts plus minimum viewport widths."
)

_SIGNAL_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "dates_deadlines",
        re.compile(
            r"\b(?:"
            r"(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?"
            r"|\d{4}-\d{2}-\d{2}"
            r"|\d{1,2}/\d{1,2}/\d{2,4}"
            r"|(?:by|before|within|in)\s+(?:next\s+)?(?:\d+\s+(?:days?|weeks?|months?)|Q[1-4](?:\s+\d{4})?|end\s+of\s+(?:week|month|quarter)|Monday|Tuesday|Wednesday|Thursday|Friday)"
            r")\b",
            re.IGNORECASE,
        ),
    ),
    (
        "counts",
        re.compile(
            r"\b\d+[-\s]+(?:pages?|screens?|views?|sections?|forms?|users?|integrations?|templates?|products?|languages?|roles?|endpoints?)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "budgets",
        re.compile(
            r"(?:[$€£₹]\s*\d[\d,]*(?:\.\d+)?(?:\s*[kKmM])?|\b\d[\d,]*(?:\.\d+)?\s*(?:USD|EUR|GBP|INR|dollars?|rupees?)\b)",
            re.IGNORECASE,
        ),
    ),
    (
        "urls",
        re.compile(
            r"(?:https?://[^\s<>\"')]+|www\.[^\s<>\"')]+|\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|io|org|net|in|co|app|dev)\b)",
            re.IGNORECASE,
        ),
    ),
    (
        "deliverables",
        re.compile(
            r"\b(?:"
            r"landing\s+page|marketing\s+(?:site|website)|company\s+website|web\s+app(?:lication)?|mobile\s+app|iOS\s+app|Android\s+app"
            r"|dashboard|admin\s+panel|client\s+portal|customer\s+portal|e-?commerce\s+(?:store|site)|checkout\s+flow"
            r"|booking\s+(?:system|flow)|blog|CMS|CRM|REST\s+API|API\s+integration|pricing\s+page|contact\s+form|signup\s+flow"
            r"|design\s+system|Figma\s+(?:mockups?|prototypes?|files?)"
            r")\b",
            re.IGNORECASE,
        ),
    ),
)


@dataclass(frozen=True)
class SignalMatch:
    """Exact substring match for a deterministic signal in raw_request."""

    kind: str
    text: str
    start: int
    end: int


@dataclass
class PreScanResult:
    """Combined Stage 1 deterministic output."""

    vague_terms: list[VagueTerm] = field(default_factory=list)
    signals: dict[str, list[SignalMatch]] = field(default_factory=dict)

    def has_responsive_breakpoints(self, text: str) -> bool:
        """Return True if the request explicitly specifies target devices or breakpoints."""
        return bool(_RESPONSIVE_BREAKPOINT_RE.search(text))

    def prompt_summary(self) -> str:
        """Format Stage 1 findings concisely to anchor Stage 2 LLM extraction."""
        lines: list[str] = []
        if self.vague_terms:
            terms_preview = ", ".join(f'"{v.term}" [{v.start}:{v.end}]' for v in self.vague_terms[:15])
            lines.append(f"- Vague terms detected: {terms_preview}")
        for kind, matches in self.signals.items():
            if matches:
                sample = ", ".join(f'"{m.text}"' for m in matches[:8])
                lines.append(f"- {kind}: {sample}")
        return "\n".join(lines) if lines else "- No explicit numeric, date, budget, or URL signals detected."


def run_prescan(raw_request: str) -> PreScanResult:
    """Scan raw_request deterministically for vague phrasing and concrete signals."""
    vague_matches: list[VagueTerm] = []
    occupied_ranges: list[tuple[int, int]] = []

    patterns: list[tuple[re.Pattern[str], str]] = [
        (re.compile(pattern, re.IGNORECASE), why_risky)
        for pattern, why_risky in VAGUE_TERM_DEFINITIONS
    ]

    if not _RESPONSIVE_BREAKPOINT_RE.search(raw_request):
        patterns.append((_RESPONSIVE_TERM_RE, _RESPONSIVE_RISK_NOTE))

    for regex, why_risky in patterns:
        for match in regex.finditer(raw_request):
            start, end = match.start(), match.end()
            if any(not (end <= s or start >= e) for s, e in occupied_ranges):
                continue
            occupied_ranges.append((start, end))
            vague_matches.append(
                VagueTerm(
                    term=raw_request[start:end],
                    start=start,
                    end=end,
                    why_risky=why_risky,
                )
            )

    vague_matches.sort(key=lambda item: (item.start, item.end))

    signals: dict[str, list[SignalMatch]] = {kind: [] for kind, _ in _SIGNAL_PATTERNS}
    for kind, regex in _SIGNAL_PATTERNS:
        seen_spans: set[tuple[int, int]] = set()
        for match in regex.finditer(raw_request):
            span = (match.start(), match.end())
            if span in seen_spans:
                continue
            seen_spans.add(span)
            signals[kind].append(
                SignalMatch(
                    kind=kind,
                    text=raw_request[span[0]:span[1]],
                    start=span[0],
                    end=span[1],
                )
            )

    return PreScanResult(vague_terms=vague_matches, signals=signals)
