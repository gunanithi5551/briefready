import type { ProjectType } from "../types/briefready";

export type TrapFilter =
  | "ALL"
  | "VAGUE TERMS"
  | "CONTRADICTIONS"
  | "MSG 2 DIFFS"
  | "BLIND SPOTS";

export interface ScopeTrapItem {
  id: string;
  num: string;
  title: string;
  category: Exclude<TrapFilter, "ALL">;
  quoteBefore: string;
  trapSpan: string;
  quoteAfter: string;
  spanVariant: "amber" | "emerald" | "rose";
  verdict: string;
  safeguard: string;
  p1Question: string;
  whyDangerous: string;
}

export const TRAP_FILTERS: TrapFilter[] = [
  "ALL",
  "VAGUE TERMS",
  "CONTRADICTIONS",
  "MSG 2 DIFFS",
  "BLIND SPOTS",
];

export const SCOPE_TRAPS: ScopeTrapItem[] = [
  {
    id: "trap-01",
    num: "01",
    title: 'The "Modern" Trap',
    category: "VAGUE TERMS",
    quoteBefore: '"Build us a ',
    trapSpan: "modern",
    quoteAfter: ' client website with clean layouts and fast load times."',
    spanVariant: "amber",
    verdict: "Vague Quality · Flagged Pre-Scan",
    safeguard: "Visual System: To be confirmed",
    p1Question:
      "Do you have 2–3 reference sites or an existing design system we should match before scoping UI?",
    whyDangerous:
      '"Modern" triggers unbounded redesign cycles unless anchored to approved references or components.',
  },
  {
    id: "trap-02",
    num: "02",
    title: "The Friday Mirage",
    category: "CONTRADICTIONS",
    quoteBefore: '"We need Stripe billing, admin roles, and dashboard analytics live ',
    trapSpan: "this Friday",
    quoteAfter: ' on a starter budget."',
    spanVariant: "rose",
    verdict: "Contradiction · High Risk",
    safeguard: "Timeline vs Scope: Flagged P1 Conflict",
    p1Question:
      "Given auth, Stripe, and admin roles require staged QA, which 1 milestone is realistic for Friday vs Phase 2?",
    whyDangerous:
      "Relative urgent deadlines paired with multi-role features lead directly to unpaid weekend overruns.",
  },
  {
    id: "trap-03",
    num: "03",
    title: "The Ghost Owner",
    category: "BLIND SPOTS",
    quoteBefore: '"Our 8-page site launches July 10 — ',
    trapSpan: "[copy, photos & hosting omitted]",
    quoteAfter: '"',
    spanVariant: "amber",
    verdict: "Missing Responsibility · Locked",
    safeguard: "Responsibilities: To be confirmed",
    p1Question:
      "Who supplies final copy and photography, and which account hosts the production domain & CMS?",
    whyDangerous:
      "When asset and deployment ownership aren't named, launch delays get blamed on engineering.",
  },
  {
    id: "trap-04",
    num: "04",
    title: "The Hidden Budget Clash",
    category: "CONTRADICTIONS",
    quoteBefore: '"Zero monthly hosting spend, ',
    trapSpan: "99.99% uptime + real-time SMS alerts",
    quoteAfter: ' for every booking."',
    spanVariant: "rose",
    verdict: "Cost Contradiction · Caught",
    safeguard: "Constraints: Flagged Feasibility Clash",
    p1Question:
      "SMS gateways and SLA uptime carry vendor fees — should we swap SMS for email or budget Twilio usage?",
    whyDangerous:
      "Conflicting non-functional constraints quietly eat agency margin if absorbed without client sign-off.",
  },
  {
    id: "trap-05",
    num: "05",
    title: "The Msg 2 Backtrack",
    category: "MSG 2 DIFFS",
    quoteBefore: 'Msg 1: "6-page site, $12k" -> Msg 2: "',
    trapSpan: "Partners asked for 8 pages + Client Portal",
    quoteAfter: ', cap $15.5k."',
    spanVariant: "rose",
    verdict: "Msg 2 Conflict · Preserved Both",
    safeguard: "Keep Msg 1 or Use Msg 2 Toggle",
    p1Question:
      "Does the expanded 8-page + portal scope supersede Message 1, and does July 10 still hold with two new pages?",
    whyDangerous:
      "Standard summaries silently overwrite Message 1, erasing proof of how scope grew mid-thread.",
  },
  {
    id: "trap-06",
    num: "06",
    title: "The Unquoted Hallucination",
    category: "VAGUE TERMS",
    quoteBefore: 'LLM guessed "SOC2 audit included" -> ',
    trapSpan: "0 verbatim match in original text",
    quoteAfter: "",
    spanVariant: "emerald",
    verdict: "Blocked by Stage 3 Verifier",
    safeguard: "Stripped · Locked to To be confirmed",
    p1Question:
      "Are any formal compliance or security certifications required beyond standard HTTPS and auth checks?",
    whyDangerous:
      "Unverified model extrapolations turn into accidental legal commitments if placed inside an SOW.",
  },
  {
    id: "trap-07",
    num: "07",
    title: "The Revision Black Hole",
    category: "BLIND SPOTS",
    quoteBefore: '"Send us drafts until the whole leadership team is ',
    trapSpan: "happy with everything",
    quoteAfter: '."',
    spanVariant: "amber",
    verdict: "Missing Definition of Done",
    safeguard: "Definition of Done: To be confirmed",
    p1Question:
      "How many consolidated revision rounds are included per milestone, and who holds final sign-off authority?",
    whyDangerous:
      'Subjective acceptance criteria ("happy with everything") prevents projects from ever closing.',
  },
  {
    id: "trap-08",
    num: "08",
    title: "The Missing Sign-Off",
    category: "MSG 2 DIFFS",
    quoteBefore: '"Looks great over Slack! ',
    trapSpan: "Just start building tomorrow",
    quoteAfter: ', we can finalize details later."',
    spanVariant: "emerald",
    verdict: "Ready for Sign-Off Pack PDF",
    safeguard: "Exports A4 Sign-Off + .briefready.json",
    p1Question:
      "Before kickoff tomorrow, can you confirm Sections 1–3 of the Sign-Off Pack and the remaining To-Be-Confirmed items?",
    whyDangerous:
      "Verbal Slack go-aheads without a locked scope baseline create disputes the moment invoices arrive.",
  },
];

