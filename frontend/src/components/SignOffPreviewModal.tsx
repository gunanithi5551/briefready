import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  FileCheck2,
  RotateCw,
  ShieldAlert,
  X,
} from "lucide-react";
import type {
  AnalyzeReplyResponse,
  AnalyzeResponse,
  Category,
  QuestionPriority,
} from "../types/briefready";
import type {
  SignOffPackData,
  SignOffSignatures,
} from "../utils/exportSignOffPdf";

export type SignOffCardFace = "front" | "back";

const CORE_CATEGORIES: Category[] = [
  "Deliverables",
  "Features",
  "Constraints",
  "Timeline",
  "Responsibilities",
  "Definition of Done",
];

interface SignOffFrontCardProps {
  data: SignOffPackData;
  onToggleChecklistItem?: (id: string) => void;
  signatures?: SignOffSignatures;
  onSignaturesChange?: (next: SignOffSignatures) => void;
}

export function SignOffFrontCard({
  data,
  onToggleChecklistItem,
  signatures,
  onSignaturesChange,
}: SignOffFrontCardProps) {
  const priorities: QuestionPriority[] = ["P1", "P2", "P3"];
  const totalOpenQuestions = priorities.reduce(
    (sum, p) => sum + data.openQuestionsByPriority[p].length,
    0
  );
  const checkedCount = data.checklist.filter((item) => item.checked).length;

  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
      {/* Document Header Summary */}
      <div className="rounded-lg border border-line bg-subtle p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--emerald-text)]">
              Client Sign-Off Summary
            </p>
            <h2 className="mt-0.5 text-sm font-semibold text-ink">
              {data.projectTitle}
            </h2>
          </div>
          <span className="rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-[11px] text-ink-2">
            {data.filename}
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-muted">
          <span className="rounded border border-line bg-surface px-2 py-0.5">
            Type: <strong className="text-ink">{data.projectTypeLabel}</strong>
          </span>
          <span className="rounded border border-line bg-surface px-2 py-0.5">
            Mode: <strong className="text-ink">{data.modeLabel}</strong>
          </span>
          <span className="rounded border border-line bg-surface px-2 py-0.5 font-mono tabular-nums">
            Risk: <strong className="text-ink">{data.riskScore}/100</strong> (
            {data.riskLevel})
          </span>
          <span className="rounded border border-line bg-surface px-2 py-0.5 font-mono">
            {data.exportedAtLabel}
          </span>
        </div>
      </div>

      {/* 1. Confirmed Scope */}
      <section className="space-y-2">
        <h3 className="border-b border-line pb-1 text-xs font-semibold uppercase tracking-wide text-ink-2">
          1. Confirmed Scope &amp; Brief Summary
        </h3>
        {data.confirmedFields.length === 0 ? (
          <p className="text-xs italic text-muted">
            No confirmed requirements yet. Unresolved items are listed in Section 2.
          </p>
        ) : (
          <div className="space-y-2">
            {data.confirmedFields.map((field) => (
              <div
                key={field.label}
                className="rounded-lg border border-line bg-subtle px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">
                    {field.label}
                  </span>
                  {field.sourceTag && (
                    <span className="badge-emerald rounded border px-1.5 py-0.5 font-mono text-[10px]">
                      {field.sourceTag}
                    </span>
                  )}
                </div>
                <ul className="mt-1 space-y-0.5 text-xs text-ink-2">
                  {field.items.map((item, idx) => (
                    <li key={idx}>
                      {field.items.length > 1 ? `• ${item}` : item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Explicit TBC & Flagged Contradictions */}
      <section className="space-y-2">
        <h3 className="border-b border-line pb-1 text-xs font-semibold uppercase tracking-wide text-[var(--amber-text)]">
          2. Explicit &ldquo;To Be Confirmed&rdquo; Assumptions &amp; Contradictions
        </h3>
        <div className="space-y-2 rounded-lg border border-[var(--amber-border)] bg-[var(--amber-bg)] p-3 text-xs">
          {data.tbcAssumptions.length === 0 && data.contradictions.length === 0 ? (
            <p className="text-[var(--emerald-text)]">
              No open assumptions or contradictions remaining.
            </p>
          ) : (
            <>
              {data.tbcAssumptions.length > 0 && (
                <ul className="space-y-1 text-[var(--amber-text)]">
                  {data.tbcAssumptions.map((line, idx) => (
                    <li key={idx}>• {line}</li>
                  ))}
                </ul>
              )}
              {data.contradictions.length > 0 && (
                <ul className="space-y-1.5 border-t border-[var(--amber-border)] pt-2 text-[var(--rose-text)]">
                  {data.contradictions.map((c, idx) => (
                    <li key={idx}>
                      <span className="font-semibold uppercase">
                        [{c.severity}]
                      </span>{" "}
                      {c.title}
                      {c.localStatus ? ` (${c.localStatus})` : ""}:{" "}
                      {c.explanation}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>

      {/* 3. Deliverables Checklist */}
      <section className="space-y-2">
        <h3 className="border-b border-line pb-1 text-xs font-semibold uppercase tracking-wide text-ink-2">
          3. Deliverables Checklist ({checkedCount}/{data.checklist.length})
        </h3>
        <ul className="space-y-1 text-xs text-ink-2">
          {data.checklist.map((item) => (
            <li key={item.id}>
              <label
                onClick={(e) => e.stopPropagation()}
                className="flex cursor-pointer select-none items-center gap-2.5 rounded-md px-1.5 py-1 transition-colors hover:bg-subtle"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => onToggleChecklistItem?.(item.id)}
                  onClick={(e) => e.stopPropagation()}
                  className="h-3.5 w-3.5 shrink-0 cursor-pointer rounded border-line accent-[var(--accent-primary)]"
                />
                <span
                  className={
                    item.checked ? "text-muted line-through" : "text-ink"
                  }
                >
                  {item.text}
                </span>
                <span className="ml-auto shrink-0 font-mono text-[10px] text-muted">
                  ({item.status})
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      {/* 4. Open Client Questions */}
      <section className="space-y-2">
        <h3 className="border-b border-line pb-1 text-xs font-semibold uppercase tracking-wide text-ink-2">
          4. Open Client Questions ({totalOpenQuestions})
        </h3>
        {totalOpenQuestions === 0 ? (
          <p className="text-xs text-[var(--emerald-text)]">
            All client discovery questions have been resolved.
          </p>
        ) : (
          <div className="space-y-1.5 text-xs">
            {priorities.flatMap((p) =>
              data.openQuestionsByPriority[p].map((q) => (
                <div
                  key={q.id}
                  className="rounded border border-line bg-subtle px-2.5 py-1.5 text-ink-2"
                >
                  <span className="mr-1.5 font-mono text-[10px] font-semibold text-[var(--amber-text)]">
                    [{p}]
                  </span>
                  <span className="mr-1.5 text-muted">({q.category})</span>
                  <span>{q.question}</span>
                </div>
              ))
            )}
          </div>
        )}
        {data.resolvedQuestions.length > 0 && (
          <p className="text-[11px] italic text-muted">
            {data.resolvedQuestions.length} question(s) already answered in Message 2 and excluded from open action items.
          </p>
        )}
      </section>

      {/* 5. Approval & Sign-Off Block */}
      <section className="space-y-2.5">
        <h3 className="border-b border-line pb-1 text-xs font-semibold uppercase tracking-wide text-ink-2">
          5. Client Approval &amp; Sign-Off Block
        </h3>
        <p className="text-[11px] leading-relaxed text-muted">
          Scope Lock: Only confirmed deliverables in Section 1 and Section 3 are committed.
          Any item marked &ldquo;To be confirmed&rdquo; requires written confirmation before execution.
        </p>
        <div className="grid gap-4 pt-2 sm:grid-cols-3">
          <div className="space-y-1">
            <input
              type="text"
              aria-label="Client Name and Signature"
              placeholder="Type name (optional)"
              value={signatures?.clientName ?? ""}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onChange={(e) =>
                onSignaturesChange?.({
                  ...signatures,
                  clientName: e.target.value,
                })
              }
              className="w-full border-b border-line-strong bg-transparent pb-1 text-xs font-medium text-ink placeholder:text-muted/65 focus:border-cobalt focus:outline-none"
            />
            <p className="text-[11px] text-muted">Client Name &amp; Signature</p>
          </div>

          <div className="space-y-1">
            <input
              type="text"
              aria-label="Freelancer or Agency"
              placeholder="Type name (optional)"
              value={signatures?.freelancerName ?? ""}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onChange={(e) =>
                onSignaturesChange?.({
                  ...signatures,
                  freelancerName: e.target.value,
                })
              }
              className="w-full border-b border-line-strong bg-transparent pb-1 text-xs font-medium text-ink placeholder:text-muted/65 focus:border-cobalt focus:outline-none"
            />
            <p className="text-[11px] text-muted">Freelancer / Agency</p>
          </div>

          <div className="space-y-1">
            <input
              type="text"
              aria-label="Approval Date"
              placeholder="YYYY-MM-DD (optional)"
              value={signatures?.approvalDate ?? ""}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onChange={(e) =>
                onSignaturesChange?.({
                  ...signatures,
                  approvalDate: e.target.value,
                })
              }
              className="w-full border-b border-line-strong bg-transparent pb-1 font-mono text-xs font-medium text-ink placeholder:text-muted/65 focus:border-cobalt focus:outline-none"
            />
            <p className="text-[11px] text-muted">Approval Date</p>
          </div>
        </div>
      </section>
    </div>
  );
}

interface SignOffBackCardProps {
  data: SignOffPackData;
  analysis: AnalyzeResponse | AnalyzeReplyResponse;
}

export function SignOffBackCard({ data, analysis }: SignOffBackCardProps) {
  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-subtle p-3.5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[var(--amber-line)]" aria-hidden="true" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--amber-text)]">
              Internal Risk &amp; Contradiction Breakdown
            </p>
            <p className="text-xs text-muted">
              Profile: {data.projectTypeLabel} · Diff entries: {data.evolutionDiffCount}
            </p>
          </div>
        </div>

        <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-xs text-ink tabular-nums">
          Risk {data.riskScore}/100 ({data.riskLevel})
        </span>
      </div>

      {/* 6-Category Risk Scores */}
      <div className="space-y-2 rounded-lg border border-line bg-subtle p-3.5">
        <h3 className="text-xs font-semibold text-ink">
          6-Category Risk Breakdown
        </h3>
        <div className="space-y-2">
          {CORE_CATEGORIES.map((category) => {
            const score = Math.min(
              100,
              Math.max(0, Math.round(data.categoryScores?.[category] ?? 0))
            );
            return (
              <div key={category} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-ink-2">{category}</span>
                  <span className="font-mono text-ink tabular-nums">
                    {score}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                  <div
                    className={`h-full rounded-full ${
                      score > 75
                        ? "bg-[var(--rose-line)]"
                        : score > 50
                        ? "bg-orange-500"
                        : score > 25
                        ? "bg-[var(--amber-line)]"
                        : "bg-[var(--emerald-line)]"
                    }`}
                    style={{ width: `${score}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Blind Spots Checked */}
      {data.blindSpotsChecked.length > 0 && (
        <div className="space-y-1.5 rounded-lg border border-line bg-subtle p-3.5">
          <h3 className="text-xs font-semibold text-ink">
            Profile Blind Spots Audited
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {data.blindSpotsChecked.map((spot) => (
              <span
                key={spot}
                className="rounded border border-line bg-surface px-2 py-0.5 text-[11px] text-ink-2"
              >
                {spot}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Contradictions + Vague Terms */}
      <div className="space-y-2 rounded-lg border border-line bg-subtle p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--rose-text)]">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            Flagged Contradictions ({data.contradictions.length}) &amp; Vague Terms ({analysis.vague_terms.length})
          </span>
        </div>
        {data.contradictions.length === 0 ? (
          <p className="text-xs text-muted">
            No cross-clause scope contradictions flagged.
          </p>
        ) : (
          <div className="space-y-2">
            {data.contradictions.map((c, idx) => (
              <div
                key={idx}
                className="rounded border border-line bg-surface p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{c.title}</span>
                  <span className="font-mono text-[10px] uppercase text-[var(--amber-text)]">
                    {c.severity}
                  </span>
                </div>
                <p className="mt-1 text-muted">{c.explanation}</p>
                <p className="mt-1 text-[11px] text-[var(--emerald-text)]">
                  Recommended: {c.recommendedResolution}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface SignOffPreviewModalProps {
  isOpen: boolean;
  data: SignOffPackData | null;
  analysis: AnalyzeResponse | AnalyzeReplyResponse | null;
  activeFace?: SignOffCardFace;
  isDownloadingPdf?: boolean;
  onFaceChange?: (face: SignOffCardFace) => void;
  onToggleChecklistItem?: (id: string) => void;
  onClose: () => void;
  onDownloadPdf: (signatures?: SignOffSignatures) => void;
}

export function SignOffPreviewModal({
  isOpen,
  data,
  analysis,
  activeFace: controlledFace,
  isDownloadingPdf = false,
  onFaceChange,
  onToggleChecklistItem,
  onClose,
  onDownloadPdf,
}: SignOffPreviewModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [internalFace, setInternalFace] = useState<SignOffCardFace>("front");
  const [signatures, setSignatures] = useState<SignOffSignatures>(() => ({
    clientName: "",
    freelancerName: "",
    approvalDate: new Date().toISOString().slice(0, 10),
  }));
  const activeFace = controlledFace ?? internalFace;

  const setFace = (face: SignOffCardFace) => {
    if (onFaceChange) onFaceChange(face);
    else setInternalFace(face);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!controlledFace) {
        setInternalFace("front");
      }
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, controlledFace]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleNativeClose = () => {
      onClose();
    };
    dialog.addEventListener("close", handleNativeClose);

    // Fallback light-dismiss for browsers lacking <dialog closedby="any">
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };
    const handlePointerDown = (e: PointerEvent) => {
      if ("closedBy" in HTMLDialogElement.prototype) return;
      pressedOutside = e.target === dialog && isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if ("closedBy" in HTMLDialogElement.prototype) return;
      if (pressedOutside && e.target === dialog && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);

    return () => {
      dialog.removeEventListener("close", handleNativeClose);
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="signoff-modal-title"
      className="briefready-dialog m-auto max-h-[88dvh] w-[min(94vw,860px)] rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl"
    >
      {data && analysis && (
        <div className="flex max-h-[88dvh] flex-col">
          {/* Modal Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-[var(--emerald-line)]" aria-hidden="true" />
              <h1
                id="signoff-modal-title"
                className="text-sm font-semibold text-ink"
              >
                Sign-Off Pack Preview
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg border border-line bg-subtle p-0.5"
                role="group"
                aria-label="Sign-Off card face"
              >
                <button
                  type="button"
                  aria-pressed={activeFace === "front"}
                  onClick={() => setFace("front")}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    activeFace === "front"
                      ? "bg-surface text-ink shadow-sm"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Front · Client Sign-Off
                </button>
                <button
                  type="button"
                  aria-pressed={activeFace === "back"}
                  onClick={() => setFace("back")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    activeFace === "back"
                      ? "bg-surface text-ink shadow-sm"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                  Back · Internal Risk
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setFace(activeFace === "front" ? "back" : "front")
                }
                aria-label="Flip 3D Sign-Off card"
                className="badge-cobalt inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                Flip Card
              </button>

              <button
                type="button"
                disabled={isDownloadingPdf}
                onClick={() => onDownloadPdf(signatures)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt px-3 py-1.5 text-xs font-semibold text-cobalt-fg transition-colors hover:bg-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {isDownloadingPdf ? "Generating PDF…" : "Download Sign-Off PDF"}
              </button>

              <button
                type="button"
                autoFocus
                onClick={() => dialogRef.current?.close()}
                aria-label="Close Sign-Off Pack preview"
                className="rounded-lg border border-line bg-elevated p-1.5 text-muted transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Scrollable Pure CSS 3D Card Flip Body (Front <-> Back) */}
          <div className="pane-scroll flex-1 overflow-y-auto p-4 sm:p-5">
            <div className="briefready-3d-stage">
              <div
                data-flipped={activeFace === "back" ? "true" : "false"}
                className={`briefready-3d-card ${
                  activeFace === "back" ? "is-flipped" : ""
                }`}
              >
                <div
                  className={`briefready-3d-face ${
                    activeFace !== "front" ? "pointer-events-none" : ""
                  }`}
                  aria-hidden={activeFace !== "front"}
                  {...(activeFace !== "front"
                    ? ({ inert: "" } as Record<string, string>)
                    : {})}
                >
                  <SignOffFrontCard
                    data={data}
                    onToggleChecklistItem={onToggleChecklistItem}
                    signatures={signatures}
                    onSignaturesChange={setSignatures}
                  />
                </div>

                <div
                  className={`briefready-3d-face briefready-3d-face-back ${
                    activeFace !== "back" ? "pointer-events-none" : ""
                  }`}
                  aria-hidden={activeFace !== "back"}
                  {...(activeFace !== "back"
                    ? ({ inert: "" } as Record<string, string>)
                    : {})}
                >
                  <SignOffBackCard data={data} analysis={analysis} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
