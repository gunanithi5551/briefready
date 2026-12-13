import { getProjectTypeOption } from "../data/projectTypes";
import type {
  AnalyzeReplyResponse,
  AnalyzeResponse,
  Category,
  ChecklistItem,
  ClientQuestion,
  ProjectType,
  QuestionPriority,
  RiskAssessment,
  RiskLevel,
} from "../types/briefready";
import type { EditableWorkspaceState } from "../types/briefready";

export interface SignOffConfirmedField {
  label: string;
  items: string[];
  sourceTag: "Msg 1" | "Msg 2" | "Edited" | null;
}

export interface SignOffContradictionEntry {
  title: string;
  severity: "high" | "medium";
  explanation: string;
  recommendedResolution: string;
  localStatus: string | null;
}

export interface SignOffSignatures {
  clientName?: string;
  freelancerName?: string;
  approvalDate?: string;
}

export interface SignOffPackData {
  projectTitle: string;
  slug: string;
  filename: string;
  projectTypeLabel: string;
  exportedAtLabel: string;
  modeLabel: string;
  riskScore: number;
  previousRiskScore: number | null;
  riskLevel: RiskLevel;
  categoryScores: Record<Category, number>;
  blindSpotsChecked: string[];
  confirmedFields: SignOffConfirmedField[];
  tbcAssumptions: string[];
  contradictions: SignOffContradictionEntry[];
  checklist: ChecklistItem[];
  openQuestionsByPriority: Record<QuestionPriority, ClientQuestion[]>;
  resolvedQuestions: ClientQuestion[];
  evolutionDiffCount: number;
}

function isTbc(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized === "" || normalized === "to be confirmed";
}