export interface PipelineStageItem {
  id: string;
  stepNum: string;
  label: string;
  clarityText: string;
  riskText: string;
  stageTitle: string;
  stageSummary: string;
  previewQuote: string;
  previewBadges: Array<{ text: string; variant: "emerald" | "amber" | "rose" | "cobalt" }>;
  logs: Array<{ tag: string; message: string; level: "info" | "ok" | "warn" }>;
}

export const PIPELINE_STAGES: PipelineStageItem[] = [
  {
    id: "prescan",
    stepNum: "01",
    label: "Pre-Scan",
    clarityText: "0 / 6 -> 1 / 6 Dimensions",
    riskText: "Risk: Baseline Scan",
    stageTitle: "Deterministic Vague-Term & Signal Pre-Scan",
    stageSummary:
      "Before calling any model, Stage 1 maps character indices on vague adjectives, deadlines, budgets, and URLs.",
    previewQuote:
      '"Need a [modern] 6-page SaaS site [ASAP] with [Stripe checkout] for [$12,000]."',
    previewBadges: [
      { text: "Vague: modern [7:13]", variant: "amber" },
      { text: "Urgent: ASAP [27:31]", variant: "amber" },
      { text: "Budget Signal: $12,000", variant: "cobalt" },
    ],
    logs: [
      { tag: "PRE-SCAN", message: "Tokenized Unicode code points (Array.from safe)", level: "info" },
      { tag: "PRE-SCAN", message: 'Flagged "modern" [7:13] — visual ambiguity risk', level: "warn" },
      { tag: "PRE-SCAN", message: 'Flagged "ASAP" [27:31] — unanchored launch window', level: "warn" },
      { tag: "SIGNALS", message: "Detected 6 pages + $12,000 constraint anchor", level: "ok" },
    ],
  },
  {
    id: "verify",
    stepNum: "02",
    label: "Quote Verify",
    clarityText: "3 / 6 Dimensions Confirmed",
    riskText: "Risk: 78 / 100 High",
    stageTitle: "Schema-Bounded Extraction & Verbatim Grounding",
    stageSummary:
      "Gemini extracts structured requirements (store=False), then Stage 3 verifies every substring exists verbatim or downgrades ungrounded claims.",
    previewQuote:
      'Deliverables: "6-page SaaS site" [Verified] · Hosting Owner: [To be confirmed]',
    previewBadges: [
      { text: "quote_verified: true", variant: "emerald" },
      { text: "Timeline: To be confirmed", variant: "rose" },
      { text: "Responsibilities: To be confirmed", variant: "rose" },
    ],
    logs: [
      { tag: "GEMINI 3.5-FLASH-LITE", message: "store=False · JSON schema validated (642ms)", level: "ok" },
      { tag: "VERIFIER", message: 'Exact slice match: "6-page SaaS site" [14:30]', level: "ok" },
      { tag: "VERIFIER", message: "Ungrounded hosting assumption blocked from brief", level: "warn" },
      { tag: "RISK ENGINE", message: "Overall Score 78/100 (High) · 3 P1 gaps emitted", level: "warn" },
    ],
  },
  {
    id: "diff",
    stepNum: "03",
    label: "Reply Diff",
    clarityText: "5 / 6 Dimensions Confirmed",
    riskText: "Risk: 78 -> 42 Moderate",
    stageTitle: "Message 2 Re-Ingestion & Conflict Preservation",
    stageSummary:
      "Client replies promote only verified Msg 2 quotes while flagging direct Msg 1 vs Msg 2 contradictions side-by-side.",
    previewQuote:
      'Timeline [To be confirmed -> July 10] · Budget [Msg 1: $12k vs Msg 2: $15.5k]',
    previewBadges: [
      { text: "Resolved · Msg 2 [0:26]", variant: "emerald" },
      { text: "Conflict: Budget Msg 1 vs 2", variant: "rose" },
      { text: "2 P1 Questions Checked Off", variant: "cobalt" },
    ],
    logs: [
      { tag: "REPLY DIFF", message: "Audited Msg 2 against 6 current brief fields", level: "info" },
      { tag: "VERIFIER", message: 'Verified Msg 2 timeline: "July 10, 2026"', level: "ok" },
      { tag: "CONFLICT", message: "Preserved Msg 1 ($12k) vs Msg 2 ($15.5k) quotes", level: "warn" },
      { tag: "RISK ENGINE", message: "Recalculated risk delta: 78 -> 42 (Moderate)", level: "ok" },
    ],
  },
  {
    id: "signoff",
    stepNum: "04",
    label: "Sign-Off PDF",
    clarityText: "6 / 6 Scope Locked",
    riskText: "Risk: 24 / 100 Low",
    stageTitle: "Executable Client Sign-Off Pack & Portable Snapshot",
    stageSummary:
      "Export a 5-section A4 Client Sign-Off PDF plus a schema-versioned .briefready.json snapshot preserving all evidence spans and manual edits.",
    previewQuote:
      "briefready-signoff-saas-site.pdf (5 sections) + .briefready.json (v1.0)",
    previewBadges: [
      { text: "5-Section Sign-Off PDF", variant: "emerald" },
      { text: "CSS 3D Risk Breakdown", variant: "cobalt" },
      { text: "Snapshot v1.0 Verified", variant: "emerald" },
    ],
    logs: [
      { tag: "SIGN-OFF PDF", message: "Compiled 5 paginated A4 sections via jsPDF", level: "ok" },
      { tag: "SIGN-OFF PDF", message: "Included open P1/P2 blockers & signature block", level: "info" },
      { tag: "SNAPSHOT", message: "Serialized schema_version=1.0 .briefready.json", level: "ok" },
      { tag: "COMPLETE", message: "Zero invented requirements · Ready for client send", level: "ok" },
    ],
  },
];

