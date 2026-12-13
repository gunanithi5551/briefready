import { memo, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  CornerDownLeft,
  MessageSquarePlus,
  PencilLine,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  PROJECT_TYPE_OPTIONS,
  getProjectTypeOption,
} from "../data/projectTypes";
import type {
  ActiveHighlight,
  AnalyzeReplyResponse,
  AnalyzeResponse,
  ProjectType,
  VagueTerm,
} from "../types/briefready";
import {
  buildReplySegments,
  buildTextSegments,
  type TextSegment,
} from "../utils/spans";

interface EvidencePaneProps {
  rawInput: string;
  onRawInputChange: (value: string) => void;
  analysis: AnalyzeResponse | AnalyzeReplyResponse | null;
  isEditing: boolean;
  isLoading: boolean;
  validationError: string | null;
  activeHighlight: ActiveHighlight;
  onAnalyze: () => void;
  onToggleEdit: (editing: boolean) => void;
  onResetWorkspace: () => void;
  onSelectAuditFromText: (auditId: string) => void;
  // Message 2 / Client Reply props
  replyInput: string;
  onReplyInputChange: (value: string) => void;
  isAnalyzingReply: boolean;
  replyValidationError: string | null;
  activeMessage: 1 | 2;
  onActiveMessageChange: (msg: 1 | 2) => void;
  isReplyDrawerOpen: boolean;
  onToggleReplyDrawer: (open: boolean) => void;
  matchingSampleReply: string | null;
  onAnalyzeReply: (overrideText?: string) => void;
  onLoadSampleReply: () => void;
  // Project-Type profile selector
  projectType: ProjectType;
  onProjectTypeChange: (next: ProjectType) => void;
  onReanalyzeWithProfile?: (profile: ProjectType) => void;
}

function hasClientReply(
  analysis: AnalyzeResponse | AnalyzeReplyResponse | null
): analysis is AnalyzeReplyResponse {
  return Boolean(
    analysis &&
      "client_reply" in analysis &&
      typeof analysis.client_reply === "string" &&
      analysis.client_reply.length > 0
  );
}

function isSegmentActiveForHighlight(
  seg: TextSegment,
  messageNum: 1 | 2,
  activeHighlight: ActiveHighlight
): boolean {
  if (!activeHighlight) return false;
  const targetMsg = activeHighlight.message ?? 1;
  if (targetMsg !== messageNum) return false;

  if (activeHighlight.kind === "audit") {
    return (
      seg.confirmedAuditIds.includes(activeHighlight.id) ||
      seg.unclearAuditIds.includes(activeHighlight.id) ||
      seg.conflictAuditIds.includes(activeHighlight.id)
    );
  }
  if (activeHighlight.kind === "span") {
    return seg.start < activeHighlight.end && seg.end > activeHighlight.start;
  }
  return seg.vagueTerms.some(
    (v) => v.start === activeHighlight.start && v.end === activeHighlight.end
  );
}

interface EvidenceSegmentListProps {
  segments: TextSegment[];
  displayedMessageNum: 1 | 2;
  activeHighlight: ActiveHighlight;
  firstMatchRef: RefObject<HTMLButtonElement>;
  onSegmentClick: (seg: TextSegment) => void;
}

const EvidenceSegmentList = memo(function EvidenceSegmentList({
  segments,
  displayedMessageNum,
  activeHighlight,
  firstMatchRef,
  onSegmentClick,
}: EvidenceSegmentListProps) {
  let assignedFirstRef = false;

  return (
    <div className="whitespace-pre-wrap break-words font-sans text-[14.5px] leading-relaxed text-ink">
      {segments.map((seg) => {
        const isVague = seg.vagueTerms.length > 0;
        const isConflict = seg.conflictAuditIds.length > 0;
        const isConfirmed =
          seg.confirmedAuditIds.length > 0 ||
          (seg.resolvedQuestionIds?.length ?? 0) > 0 ||
          ((seg.diffIds?.length ?? 0) > 0 && !isConflict);
        const isUnclear = seg.unclearAuditIds.length > 0;
        const isHighlighted = isVague || isConflict || isConfirmed || isUnclear;
        const active = isSegmentActiveForHighlight(
          seg,
          displayedMessageNum,
          activeHighlight
        );

        if (!isHighlighted && !active) {
          return <span key={seg.key}>{seg.text}</span>;
        }

        const attachRef = active && !assignedFirstRef;
        if (attachRef) {
          assignedFirstRef = true;
        }

        let colorClasses = "evidence-emerald";
        if (isConflict) {
          colorClasses = "evidence-rose";
        } else if (isVague || (isUnclear && !isConfirmed)) {
          colorClasses = "evidence-amber";
        }

        const pulseClass = active
          ? isConflict
            ? "highlight-pulse-amber ring-2 ring-[var(--rose-line)]"
            : isVague || (!isConfirmed && isUnclear)
            ? "highlight-pulse-amber ring-2 ring-[var(--amber-line)]"
            : "highlight-pulse-emerald ring-2 ring-[var(--emerald-line)]"
          : "";

        const tooltipText =
          seg.vagueTerms[0]?.why_risky ??
          (isConflict
            ? "Conflicting requirement — click to inspect"
            : isConfirmed
            ? "Verified verbatim requirement — click to inspect"
            : "Unclear requirement — click to inspect");

        return (
          <button
            key={seg.key}
            ref={attachRef ? firstMatchRef : undefined}
            type="button"
            title={tooltipText}
            onClick={() => onSegmentClick(seg)}
            data-evidence-active={active ? "true" : "false"}
            className={`inline appearance-none rounded-sm px-1 py-0 text-left align-baseline font-inherit leading-inherit [box-decoration-break:clone] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt ${colorClasses} ${pulseClass}`}
          >
            {seg.text}
          </button>
        );
      })}
    </div>
  );
});

