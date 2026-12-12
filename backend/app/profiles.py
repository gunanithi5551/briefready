"""Project-type templates: domain blind-spot checklists, inference, and category risk weights."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Optional

from .schemas import CORE_CATEGORIES, CategoryType, ProjectType, QuestionPriorityType


@dataclass(frozen=True)
class BlindSpotSpec:
    """Single domain blind spot checked during auditing and fallback questioning."""

    label: str
    category: CategoryType
    signal_pattern: re.Pattern[str]
    question: str
    priority: QuestionPriorityType = "P2"


@dataclass(frozen=True)
class ProjectProfile:
    """Project-type template defining blind spots and category risk weights."""

    project_type: ProjectType
    display_name: str
    blind_spots: tuple[BlindSpotSpec, ...]
    category_weights: dict[CategoryType, float]
    inference_pattern: Optional[re.Pattern[str]] = None

    @property
    def blind_spot_labels(self) -> list[str]:
        return [bs.label for bs in self.blind_spots]


def _rx(pattern: str) -> re.Pattern[str]:
    return re.compile(pattern, re.IGNORECASE)


PROFILES: dict[ProjectType, ProjectProfile] = {
    "web_app": ProjectProfile(
        project_type="web_app",
        display_name="Web App",
        inference_pattern=_rx(
            r"\b(?:web\s*app(?:lication)?|saas|dashboard|portal|auth(?:entication)?|login|sign\s*up|stripe|billing|database|postgres|supabase|api\s+integration|admin\s+panel|role-based)\b"
        ),
        category_weights={
            "Deliverables": 0.18,
            "Features": 0.24,
            "Constraints": 0.18,
            "Timeline": 0.16,
            "Responsibilities": 0.12,
            "Definition of Done": 0.12,
        },
        blind_spots=(
            BlindSpotSpec(
                label="auth/roles",
                category="Features",
                signal_pattern=_rx(r"\b(?:auth(?:entication)?|login|log\s*in|sign\s*up|oauth|sso|roles?|rbac|permissions?|admin)\b"),
                question="Which authentication method (email/password, OAuth, SSO) and user roles/permissions are required in v1?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="database/data ownership",
                category="Responsibilities",
                signal_pattern=_rx(r"\b(?:database|postgres(?:ql)?|mysql|mongodb|supabase|firebase|data\s+ownership|schema|migration|backup)\b"),
                question="Which database/storage stack should be used, and who owns the production database account and backups?",
                priority="P2",
            ),
            BlindSpotSpec(
                label="API integrations",
                category="Features",
                signal_pattern=_rx(r"\b(?:api|webhook|stripe|razorpay|paypal|oauth|crm|zapier|third-party|integration)\b"),
                question="Which third-party APIs or webhooks are in scope, and are sandbox/API credentials already available?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="hosting/deployment",
                category="Responsibilities",
                signal_pattern=_rx(r"\b(?:host(?:ing)?|deploy(?:ment)?|vercel|aws|gcp|azure|docker|cloudflare|domain|dns)\b"),
                question="Who is providing and managing cloud hosting, environment secrets, and production deployment?",
                priority="P2",
            ),
            BlindSpotSpec(
                label="error states",
                category="Definition of Done",
                signal_pattern=_rx(r"\b(?:error\s+states?|empty\s+states?|fallback|retry|validation|edge\s+cases?|loading\s+states?)\b"),
                question="What error handling, empty states, and validation/QA criteria must pass before sign-off?",
                priority="P2",
            ),
        ),
    ),
    "marketing_website": ProjectProfile(
        project_type="marketing_website",
        display_name="Marketing Site",
        inference_pattern=_rx(
            r"\b(?:marketing\s+(?:web)?site|landing\s+page|company\s+website|brochure\s+site|webflow|wordpress|seo|cms|blog|pricing\s+page|hero\s+section)\b"
        ),
        category_weights={
            "Deliverables": 0.22,
            "Features": 0.14,
            "Constraints": 0.16,
            "Timeline": 0.18,
            "Responsibilities": 0.18,
            "Definition of Done": 0.12,
        },
        blind_spots=(
            BlindSpotSpec(
                label="exact page count",
                category="Deliverables",
                signal_pattern=_rx(r"\b(?:\d+[-\s]+pages?|landing\s+page|home\s+page|about\s+page|pricing\s+page)\b"),
                question="What is the exact list and count of pages/templates included in v1?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="copy/photo ownership",
                category="Responsibilities",
                signal_pattern=_rx(r"\b(?:copy(?:writing)?|content|photos?|photography|images?|brand\s+assets?|illustrations?)\b"),
                question="Who is responsible for delivering final website copy, photography, and brand assets, and by when?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="CMS vs static",
                category="Constraints",
                signal_pattern=_rx(r"\b(?:cms|wordpress|webflow|sanity|contentful|strapi|static\s+site|no\s+cms|headless)\b"),
                question="Does the site require an editable CMS (e.g., Webflow/WordPress/Sanity) or a static build?",
                priority="P2",
            ),
            BlindSpotSpec(
                label="SEO/redirects",
                category="Definition of Done",
                signal_pattern=_rx(r"\b(?:seo|meta\s+tags?|sitemap|redirects?|301|open\s+graph|canonical)\b"),
                question="Are technical SEO basics (meta tags, sitemap, 301 redirects from existing URLs) required for launch?",
                priority="P2",
            ),
            BlindSpotSpec(
                label="analytics/forms",
                category="Features",
                signal_pattern=_rx(r"\b(?:analytics|ga4|plausible|posthog|pixel|contact\s+form|lead\s+form|newsletter|hubspot)\b"),
                question="Which analytics trackers and lead/contact form integrations (CRM, email routing) are needed?",
                priority="P2",
            ),
        ),
    ),
    "mobile_app": ProjectProfile(
        project_type="mobile_app",
        display_name="Mobile App",
        inference_pattern=_rx(
            r"\b(?:mobile\s+app|ios|android|react\s+native|flutter|swift|kotlin|app\s+store|play\s+store|testflight|push\s+notifications?)\b"
        ),
        category_weights={
            "Deliverables": 0.20,
            "Features": 0.22,
            "Constraints": 0.18,
            "Timeline": 0.16,
            "Responsibilities": 0.12,
            "Definition of Done": 0.12,
        },
        blind_spots=(
            BlindSpotSpec(
                label="iOS/Android/cross-platform",
                category="Constraints",
                signal_pattern=_rx(r"\b(?:ios|android|react\s+native|flutter|cross-platform|swift|kotlin|iphone|ipad)\b"),
                question="Which target platforms are required (iOS only, Android only, or cross-platform React Native/Flutter)?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="store account ownership",
                category="Responsibilities",
                signal_pattern=_rx(r"\b(?:app\s+store|play\s+store|apple\s+developer|google\s+play|testflight|store\s+submission)\b"),
                question="Do you already have Apple Developer / Google Play Console accounts, and who owns store submission?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="offline/push needs",
                category="Features",
                signal_pattern=_rx(r"\b(?:offline|push\s+notifications?|fcm|apns|local\s+storage|sync)\b"),
                question="Are offline mode/local caching or push notifications required in the initial release?",
                priority="P2",
            ),
            BlindSpotSpec(
                label="backend API",
                category="Features",
                signal_pattern=_rx(r"\b(?:backend|api|rest|graphql|server|endpoints?|supabase|firebase)\b"),
                question="Is a backend API already built and documented, or is backend development also part of this scope?",
                priority="P1",
            ),
        ),
    ),
    "internal_tool": ProjectProfile(
        project_type="internal_tool",
        display_name="Internal Tool",
        inference_pattern=_rx(
            r"\b(?:internal\s+tool|back-?office|ops\s+tool|csv|spreadsheet|import|export|etl|retool|intranet|it\s+team|staff\s+portal)\b"
        ),
        category_weights={
            "Deliverables": 0.16,
            "Features": 0.22,
            "Constraints": 0.20,
            "Timeline": 0.14,
            "Responsibilities": 0.16,
            "Definition of Done": 0.12,
        },
        blind_spots=(
            BlindSpotSpec(
                label="input schema/CSV format",
                category="Features",
                signal_pattern=_rx(r"\b(?:csv|excel|xlsx|json|schema|import|export|columns?|sample\s+data)\b"),
                question="Can you share a sample input file or exact CSV/data schema the tool must parse or export?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="IT permissions/roles",
                category="Constraints",
                signal_pattern=_rx(r"\b(?:it\s+permissions?|sso|okta|active\s+directory|roles?|access\s+control|vpn|security\s+review)\b"),
                question="What internal IT security approvals, SSO/VPN requirements, or role permissions apply?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="local vs cloud hosting",
                category="Constraints",
                signal_pattern=_rx(r"\b(?:on-?prem|local|intranet|cloud|vpc|docker|self-hosted|aws|azure|gcp)\b"),
                question="Will this tool run on-premises/internal network or in a cloud environment?",
                priority="P2",
            ),
            BlindSpotSpec(
                label="maintenance owner",
                category="Responsibilities",
                signal_pattern=_rx(r"\b(?:maint(?:ain|enance)|owner|handoff|support|on-?call|internal\s+team)\b"),
                question="Who will own ongoing maintenance, bug fixes, and schema updates after handoff?",
                priority="P2",
            ),
        ),
    ),
    "design_branding": ProjectProfile(
        project_type="design_branding",
        display_name="Design / Brand",
        inference_pattern=_rx(
            r"\b(?:brand(?:ing)?|logo|identity|figma|design\s+system|style\s+guide|typography|color\s+palette|ui\s+kit|illustrations?|print|packaging)\b"
        ),
        category_weights={
            "Deliverables": 0.24,
            "Features": 0.10,
            "Constraints": 0.16,
            "Timeline": 0.16,
            "Responsibilities": 0.16,
            "Definition of Done": 0.18,
        },
        blind_spots=(
            BlindSpotSpec(
                label="source deliverables (Figma/SVG/print)",
                category="Deliverables",
                signal_pattern=_rx(r"\b(?:figma|svg|ai|eps|pdf|print|source\s+files?|vector|sketch)\b"),
                question="Which exact source file formats and deliverables (Figma, SVG, print-ready PDF, brand guidelines) are expected?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="existing brand assets",
                category="Responsibilities",
                signal_pattern=_rx(r"\b(?:existing\s+brand|brand\s+guidelines?|logo|fonts?|color\s+palette|moodboard|style\s+guide)\b"),
                question="Do existing brand guidelines, logos, or fonts exist that we must follow, or are we creating them from scratch?",
                priority="P2",
            ),
            BlindSpotSpec(
                label="revision cap",
                category="Definition of Done",
                signal_pattern=_rx(r"\b(?:revisions?|rounds?|iterations?|feedback\s+cycles?|sign-?off)\b"),
                question="How many rounds of design revisions are included before final sign-off?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="licensing",
                category="Constraints",
                signal_pattern=_rx(r"\b(?:licens(?:e|ing)|commercial\s+rights|font\s+licens|stock\s+photos?|copyright|ip\s+transfer)\b"),
                question="Who covers commercial font/stock asset licensing, and what IP transfer terms are expected?",
                priority="P2",
            ),
        ),
    ),
    "auto": ProjectProfile(
        project_type="auto",
        display_name="Auto",
        category_weights={cat: round(1.0 / len(CORE_CATEGORIES), 4) for cat in CORE_CATEGORIES},
        blind_spots=(
            BlindSpotSpec(
                label="deliverable inventory",
                category="Deliverables",
                signal_pattern=_rx(r"\b(?:\d+[-\s]+(?:pages?|screens?|views?|deliverables?)|landing\s+page|web\s+app|mobile\s+app|dashboard)\b"),
                question="Which exact deliverables, pages, or screens are included in v1?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="timeline & milestones",
                category="Timeline",
                signal_pattern=_rx(r"\b(?:by|before|within|deadline|launch\s+date|\d{4}-\d{2}-\d{2}|weeks?|months?)\b"),
                question="What is the target calendar launch date and review milestone schedule?",
                priority="P1",
            ),
            BlindSpotSpec(
                label="budget & constraints",
                category="Constraints",
                signal_pattern=_rx(r"(?:[$€£₹]\s*\d+|\b(?:budget|stack|React|Next\.js|WordPress|Webflow|Shopify|iOS|Android)\b)"),
                question="What is your target budget range and any required tech stack or platform constraints?",
                priority="P2",
            ),
            BlindSpotSpec(
                label="asset/hosting ownership",
                category="Responsibilities",
                signal_pattern=_rx(r"\b(?:copy|content|hosting|domain|assets?|provide|supply)\b"),
                question="Who owns copy, brand assets, domain/DNS, and production hosting?",
                priority="P2",
            ),
            BlindSpotSpec(
                label="acceptance sign-off",
                category="Definition of Done",
                signal_pattern=_rx(r"\b(?:sign-?off|acceptance|uat|qa|revisions?|handoff)\b"),
                question="What acceptance criteria and revision limits define final sign-off?",
                priority="P2",
            ),
        ),
    ),
}

_AUTO_INFERENCE_ORDER: tuple[ProjectType, ...] = (
    "mobile_app",
    "design_branding",
    "internal_tool",
    "web_app",
    "marketing_website",
)


def resolve_project_profile(requested_type: ProjectType, text: str) -> ProjectProfile:
    """Resolve explicit ProjectType or infer the best-matching template deterministically when 'auto'."""
    if requested_type != "auto" and requested_type in PROFILES:
        return PROFILES[requested_type]

    best_profile: Optional[ProjectProfile] = None
    best_hits = 0
    for candidate_key in _AUTO_INFERENCE_ORDER:
        profile = PROFILES[candidate_key]
        if profile.inference_pattern is None:
            continue
        hits = len(profile.inference_pattern.findall(text))
        if hits > best_hits:
            best_hits = hits
            best_profile = profile

    return best_profile if best_profile is not None else PROFILES["auto"]


def find_missing_blind_spots(profile: ProjectProfile, text: str) -> list[BlindSpotSpec]:
    """Return profile blind spots that are not explicitly addressed in text."""
    return [bs for bs in profile.blind_spots if not bs.signal_pattern.search(text)]


def format_profile_prompt_section(profile: ProjectProfile) -> str:
    """Format active profile blind spots for injection into Stage 2 Gemini prompts."""
    lines = [
        f"Active Project-Type Profile: {profile.display_name} (`{profile.project_type}`)",
        "Check these domain-specific blind spots (flag as Missing/Unclear or ask a question if unstated):",
    ]
    for bs in profile.blind_spots:
        lines.append(f"- [{bs.category}] {bs.label}")
    return "\n".join(lines)
