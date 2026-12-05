import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CornerDownLeft,
  PencilLine,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type {
  ActiveHighlight,
  AnalyzeResponse,
  VagueTerm,
} from "../types/briefready";
import { buildTextSegments, type TextSegment } from "../utils/spans";

interface EvidencePaneProps {
  rawInput: string;
  onRawInputChange: (value: string) => void;
  analysis: AnalyzeResponse | null;
  isEditing: boolean;
  isLoading: boolean;
  validationError: string | null;
  activeHighlight: ActiveHighlight;
  onAnalyze: () => void;
  onToggleEdit: (editing: boolean) => void;
  onResetWorkspace: () => void;
  onSelectAuditFromText: (auditId: string) => void;
}

export function EvidencePane({
  rawInput,
  onRawInputChange,
  analysis,
  isEditing,
  isLoading,
  validationError,
  activeHighlight,
  onAnalyze,
  onToggleEdit,
  onResetWorkspace,
  onSelectAuditFromText,
}: EvidencePaneProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const firstMatchRef = useRef<HTMLButtonElement | null>(null);
  const [inspectedHint, setInspectedHint] = useState<string | null>(null);

  const showEvidenceView = Boolean(analysis) && !isEditing;

  const segments = useMemo(() => {
    if (!analysis) return [];
    return buildTextSegments(
      analysis.original_text,
      analysis.audit_items,
      analysis.vague_terms
    );
  }, [analysis]);

  const isSegmentActive = (seg: TextSegment): boolean => {
    if (!activeHighlight) return false;
    if (activeHighlight.kind === "audit") {
      return (
        seg.confirmedAuditIds.includes(activeHighlight.id) ||
        seg.unclearAuditIds.includes(activeHighlight.id)
      );
    }
    return seg.vagueTerms.some(
      (v) => v.start === activeHighlight.start && v.end === activeHighlight.end
    );
  };

  useEffect(() => {
    if (!activeHighlight || !showEvidenceView) return;
    const node = firstMatchRef.current;
    if (!node) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "center",
      inline: "nearest",
    });
  }, [activeHighlight, showEvidenceView]);

  useEffect(() => {
    setInspectedHint(null);
  }, [analysis?.original_text]);

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onAnalyze();
  };

  const handleTextareaKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      onAnalyze();
    }
  };

  const handleSegmentClick = (seg: TextSegment) => {
    if (seg.vagueTerms.length > 0) {
      const firstVague: VagueTerm = seg.vagueTerms[0];
      setInspectedHint(
        `Vague term "${firstVague.term}" [${firstVague.start}:${firstVague.end}] — ${firstVague.why_risky}`
      );
    }
    const targetAuditId = seg.confirmedAuditIds[0] ?? seg.unclearAuditIds[0];
    if (targetAuditId) {
      if (seg.vagueTerms.length === 0) {
        const audit = analysis?.audit_items.find((a) => a.id === targetAuditId);
        if (audit) {
          setInspectedHint(
            `${audit.category} (${audit.status}): ${audit.summary}`
          );
        }
      }
      onSelectAuditFromText(targetAuditId);
    }
  };

  let assignedFirstRef = false;

  return (
    <section
      aria-label="Original request and evidence highlighter"
      className="flex min-w-0 flex-col rounded-xl border border-zinc-800 bg-[#111113]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/90 px-4 py-3">
        <div className="flex items-center gap-2">
          <h1 className="text-sm font-semibold tracking-tight text-zinc-100">
            {showEvidenceView ? "Original Request · Evidence View" : "Raw Client Request"}
          </h1>
          <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
            {Array.from(showEvidenceView ? (analysis?.original_text ?? "") : rawInput).length} / 15,000
          </span>
        </div>

        <div className="flex items-center gap-2">
          {analysis && showEvidenceView && (
            <button
              type="button"
              onClick={() => onToggleEdit(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700/80 bg-[#16161A] px-2.5 py-1 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-800"
            >
              <PencilLine className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              Edit Input
            </button>
          )}
          {analysis && !showEvidenceView && (
            <button
              type="button"
              onClick={() => onToggleEdit(false)}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-transparent px-2.5 py-1 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-900"
            >
              Back to Evidence
            </button>
          )}
          {(rawInput.length > 0 || analysis) && (
            <button
              type="button"
              onClick={onResetWorkspace}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-transparent px-2.5 py-1 text-xs text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      {showEvidenceView && analysis ? (
        <div className="flex flex-1 flex-col min-h-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/60 bg-[#0D0D10] px-4 py-2 text-[11px] text-zinc-400">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-emerald-400/80 ring-1 ring-emerald-400/40" />
                Verified Quote
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-amber-400/80 ring-1 ring-amber-400/40" />
                Vague / Unclear Phrase
              </span>
            </div>
            <span className="text-zinc-500">
              Click any audit card or question to locate span
            </span>
          </div>

          <div
            ref={scrollContainerRef}
            className="pane-scroll flex-1 overflow-y-auto px-4 py-4 lg:max-h-[calc(100dvh-230px)]"
          >
            <div className="whitespace-pre-wrap break-words font-sans text-[14.5px] leading-relaxed text-zinc-200">
              {segments.map((seg) => {
                const isVague = seg.vagueTerms.length > 0;
                const isConfirmed = seg.confirmedAuditIds.length > 0;
                const isUnclear = seg.unclearAuditIds.length > 0;
                const isHighlighted = isVague || isConfirmed || isUnclear;
                const active = isSegmentActive(seg);

                if (!isHighlighted) {
                  return <span key={seg.key}>{seg.text}</span>;
                }

                const attachRef = active && !assignedFirstRef;
                if (attachRef) {
                  assignedFirstRef = true;
                }

                let colorClasses =
                  "bg-emerald-500/15 text-emerald-100 underline decoration-emerald-400/75 decoration-2 underline-offset-4 hover:bg-emerald-500/25";
                if (isVague) {
                  colorClasses = isConfirmed
                    ? "bg-amber-500/20 text-amber-100 underline decoration-emerald-400/80 decoration-2 underline-offset-4 hover:bg-amber-500/30"
                    : "bg-amber-500/20 text-amber-100 underline decoration-amber-400/80 decoration-2 underline-offset-4 hover:bg-amber-500/30";
                } else if (isUnclear && !isConfirmed) {
                  colorClasses =
                    "bg-amber-500/10 text-amber-100 underline decoration-amber-400/60 decoration-2 underline-offset-4 hover:bg-amber-500/20";
                }

                const pulseClass = active
                  ? isVague || (!isConfirmed && isUnclear)
                    ? "highlight-pulse-amber ring-1 ring-amber-400 bg-amber-500/35"
                    : "highlight-pulse-emerald ring-1 ring-emerald-400 bg-emerald-500/30"
                  : "";

                return (
                  <button
                    key={seg.key}
                    ref={attachRef ? firstMatchRef : undefined}
                    type="button"
                    onClick={() => handleSegmentClick(seg)}
                    data-evidence-active={active ? "true" : "false"}
                    className={`inline appearance-none rounded-sm px-1 py-0 text-left align-baseline font-inherit leading-inherit [box-decoration-break:clone] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${colorClasses} ${pulseClass}`}
                  >
                    {seg.text}
                  </button>
                );
              })}
            </div>
          </div>

          {inspectedHint && (
            <div className="border-t border-zinc-800/90 bg-[#0D0D10] px-4 py-2.5 text-xs text-zinc-300">
              {inspectedHint}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleFormSubmit} className="flex flex-1 flex-col">
          <div className="flex-1 p-4">
            <label htmlFor="raw-request-input" className="sr-only">
              Paste raw client email, WhatsApp/Slack thread, or project request
            </label>
            <textarea
              id="raw-request-input"
              value={rawInput}
              onChange={(e) => onRawInputChange(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              maxLength={15000}
              rows={14}
              placeholder="Paste a raw client email, Slack thread, or quick one-liner here (or pick a Sample above)…"
              aria-invalid={validationError ? "true" : "false"}
              aria-describedby={validationError ? "raw-request-error" : undefined}
              className="pane-scroll h-full min-h-[280px] w-full resize-y rounded-lg border border-zinc-800 bg-[#09090B] p-3.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none lg:min-h-[calc(100dvh-310px)]"
            />
            {validationError && (
              <p
                id="raw-request-error"
                role="alert"
                className="mt-2 flex items-center gap-1.5 text-xs text-rose-400"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {validationError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/90 bg-[#0D0D10] px-4 py-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
              <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Press <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">Ctrl+Enter</kbd> or <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">⌘+Enter</kbd>
            </span>

            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isLoading ? "Auditing Scope…" : "Analyze Request"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