export const EvidencePane = memo(function EvidencePane({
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
  replyInput,
  onReplyInputChange,
  isAnalyzingReply,
  replyValidationError,
  activeMessage,
  onActiveMessageChange,
  isReplyDrawerOpen,
  onToggleReplyDrawer,
  matchingSampleReply,
  onAnalyzeReply,
  onLoadSampleReply,
  projectType,
  onProjectTypeChange,
  onReanalyzeWithProfile,
}: EvidencePaneProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const firstMatchRef = useRef<HTMLButtonElement | null>(null);
  const [inspectedHint, setInspectedHint] = useState<string | null>(null);

  const showEvidenceView = Boolean(analysis) && !isEditing;
  const replyAnalysis = hasClientReply(analysis) ? analysis : null;

  const segments = useMemo(() => {
    if (!analysis) return [];
    return buildTextSegments(
      analysis.original_text,
      analysis.audit_items,
      analysis.vague_terms
    );
  }, [analysis]);

  const replySegments = useMemo(() => {
    if (!replyAnalysis) return [];
    return buildReplySegments(
      replyAnalysis.client_reply,
      replyAnalysis.audit_items,
      replyAnalysis.evolution_diff ?? [],
      replyAnalysis.client_questions
    );
  }, [replyAnalysis]);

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
  }, [activeHighlight, showEvidenceView, activeMessage]);

  useEffect(() => {
    setInspectedHint(null);
  }, [analysis?.original_text, replyAnalysis?.client_reply, activeMessage]);

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onAnalyze();
  };

  const handleReplySubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onAnalyzeReply();
  };

  const handleTextareaKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      onAnalyze();
    }
  };

  const handleReplyTextareaKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      onAnalyzeReply();
    }
  };

  const handleSegmentClick = useCallback((seg: TextSegment) => {
    if (seg.vagueTerms.length > 0) {
      const firstVague: VagueTerm = seg.vagueTerms[0];
      setInspectedHint(
        `Vague term "${firstVague.term}" [${firstVague.start}:${firstVague.end}] — ${firstVague.why_risky}`
      );
    }
    const targetAuditId =
      seg.conflictAuditIds[0] ??
      seg.confirmedAuditIds[0] ??
      seg.unclearAuditIds[0];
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
  }, [analysis?.audit_items, onSelectAuditFromText]);
  const activeSegments = activeMessage === 2 && replyAnalysis ? replySegments : segments;
  const displayedMessageNum: 1 | 2 =
    activeMessage === 2 && replyAnalysis ? 2 : 1;

  const rawCharCount = Array.from(rawInput).length;
  const replyCharCount = Array.from(replyInput).length;
  const displayedCharCount = showEvidenceView
    ? Array.from(
        displayedMessageNum === 2 && replyAnalysis
          ? replyAnalysis.client_reply
          : analysis?.original_text ?? ""
      ).length
    : rawCharCount;

  return (
    <section
      aria-label="Original request and evidence highlighter"
      className="surface-card flex min-w-0 flex-col rounded-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-ink">
            {showEvidenceView
              ? replyAnalysis
                ? "Client Thread · Evidence View"
                : "Original Request · Evidence View"
              : "Raw Client Request"}
          </h2>
          <span
            className={`font-mono text-[11px] tabular-nums ${
              !showEvidenceView && displayedCharCount > 15000
                ? "font-semibold text-[var(--rose-text)]"
                : "text-muted"
            }`}
          >
            {displayedCharCount.toLocaleString()} / 15,000
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {analysis && showEvidenceView && (
            <button
              type="button"
              onClick={() => onToggleReplyDrawer(!isReplyDrawerOpen)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                isReplyDrawerOpen
                  ? "badge-emerald"
                  : "border-line bg-elevated text-ink-2 hover:border-line-strong hover:text-ink"
              }`}
            >
              <MessageSquarePlus className="h-3.5 w-3.5 text-[var(--emerald-line)]" aria-hidden="true" />
              {replyAnalysis ? "Client Reply (Msg 2)" : "+ Paste Client Reply (Msg 2)"}
              {isReplyDrawerOpen ? (
                <ChevronUp className="h-3 w-3 text-muted" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3 w-3 text-muted" aria-hidden="true" />
              )}
            </button>
          )}
          {analysis && showEvidenceView && matchingSampleReply && !replyAnalysis && (
            <button
              type="button"
              disabled={isAnalyzingReply}
              onClick={onLoadSampleReply}
              className="badge-emerald inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:opacity-90 disabled:opacity-50"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {isAnalyzingReply ? "Merging…" : "Load Matching Sample Reply"}
            </button>
          )}
          {analysis && showEvidenceView && (
            <button
              type="button"
              onClick={() => onToggleEdit(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-elevated px-2.5 py-1 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
            >
              <PencilLine className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              Edit Input
            </button>
          )}
          {analysis && !showEvidenceView && (
            <button
              type="button"
              onClick={() => onToggleEdit(false)}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-transparent px-2.5 py-1 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:bg-elevated"
            >
              Back to Evidence
            </button>
          )}
          {(rawInput.length > 0 || analysis || isLoading || isAnalyzingReply) && (
            <button
              type="button"
              onClick={onResetWorkspace}
              className="inline-flex items-center gap-1 rounded-md border border-line bg-transparent px-2.5 py-1 text-xs text-muted transition-colors hover:border-line-strong hover:text-ink"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Project-Type Template Selector & Active Blind-Spot Hint */}
      {(() => {
        const selectedOption = getProjectTypeOption(projectType);
        const detectedLabel =
          analysis?.active_project_type &&
          analysis.active_project_type !== "auto"
            ? getProjectTypeOption(analysis.active_project_type as ProjectType)
                .label
            : null;
        const checkedSpots = analysis?.profile_blind_spots_checked ?? [];
        const useBackendHint =
          showEvidenceView &&
          checkedSpots.length > 0 &&
          (projectType === "auto" ||
            projectType === analysis?.active_project_type);
        const hintText = useBackendHint
          ? `Blind spots audited: ${checkedSpots.join(" · ")}`
          : selectedOption.blindSpotsHint;
        const showReanalyze =
          showEvidenceView &&
          Boolean(analysis) &&
          Boolean(onReanalyzeWithProfile) &&
          projectType !== analysis?.active_project_type &&
          !(projectType === "auto" && analysis?.active_project_type);

        return (
          <div className="border-b border-line bg-subtle px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Project type template">
              <span className="mr-1 text-[10px] font-medium uppercase tracking-wider text-muted">
                Profile
              </span>
              {PROJECT_TYPE_OPTIONS.map((option) => {
                const isSelected = projectType === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isLoading || isAnalyzingReply}
                    onClick={() => onProjectTypeChange(option.id)}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt disabled:opacity-50 ${
                      isSelected
                        ? "badge-cobalt"
                        : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    {option.label}
                    {option.id === "auto" &&
                      isSelected &&
                      showEvidenceView &&
                      detectedLabel && (
                        <span className="ml-1 text-[10px] opacity-80">
                          · {detectedLabel}
                        </span>
                      )}
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <p
                className="truncate text-[11px] text-muted"
                title={hintText}
              >
                {hintText}
              </p>
              {showReanalyze && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => onReanalyzeWithProfile?.(projectType)}
                  className="badge-emerald shrink-0 rounded border px-2 py-0.5 text-[10px] font-medium transition-colors hover:opacity-90 disabled:opacity-50"
                >
                  Re-analyze
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Collapsible Client Reply (Msg 2) Drawer */}
      {showEvidenceView && analysis && isReplyDrawerOpen && (
        <form
          onSubmit={handleReplySubmit}
          className="border-b border-line bg-subtle p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label
                htmlFor="client-reply-input"
                className="text-xs font-semibold text-ink"
              >
                Client Reply (Message 2)
              </label>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  replyCharCount > 15000
                    ? "font-semibold text-[var(--rose-text)]"
                    : "text-muted"
                }`}
              >
                {replyCharCount.toLocaleString()} / 15,000
              </span>
            </div>

            {matchingSampleReply && (
              <button
                type="button"
                disabled={isAnalyzingReply}
                onClick={onLoadSampleReply}
                className="badge-emerald inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors hover:opacity-90 disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Load Matching Sample Reply
              </button>
            )}
          </div>

          <textarea
            id="client-reply-input"
            value={replyInput}
            onChange={(e) => onReplyInputChange(e.target.value)}
            onKeyDown={handleReplyTextareaKeyDown}
            rows={5}
            placeholder="Paste the client's follow-up email or Slack reply answering open questions or changing scope…"
            aria-invalid={replyValidationError || replyCharCount > 15000 ? "true" : "false"}
            aria-describedby={replyValidationError ? "client-reply-error" : undefined}
            className="pane-scroll mt-2 w-full resize-y rounded-lg border border-line bg-surface p-3 text-xs leading-relaxed text-ink placeholder:text-muted focus:border-cobalt focus:outline-none"
          />

          {replyValidationError && (
            <p
              id="client-reply-error"
              role="alert"
              className="mt-2 flex items-center gap-1.5 text-xs text-[var(--rose-text)]"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {replyValidationError}
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
              <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
              <kbd className="rounded border border-line bg-surface px-1 py-0.5 font-mono text-[10px] text-ink-2">
                Ctrl+Enter
              </kbd>{" "}
              to analyze &amp; merge
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleReplyDrawer(false)}
                className="rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-muted hover:border-line-strong hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isAnalyzingReply}
                className="inline-flex items-center gap-1.5 rounded-md bg-cobalt px-3 py-1.5 text-xs font-semibold text-cobalt-fg transition-colors hover:bg-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {isAnalyzingReply ? "Merging Reply…" : "Analyze & Merge Reply"}
              </button>
            </div>
          </div>
        </form>
      )}

      {showEvidenceView && analysis ? (
        <div className="flex flex-1 flex-col min-h-0">
          {/* Thread Switcher when Message 2 is present */}
          {replyAnalysis && (
            <div
              role="tablist"
              aria-label="Message thread switcher"
              className="flex items-center gap-1.5 border-b border-line bg-subtle px-4 py-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={displayedMessageNum === 1}
                onClick={() => onActiveMessageChange(1)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  displayedMessageNum === 1
                    ? "border-line-strong bg-surface text-ink shadow-sm"
                    : "border-transparent bg-transparent text-muted hover:border-line hover:text-ink"
                }`}
              >
                Message 1 (Original)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={displayedMessageNum === 2}
                onClick={() => onActiveMessageChange(2)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  displayedMessageNum === 2
                    ? "badge-emerald shadow-sm"
                    : "border-transparent bg-transparent text-muted hover:border-line hover:text-ink"
                }`}
              >
                <span>Message 2 (Client Reply)</span>
                <span className="badge-emerald rounded border px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                  Msg 2
                </span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-subtle px-4 py-2 text-[11px] text-muted">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-[var(--emerald-line)]" />
                Verified Quote
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-[var(--amber-line)]" />
                Vague / Unclear
              </span>
              {replyAnalysis && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-[var(--rose-line)]" />
                  Conflict
                </span>
              )}
            </div>
            <span>
              Click any audit card or question to locate span
            </span>
          </div>

          <div
            ref={scrollContainerRef}
            className="pane-scroll flex-1 overflow-y-auto bg-surface px-4 py-4 lg:max-h-[calc(100dvh-230px)]"
          >
            <EvidenceSegmentList
              segments={activeSegments}
              displayedMessageNum={displayedMessageNum}
              activeHighlight={activeHighlight}
              firstMatchRef={firstMatchRef}
              onSegmentClick={handleSegmentClick}
            />
          </div>

          {inspectedHint && (
            <div className="border-t border-line bg-elevated px-4 py-2.5 text-xs text-ink-2">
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
              rows={14}
              placeholder="Paste a raw client email, Slack thread, or quick one-liner here (or pick a Sample above)…"
              aria-invalid={validationError || rawCharCount > 15000 ? "true" : "false"}
              aria-describedby={validationError ? "raw-request-error" : undefined}
              className="pane-scroll h-full min-h-[280px] w-full resize-y rounded-lg border border-line bg-subtle p-3.5 text-sm leading-relaxed text-ink placeholder:text-muted focus:border-cobalt focus:outline-none lg:min-h-[calc(100dvh-310px)]"
            />
            {validationError && (
              <p
                id="raw-request-error"
                role="alert"
                className="mt-2 flex items-center gap-1.5 text-xs text-[var(--rose-text)]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {validationError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-line bg-subtle px-4 py-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Press <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-2">Ctrl+Enter</kbd> or <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-2">⌘+Enter</kbd>
            </span>

            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-cobalt px-4 py-2 text-xs font-semibold text-cobalt-fg transition-colors hover:bg-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isLoading ? "Auditing Scope…" : "Analyze Request"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
});