export interface UseCaseTemplateItem {
  slug: Exclude<ProjectType, "auto">;
  label: string;
  tagline: string;
  blindSpotsCaught: string[];
  typicalTrap: string;
}

export const USE_CASE_TEMPLATES: UseCaseTemplateItem[] = [
  {
    slug: "web_app",
    label: "Web App / SaaS",
    tagline: "Multi-role dashboards, auth, Stripe billing, and database ownership.",
    blindSpotsCaught: ["Auth & RBAC roles", "DB/API integrations", "Staging & error states"],
    typicalTrap: "Requests 4+ core workflows with an unstated hosting & error-handling owner.",
  },
  {
    slug: "marketing_website",
    label: "Marketing Site",
    tagline: "Conversion pages, CMS editing, SEO redirects, and launch copy.",
    blindSpotsCaught: ["Exact page count", "Copy & photo ownership", "Analytics & redirects"],
    typicalTrap: "Assumes design includes copywriting, photography sourcing, and CMS setup.",
  },
  {
    slug: "mobile_app",
    label: "Mobile App",
    tagline: "iOS/Android parity, store developer accounts, offline & push flows.",
    blindSpotsCaught: ["Platform parity", "App Store account owner", "Push & offline sync"],
    typicalTrap: "Asks for an app without clarifying Apple/Google review accounts or backend APIs.",
  },
  {
    slug: "internal_tool",
    label: "Internal Tool",
    tagline: "Ops portals, CSV imports, IT SSO permissions, and maintenance.",
    blindSpotsCaught: ["CSV/input schemas", "IT access permissions", "Maintenance owner"],
    typicalTrap: "Skips sample data formats and VPN/SSO approval lead times until week three.",
  },
  {
    slug: "design_branding",
    label: "Design / Brand",
    tagline: "Figma deliverables, SVG/print packs, revision caps, and licensing.",
    blindSpotsCaught: ["Figma/SVG formats", "Revision round cap", "Font & stock licensing"],
    typicalTrap: "Leaves font licensing and revision limits open-ended under vague adjectives.",
  },
];

