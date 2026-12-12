import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(
  path.resolve(process.cwd(), "frontend/package.json")
);
const esbuild = require("esbuild");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "briefready-test-"));

async function loadTsModule(entryRelPath) {
  const entryAbs = path.resolve(process.cwd(), entryRelPath);
  const outAbs = path.join(
    tmpDir,
    `${path.basename(entryRelPath, ".ts")}.mjs`
  );
  await esbuild.build({
    entryPoints: [entryAbs],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile: outAbs,
  });
  return import(pathToFileURL(outAbs).href);
}

const snapshotIO = await loadTsModule("frontend/src/utils/snapshotIO.ts");
const pdfUtils = await loadTsModule("frontend/src/utils/exportSignOffPdf.ts");

test.after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function makeFixture() {
  const analysis = {
    mode: "llm_verified",
    processing_ms: 420,
    original_text: "Need a 6-page marketing website in Next.js 🔥",
    vague_terms: [],
    audit_items: [
      {
        id: "audit-1",
        category: "Deliverables",
        status: "Confirmed",
        summary: "6-page marketing website",
        source_quote: "6-page marketing website",
        quote_span: { start: 7, end: 31 },
        quote_verified: true,
        risk_note: "Confirm page copy.",
        source_message: 1,
        conflict_details: null,
      },
      {
        id: "audit-2",
        category: "Timeline",
        status: "Confirmed",
        summary: "Launch July 10, 2026",
        source_quote: "Target launch is July 10, 2026",
        quote_span: { start: 0, end: 30 },
        quote_verified: true,
        risk_note: "Confirm staging review.",
        source_message: 2,
        conflict_details: null,
      },
      {
        id: "audit-3",
        category: "Constraints",
        status: "Conflict",
        summary: "Budget changed from $12,000 to $15,500",
        source_quote: "budget is $15,500",
        quote_span: { start: 35, end: 52 },
        quote_verified: true,
        risk_note: "Confirm revised cap.",
        source_message: 2,
        conflict_details: {
          msg1_quote: "$12,000",
          msg1_span: { start: 10, end: 17 },
          msg2_quote: "$15,500",
          msg2_span: { start: 45, end: 52 },
          summary: "Budget increased from $12,000 to $15,500",
        },
      },
    ],
    draft_brief: {
      project_summary: "6-page marketing website in Next.js",
      deliverables: ["6-page marketing website"],
      confirmed_features: ["Contact form"],
      constraints: "$15,500",
      timeline: "July 10, 2026",
      responsibilities: "To be confirmed",
      definition_of_done: "To be confirmed",
    },
    checklist: [
      {
        id: "chk-1",
        text: "6-page marketing website",
        status: "Confirmed",
        checked: true,
      },
      {
        id: "chk-2",
        text: "Confirm hosting ownership",
        status: "To be confirmed",
        checked: false,
      },
    ],
    client_questions: [
      {
        id: "q-1",
        priority: "P1",
        category: "Responsibilities",
        question: "Who owns hosting and copy?",
        linked_audit_id: null,
        resolved: false,
        resolved_by_quote: null,
        resolved_span: null,
      },
      {
        id: "q-2",
        priority: "P1",
        category: "Timeline",
        question: "What is your target launch date?",
        linked_audit_id: "audit-2",
        resolved: true,
        resolved_by_quote: "Target launch is July 10, 2026",
        resolved_span: [0, 30],
      },
    ],
    active_project_type: "marketing_website",
    profile_blind_spots_checked: ["exact page count", "copy/photo ownership"],
    risk_assessment: {
      overall_score: 42,
      previous_score: 74,
      risk_level: "Moderate",
      category_scores: {
        Deliverables: 15,
        Features: 20,
        Constraints: 55,
        Timeline: 20,
        Responsibilities: 80,
        "Definition of Done": 75,
      },
      contradictions: [
        {
          id: "c-1",
          severity: "medium",
          source: "deterministic_rule",
          title: "Missing asset owner on fixed launch",
          explanation: "Copy owner is To be confirmed.",
          quote_a: "Target launch is July 10, 2026",
          span_a: [0, 30],
          source_message_a: 2,
          quote_b: null,
          span_b: null,
          source_message_b: 1,
          recommended_resolution: "Assign copy owner before kickoff.",
        },
      ],
    },
    client_reply:
      "Target launch is July 10, 2026 and revised budget is $15,500.",
    evolution_diff: [
      {
        id: "diff-1",
        field: "timeline",
        category: "Timeline",
        previous_value: "To be confirmed",
        new_value: "July 10, 2026",
        change_type: "resolved",
        source_message: 2,
        source_quote: "Target launch is July 10, 2026",
        quote_span: { start: 0, end: 30 },
      },
    ],
    evolution_summary: {
      resolved_count: 1,
      conflict_count: 1,
      answered_questions_count: 1,
      added_count: 0,
    },
  };

  const editable = {
    draft_brief: { ...analysis.draft_brief },
    checklist: analysis.checklist.map((c) => ({ ...c })),
    client_questions: analysis.client_questions.map((q) => ({ ...q })),
    conflict_choices: { "audit-3": "msg2" },
  };

  return { analysis, editable };
}