export function sanitizePdfText(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "--")
    .replace(/\u2192/g, "->")
    .replace(/[\u2022\u00B7]/g, "-")
    .replace(/\u2026/g, "...")
    // Strip non-Latin1/emoji code points so WinAnsi Helvetica renders cleanly
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function deriveProjectSlug(
  summary: string,
  deliverables: string[]
): string {
  const seed = !isTbc(summary)
    ? summary
    : deliverables[0] ?? "project-scope";
  const cleaned = sanitizePdfText(seed)
    .toLowerCase()
    .replace(/^(deliverables:\s*|features:\s*)/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return cleaned || "draft";
}

function deriveProjectTitle(summary: string, deliverables: string[]): string {
  if (!isTbc(summary)) {
    const firstPart = summary.split("|")[0]?.trim() ?? summary;
    const stripped = firstPart.replace(/^deliverables:\s*/i, "").trim();
    if (stripped.length > 0) {
      return stripped.length > 72 ? `${stripped.slice(0, 69)}...` : stripped;
    }
  }
  if (deliverables.length > 0) {
    return deliverables[0].length > 72
      ? `${deliverables[0].slice(0, 69)}...`
      : deliverables[0];
  }
  return "Client Project Scope (Draft)";
}

function deriveSourceTagForCategory(
  analysis: AnalyzeResponse | AnalyzeReplyResponse,
  category: Category,
  conflictChoices: Record<string, "msg1" | "msg2">
): "Msg 1" | "Msg 2" | "Edited" | null {
  const items = analysis.audit_items.filter((i) => i.category === category);
  const conflictItem = items.find((i) => i.status === "Conflict");
  if (conflictItem && conflictChoices[conflictItem.id]) {
    return conflictChoices[conflictItem.id] === "msg2" ? "Msg 2" : "Msg 1";
  }
  if (items.some((i) => i.source_message === 2 && i.status === "Confirmed")) {
    return "Msg 2";
  }
  if (items.some((i) => i.status === "Confirmed")) {
    return "Msg 1";
  }
  return "Edited";
}

function deriveRiskLevel(score: number): RiskLevel {
  if (score <= 25) return "Low";
  if (score <= 50) return "Moderate";
  if (score <= 75) return "High";
  return "Critical";
}

export const DEFAULT_RISK_ASSESSMENT: RiskAssessment = {
  overall_score: 0,
  previous_score: null,
  risk_level: "Low",
  category_scores: {
    Deliverables: 0,
    Features: 0,
    Constraints: 0,
    Timeline: 0,
    Responsibilities: 0,
    "Definition of Done": 0,
  },
  contradictions: [],
};

export function buildSignOffPdfData(params: {
  analysis: AnalyzeResponse | AnalyzeReplyResponse;
  editable: EditableWorkspaceState;
  projectType: ProjectType;
  exportedAt?: string;
}): SignOffPackData {
  const { analysis, editable, projectType, exportedAt } = params;
  const { draft_brief, checklist, client_questions } = editable;
  const conflictChoices = editable.conflict_choices ?? {};
  const auditItems = Array.isArray(analysis.audit_items)
    ? analysis.audit_items
    : [];

  const slug = deriveProjectSlug(
    draft_brief.project_summary,
    draft_brief.deliverables
  );
  const projectTitle = deriveProjectTitle(
    draft_brief.project_summary,
    draft_brief.deliverables
  );

  const activeTypeKey = (analysis.active_project_type || projectType) as ProjectType;
  const typeOption = getProjectTypeOption(activeTypeKey);
  const projectTypeLabel =
    typeOption.id === activeTypeKey
      ? typeOption.label
      : activeTypeKey.replace(/_/g, " ");

  const conflictItems = auditItems.filter((item) => item.status === "Conflict");
  const resolvedLocalCount = conflictItems.filter((item) =>
    Boolean(conflictChoices[item.id])
  ).length;

  const baseRisk: RiskAssessment =
    analysis.risk_assessment &&
    typeof analysis.risk_assessment.overall_score === "number"
      ? analysis.risk_assessment
      : DEFAULT_RISK_ASSESSMENT;
  const riskScore =
    resolvedLocalCount > 0
      ? Math.max(
          0,
          baseRisk.overall_score -
            Math.min(
              resolvedLocalCount * 12,
              Math.max(0, baseRisk.overall_score - 15)
            )
        )
      : baseRisk.overall_score;
  const riskLevel =
    resolvedLocalCount > 0 ? deriveRiskLevel(riskScore) : baseRisk.risk_level;

  const confirmedFields: SignOffConfirmedField[] = [];
  const tbcAssumptions: string[] = [];

  if (!isTbc(draft_brief.project_summary)) {
    confirmedFields.push({
      label: "Project Summary",
      items: [draft_brief.project_summary],
      sourceTag: deriveSourceTagForCategory(
        analysis,
        "Deliverables",
        conflictChoices
      ),
    });
  } else {
    tbcAssumptions.push("Project Summary: To be confirmed with client.");
  }

  if (draft_brief.deliverables.length > 0) {
    confirmedFields.push({
      label: "Deliverables",
      items: draft_brief.deliverables,
      sourceTag: deriveSourceTagForCategory(
        analysis,
        "Deliverables",
        conflictChoices
      ),
    });
  } else {
    tbcAssumptions.push(
      "Deliverables: Exact page/screen inventory and format to be confirmed."
    );
  }

  if (draft_brief.confirmed_features.length > 0) {
    confirmedFields.push({
      label: "Confirmed Features",
      items: draft_brief.confirmed_features,
      sourceTag: deriveSourceTagForCategory(
        analysis,
        "Features",
        conflictChoices
      ),
    });
  } else {
    tbcAssumptions.push(
      "Features: Core interactive workflows and integrations to be confirmed."
    );
  }

  const scalarConfigs: Array<{
    label: string;
    category: Category;
    value: string;
  }> = [
    { label: "Timeline", category: "Timeline", value: draft_brief.timeline },
    {
      label: "Constraints & Budget",
      category: "Constraints",
      value: draft_brief.constraints,
    },
    {
      label: "Responsibilities",
      category: "Responsibilities",
      value: draft_brief.responsibilities,
    },
    {
      label: "Definition of Done",
      category: "Definition of Done",
      value: draft_brief.definition_of_done,
    },
  ];

  for (const field of scalarConfigs) {
    if (!isTbc(field.value)) {
      confirmedFields.push({
        label: field.label,
        items: [field.value],
        sourceTag: deriveSourceTagForCategory(
          analysis,
          field.category,
          conflictChoices
        ),
      });
    } else {
      tbcAssumptions.push(`${field.label}: To be confirmed before kickoff.`);
    }
  }

  const contradictions: SignOffContradictionEntry[] = (
    Array.isArray(baseRisk.contradictions) ? baseRisk.contradictions : []
  ).map((c) => ({
    title: c.title,
    severity: c.severity,
    explanation: c.explanation,
    recommendedResolution: c.recommended_resolution,
    localStatus: null,
  }));

  for (const item of conflictItems) {
    const choice = conflictChoices[item.id];
    const resolutionText = choice
      ? `Resolved locally in Draft Brief using ${choice === "msg1" ? "Message 1" : "Message 2"}.`
      : "Unresolved: choose Keep Msg 1 or Use Msg 2 before final sign-off.";
    contradictions.push({
      title: `${item.category} Conflict (Msg 1 vs Msg 2)`,
      severity: "high",
      explanation: item.conflict_details?.summary || item.summary,
      recommendedResolution: resolutionText,
      localStatus: choice ? `Resolved (${choice.toUpperCase()})` : "Open",
    });
  }

  const openQuestionsByPriority: Record<QuestionPriority, ClientQuestion[]> = {
    P1: [],
    P2: [],
    P3: [],
  };
  const resolvedQuestions: ClientQuestion[] = [];
  for (const q of client_questions) {
    if (q.resolved) {
      resolvedQuestions.push(q);
    } else {
      openQuestionsByPriority[q.priority].push(q);
    }
  }

  const evolutionDiffCount =
    "evolution_diff" in analysis && Array.isArray(analysis.evolution_diff)
      ? analysis.evolution_diff.length
      : 0;

  const dateObj = exportedAt ? new Date(exportedAt) : new Date();
  const exportedAtLabel = Number.isNaN(dateObj.getTime())
    ? new Date().toISOString().slice(0, 10)
    : dateObj.toISOString().replace("T", " ").slice(0, 16) + " UTC";

  return {
    projectTitle,
    slug,
    filename: `briefready-signoff-${slug}.pdf`,
    projectTypeLabel,
    exportedAtLabel,
    modeLabel:
      analysis.mode === "llm_verified"
        ? "LLM Verified"
        : "Deterministic Fallback",
    riskScore,
    previousRiskScore: baseRisk.previous_score,
    riskLevel,
    categoryScores: baseRisk.category_scores,
    blindSpotsChecked: analysis.profile_blind_spots_checked ?? [],
    confirmedFields,
    tbcAssumptions,
    contradictions,
    checklist,
    openQuestionsByPriority,
    resolvedQuestions,
    evolutionDiffCount,
  };
}

export async function exportSignOffPdf(
  data: SignOffPackData,
  signatures?: SignOffSignatures
): Promise<string> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 18;
  let cursorY = 18;

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomLimit) {
      doc.addPage();
      cursorY = 18;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(14);
    cursorY += 3;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(17, 24, 39);
    doc.text(sanitizePdfText(title), margin, cursorY);
    cursorY += 2;
    doc.setDrawColor(209, 213, 219);
    doc.setLineWidth(0.3);
    doc.line(margin, cursorY, margin + contentWidth, cursorY);
    cursorY += 5.5;
  };

  const drawWrappedLines = (
    text: string,
    x: number,
    maxWidth: number,
    lineHeight: number,
    fontSize: number,
    style: "normal" | "bold" | "italic" = "normal",
    color: [number, number, number] = [55, 65, 81]
  ) => {
    const safe = sanitizePdfText(text) || "-";
    doc.setFont("helvetica", style);
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines: string[] = doc.splitTextToSize(safe, maxWidth);
    for (const line of lines) {
      ensureSpace(lineHeight + 2);
      doc.text(line, x, cursorY);
      cursorY += lineHeight;
    }
  };

  // Document Header Banner
  doc.setFillColor(17, 17, 19);
  doc.roundedRect(margin, cursorY, contentWidth, 28, 2.5, 2.5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(250, 250, 250);
  doc.text("BriefReady -- Client Sign-Off Pack", margin + 5, cursorY + 8);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(161, 161, 170);
  const titleLine = sanitizePdfText(`Project: ${data.projectTitle}`);
  const wrappedHeaderTitle: string[] = doc.splitTextToSize(
    titleLine,
    contentWidth - 10
  );
  doc.text(wrappedHeaderTitle[0] ?? titleLine, margin + 5, cursorY + 14.5);

  const riskDeltaSuffix =
    data.previousRiskScore !== null && data.previousRiskScore !== undefined
      ? ` (prev ${data.previousRiskScore})`
      : "";
  const metaLine = sanitizePdfText(
    `Type: ${data.projectTypeLabel}  |  Mode: ${data.modeLabel}  |  Risk: ${data.riskScore}/100 (${data.riskLevel})${riskDeltaSuffix}  |  Date: ${data.exportedAtLabel}`
  );
  doc.setFontSize(8.2);
  doc.setTextColor(110, 231, 183);
  doc.text(metaLine, margin + 5, cursorY + 21.5);

  cursorY += 34;

  // Section 1: Confirmed Scope & Brief Summary
  drawSectionHeading("1. Confirmed Scope & Brief Summary");
  if (data.confirmedFields.length === 0) {
    drawWrappedLines(
      "No requirements have been confirmed yet. All core scope dimensions require client confirmation below.",
      margin,
      contentWidth,
      5,
      9.5,
      "italic",
      [107, 114, 128]
    );
  } else {
    for (const field of data.confirmedFields) {
      ensureSpace(12);
      const tag = field.sourceTag ? ` [${field.sourceTag}]` : "";
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(17, 24, 39);
      doc.text(sanitizePdfText(`${field.label}${tag}`), margin, cursorY);
      cursorY += 4.5;

      for (const item of field.items) {
        const prefix = field.items.length > 1 ? "- " : "";
        drawWrappedLines(
          `${prefix}${item}`,
          margin + 3,
          contentWidth - 3,
          4.7,
          9.2,
          "normal",
          [55, 65, 81]
        );
      }
      cursorY += 1.5;
    }
  }

  // Section 2: Explicit "To Be Confirmed" Assumptions & Flagged Scope Contradictions
  drawSectionHeading(
    '2. Explicit "To Be Confirmed" Assumptions & Flagged Contradictions'
  );

  const calloutLines: Array<{ text: string; bold?: boolean }> = [];
  if (data.tbcAssumptions.length > 0) {
    calloutLines.push({
      text: "Unconfirmed Scope Fields (Excluded from Commitments):",
      bold: true,
    });
    for (const assumption of data.tbcAssumptions) {
      calloutLines.push({ text: `- ${assumption}` });
    }
  }
  if (data.contradictions.length > 0) {
    if (calloutLines.length > 0) calloutLines.push({ text: " " });
    calloutLines.push({
      text: "Flagged Scope Contradictions & Risks:",
      bold: true,
    });
    for (const c of data.contradictions) {
      const statusSuffix = c.localStatus ? ` [${c.localStatus}]` : "";
      calloutLines.push({
        text: `- [${c.severity.toUpperCase()}] ${c.title}${statusSuffix}: ${c.explanation} (Resolution: ${c.recommendedResolution})`,
      });
    }
  }
  if (calloutLines.length === 0) {
    calloutLines.push({
      text: "No unresolved assumptions or contradictions flagged.",
    });
  }

  // Pre-measure wrapped callout content so callout box height matches accurately
  const wrappedCallout: Array<{ line: string; bold: boolean }> = [];
  doc.setFontSize(9);
  for (const entry of calloutLines) {
    doc.setFont("helvetica", entry.bold ? "bold" : "normal");
    const safe = sanitizePdfText(entry.text);
    if (!safe) {
      wrappedCallout.push({ line: "", bold: false });
      continue;
    }
    const split: string[] = doc.splitTextToSize(safe, contentWidth - 8);
    for (const s of split) {
      wrappedCallout.push({ line: s, bold: Boolean(entry.bold) });
    }
  }

  const lineStep = 4.6;
  let chunkStart = 0;
  while (chunkStart < wrappedCallout.length) {
    const availLines = Math.max(
      1,
      Math.floor((bottomLimit - cursorY - 8) / lineStep)
    );
    if (availLines < 2) {
      doc.addPage();
      cursorY = 18;
      continue;
    }
    const slice = wrappedCallout.slice(chunkStart, chunkStart + availLines);
    const boxHeight = slice.length * lineStep + 6;
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(217, 119, 6);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, cursorY, contentWidth, boxHeight, 2, 2, "FD");

    let innerY = cursorY + 5;
    for (const row of slice) {
      doc.setFont("helvetica", row.bold ? "bold" : "normal");
      doc.setFontSize(9);
      doc.setTextColor(row.bold ? 120 : 68, row.bold ? 53 : 64, row.bold ? 15 : 60);
      if (row.line) {
        doc.text(row.line, margin + 4, innerY);
      }
      innerY += lineStep;
    }
    cursorY += boxHeight + 4;
    chunkStart += slice.length;
  }

  // Section 3: Deliverables Checklist
  drawSectionHeading("3. Deliverables Checklist");
  if (data.checklist.length === 0) {
    drawWrappedLines(
      "No checklist items specified.",
      margin,
      contentWidth,
      4.8,
      9.2,
      "italic",
      [107, 114, 128]
    );
  } else {
    for (const item of data.checklist) {
      const box = item.checked ? "[x]" : "[ ]";
      drawWrappedLines(
        `${box} ${item.text} (${item.status})`,
        margin + 2,
        contentWidth - 2,
        4.8,
        9.2,
        "normal",
        [31, 41, 55]
      );
    }
  }

  // Section 4: Open Client Questions
  drawSectionHeading("4. Open Client Questions");
  const priorities: QuestionPriority[] = ["P1", "P2", "P3"];
  const totalOpen = priorities.reduce(
    (sum, p) => sum + data.openQuestionsByPriority[p].length,
    0
  );

  if (totalOpen === 0) {
    drawWrappedLines(
      "All client discovery questions have been resolved.",
      margin,
      contentWidth,
      4.8,
      9.2,
      "italic",
      [16, 125, 89]
    );
  } else {
    const priorityTitles: Record<QuestionPriority, string> = {
      P1: "P1 -- Launch / Scope Blockers",
      P2: "P2 -- Scope Clarifications",
      P3: "P3 -- Optional / Nice-to-Have",
    };
    for (const p of priorities) {
      const list = data.openQuestionsByPriority[p];
      if (list.length === 0) continue;
      ensureSpace(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.2);
      doc.setTextColor(31, 41, 55);
      doc.text(priorityTitles[p], margin, cursorY);
      cursorY += 4.5;
      list.forEach((q, idx) => {
        drawWrappedLines(
          `${idx + 1}. [${q.category}] ${q.question}`,
          margin + 3,
          contentWidth - 3,
          4.7,
          9,
          "normal",
          [55, 65, 81]
        );
      });
      cursorY += 1.5;
    }
  }

  if (data.resolvedQuestions.length > 0) {
    drawWrappedLines(
      `Resolved in Client Reply (Msg 2): ${data.resolvedQuestions.length} question(s) answered and excluded from open items.`,
      margin,
      contentWidth,
      4.5,
      8.5,
      "italic",
      [107, 114, 128]
    );
  }

  // Section 5: Client Approval & Sign-Off Block
  drawSectionHeading("5. Client Approval & Sign-Off Block");
  ensureSpace(42);
  drawWrappedLines(
    'Scope Lock Notice: Only items listed in Section 1 (Confirmed Scope) and checked deliverables in Section 3 are committed under this brief. Any item marked "To be confirmed", unresolved contradictions, or post-approval additions require written confirmation and a scoped change order.',
    margin,
    contentWidth,
    4.6,
    8.7,
    "normal",
    [75, 85, 99]
  );
  cursorY += 6;

  ensureSpace(26);
  const colWidth = (contentWidth - 12) / 2;
  doc.setDrawColor(156, 163, 175);
  doc.setLineWidth(0.35);

  const clientSig = sanitizePdfText(signatures?.clientName ?? "");
  const freelancerSig = sanitizePdfText(signatures?.freelancerName ?? "");
  const dateSig = sanitizePdfText(signatures?.approvalDate ?? "");

  if (clientSig) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(17, 24, 39);
    doc.text(clientSig.slice(0, 48), margin, cursorY + 6);
  }
  if (freelancerSig) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(17, 24, 39);
    doc.text(freelancerSig.slice(0, 48), margin + colWidth + 12, cursorY + 6);
  }

  doc.line(margin, cursorY + 8, margin + colWidth, cursorY + 8);
  doc.line(
    margin + colWidth + 12,
    cursorY + 8,
    margin + contentWidth,
    cursorY + 8
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  doc.text("Client Name & Signature", margin, cursorY + 12.5);
  doc.text(
    "Freelancer / Agency Name & Signature",
    margin + colWidth + 12,
    cursorY + 12.5
  );

  cursorY += 20;
  if (dateSig) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(17, 24, 39);
    doc.text(dateSig.slice(0, 28), margin, cursorY + 3.2);
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  doc.line(margin, cursorY + 5, margin + 65, cursorY + 5);
  doc.text("Approval Date", margin, cursorY + 9.5);

  // Page Footer Stamp
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(156, 163, 175);
    doc.text(
      "Generated by BriefReady -- Evidence-Backed Scope Workbench",
      margin,
      pageHeight - 8
    );
    doc.text(
      `Page ${i} of ${totalPages}`,
      pageWidth - margin,
      pageHeight - 8,
      { align: "right" }
    );
  }

  doc.save(data.filename);
  return data.filename;
}