export interface AuditTrailStep {
  num: string;
  title: string;
  subtitle: string;
  detail: string;
}

export const AUDIT_TRAIL_STEPS: AuditTrailStep[] = [
  {
    num: "01",
    title: "Paste Any Raw Client Thread",
    subtitle: "Email, Slack, WhatsApp, or vague 1-liner",
    detail:
      "Select an optional Project-Type template or leave Auto enabled. Stage 1 immediately scans Unicode character spans with zero network latency.",
  },
  {
    num: "02",
    title: "Inspect Evidence & Risk Score",
    subtitle: "Click cards to jump straight to exact quotes",
    detail:
      "Every Confirmed claim links back to a verified verbatim span. Unverified claims and vague terms stay isolated from your Draft Brief.",
  },
  {
    num: "03",
    title: "Merge Client Replies (Msg 2)",
    subtitle: "Upgrade resolved gaps · Flag scope conflicts",
    detail:
      "Paste the client's follow-up answers. Resolved fields update with Msg 2 citations while changed budgets or dates trigger Conflict resolution toggles.",
  },
  {
    num: "04",
    title: "Export Sign-Off PDF or Snapshot",
    subtitle: "Clean SOW pack + portable .briefready.json",
    detail:
      "Download a 5-section A4 Sign-Off Pack PDF with open P1 blockers and signature lines, or save an exact .briefready.json snapshot for your team.",
  },
];