test("snapshot export/import round-trip preserves Msg 1, Msg 2, risk, and manual edits", () => {
  const { analysis, editable } = makeFixture();
  const snapshot = snapshotIO.buildSnapshot({
    analysis,
    editable,
    projectType: "marketing_website",
    exportedAt: "2026-12-12T04:30:00.000Z",
  });

  assert.equal(snapshot.schema_version, "1.0");
  assert.equal(snapshot.project_type, "marketing_website");
  assert.equal(snapshot.client_reply, analysis.client_reply);
  assert.equal(snapshot.risk_assessment.overall_score, 42);
  assert.equal(snapshot.manual_edits.conflict_choices["audit-3"], "msg2");

  const parsed = snapshotIO.parseAndValidateSnapshot(
    JSON.stringify(snapshot, null, 2)
  );
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.deepEqual(parsed.snapshot, snapshot);
  }
});

test("parseAndValidateSnapshot rejects empty, malformed, wrong-version, and non-BriefReady JSON", () => {
  const { analysis, editable } = makeFixture();
  const valid = snapshotIO.buildSnapshot({
    analysis,
    editable,
    projectType: "marketing_website",
  });

  const cases = [
    "",
    "   \n ",
    "{not valid json",
    "[]",
    JSON.stringify({ hello: "world" }),
    JSON.stringify({ ...valid, schema_version: "2.0" }),
    JSON.stringify({ ...valid, project_type: "unknown_type" }),
    JSON.stringify({ ...valid, original_request: "   " }),
    JSON.stringify({
      ...valid,
      risk_assessment: { ...valid.risk_assessment, overall_score: 150 },
    }),
    JSON.stringify({ ...valid, manual_edits: { foo: "bar" } }),
  ];

  for (const raw of cases) {
    const res = snapshotIO.parseAndValidateSnapshot(raw);
    assert.equal(res.ok, false);
    assert.equal(typeof res.error, "string");
    assert.ok(res.error.length > 10);
  }
});

test("buildSignOffPdfData builds all 5 sections with Msg 1/Msg 2 tags, open questions, and WinAnsi-safe slug", () => {
  const { analysis, editable } = makeFixture();
  const pack = pdfUtils.buildSignOffPdfData({
    analysis,
    editable,
    projectType: "marketing_website",
    exportedAt: "2026-12-12T04:30:00.000Z",
  });

  assert.equal(pack.filename, "briefready-signoff-6-page-marketing-website-in-next-js.pdf");
  assert.equal(pack.projectTypeLabel, "Marketing Site");
  assert.equal(pack.riskScore, 30); // 42 adjusted down by 12 for 1 locally resolved conflict
  assert.equal(pack.riskLevel, "Moderate");

  const timelineField = pack.confirmedFields.find(
    (f) => f.label === "Timeline"
  );
  assert.equal(timelineField?.sourceTag, "Msg 2");

  const constraintsField = pack.confirmedFields.find(
    (f) => f.label === "Constraints & Budget"
  );
  assert.equal(constraintsField?.sourceTag, "Msg 2");

  assert.equal(pack.tbcAssumptions.length, 2); // Responsibilities + Definition of Done
  assert.equal(pack.openQuestionsByPriority.P1.length, 1);
  assert.equal(pack.resolvedQuestions.length, 1);
  assert.equal(pdfUtils.sanitizePdfText("Next.js 🔥 → launch — v1"), "Next.js -> launch -- v1");
});
