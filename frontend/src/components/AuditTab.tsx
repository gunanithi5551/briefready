import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  GitCompareArrows,
  HelpCircle,
  LocateFixed,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type {
  ActiveHighlight,
  AuditItem,
  AuditStatus,
  Category,
  ConflictChoice,
  EvolutionDiffItem,
  EvolutionSummary,
  RiskAssessment,
  VagueTerm,
} from "../types/briefready";
import { RiskAssessmentCard } from "./RiskAssessmentCard";

const CORE_DIMENSIONS: Category[] = [
  "Deliverables",
  "Features",
  "Constraints",
  "Timeline",
  "Responsibilities",
  "Definition of Done",
];

type FilterOption = "All" | AuditStatus;

interface AuditTabProps {
  auditItems: AuditItem[];
  vagueTerms: VagueTerm[];
  activeHighlight: ActiveHighlight;
  onJumpToAudit: (auditId: string, message?: 1 | 2) => void;
  onJumpToVagueTerm: (term: VagueTerm) => void;
  evolutionDiff?: EvolutionDiffItem[];
  evolutionSummary?: EvolutionSummary | null;
  conflictChoices?: Record<string, ConflictChoice>;
  onResolveConflict?: (item: AuditItem, choice: ConflictChoice) => void;
  onJumpToSpan?: (
    message: 1 | 2,
    start: number,
    end: number,
    variant?: "emerald" | "amber" | "rose"
  ) => void;
  riskAssessment?: RiskAssessment | null;
  activeProjectType?: string;
}

export function AuditTab({
  auditItems,
  vagueTerms,
  activeHighlight,
  onJumpToAudit,
  onJumpToVagueTerm,
  evolutionDiff = [],
  evolutionSummary = null,
  conflictChoices = {},
  onResolveConflict,
  onJumpToSpan,
  riskAssessment = null,
  activeProjectType,
}: AuditTabProps) {
  const [filter, setFilter] = useState<FilterOption>("All");

  const dimensionStatus = CORE_DIMENSIONS.map((cat) => {
    const items = auditItems.filter((i) => i.category === cat);
    if (items.some((i) => i.status === "Conflict")) {
      return { category: cat, state: "Conflict" as const };
    }
    if (items.some((i) => i.status === "Confirmed" && i.quote_verified)) {
      return { category: cat, state: "Confirmed" as const };
    }
    if (items.some((i) => i.status === "Unclear")) {
      return { category: cat, state: "Unclear" as const };
    }
    return { category: cat, state: "Missing" as const };
  });

  const confirmedCount = dimensionStatus.filter(
    (d) => d.state === "Confirmed"
  ).length;

  const counts: Record<FilterOption, number> = {
    All: auditItems.length,
    Confirmed: auditItems.filter((i) => i.status === "Confirmed").length,
    Unclear: auditItems.filter((i) => i.status === "Unclear").length,
    Missing: auditItems.filter((i) => i.status === "Missing").length,
    Conflict: auditItems.filter((i) => i.status === "Conflict").length,
  };

  const visibleItems =
    filter === "All"
      ? auditItems
      : auditItems.filter((item) => item.status === filter);

  const filterOptions: FilterOption[] =
    counts.Conflict > 0
      ? ["All", "Confirmed", "Conflict", "Unclear", "Missing"]
      : ["All", "Confirmed", "Unclear", "Missing"];

  const resolvedLocalConflicts = auditItems.filter(
    (item) => item.status === "Conflict" && Boolean(conflictChoices[item.id])
  ).length;
  const remainingEvolutionConflicts = evolutionSummary
    ? Math.max(0, evolutionSummary.conflict_count - resolvedLocalConflicts)
    : 0;

  return (
    <div className="space-y-4">
      {/* Scope Risk Score Gauge & Contradictions */}
      {riskAssessment && (
        <RiskAssessmentCard
          riskAssessment={riskAssessment}
          activeProjectType={activeProjectType}
          auditItems={auditItems}
          conflictChoices={conflictChoices}
          onJumpToSpan={onJumpToSpan}
        />
      )}

      {/* Brief Evolution Diff Summary Strip */}
      {evolutionSummary && (
        <div className="rounded-lg border border-[var(--emerald-border)] bg-[var(--emerald-bg)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--emerald-text)]">
              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Brief Evolution Diff</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
              <span className="text-[var(--emerald-text)]">
                {evolutionSummary.resolved_count} Resolved
              </span>
              <span className="text-muted">·</span>
              <span
                className={
                  remainingEvolutionConflicts > 0
                    ? "text-[var(--rose-text)]"
                    : "text-muted"
                }
              >
                {remainingEvolutionConflicts} Conflicts
                {resolvedLocalConflicts > 0 && (
                  <span className="ml-1 text-[var(--emerald-text)]">
                    ({resolvedLocalConflicts} resolved)
                  </span>
                )}
              </span>
              <span className="text-muted">·</span>
              <span className="text-ink-2">
                {evolutionSummary.answered_questions_count} Questions Answered
              </span>
            </div>
          </div>

          {evolutionDiff.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {evolutionDiff.map((diff) => {
                const isConflict = diff.change_type === "conflict";
                const canJump =
                  diff.quote_span && diff.quote_span.end > diff.quote_span.start;
                return (
                  <button
                    key={diff.id}
                    type="button"
                    disabled={!canJump || !onJumpToSpan}
                    onClick={() =>
                      canJump &&
                      onJumpToSpan?.(
                        2,
                        diff.quote_span.start,
                        diff.quote_span.end,
                        isConflict ? "rose" : "emerald"
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-left text-[11px] transition-colors disabled:cursor-default ${
                      isConflict
                        ? "badge-rose hover:opacity-90"
                        : "border-[var(--emerald-border)] bg-surface text-ink hover:border-line-strong"
                    }`}
                  >
                    <span className="font-semibold">{diff.category}:</span>
                    <span className="max-w-[200px] truncate">
                      {diff.new_value}
                    </span>
                    <span className="rounded bg-elevated px-1 py-0.5 font-mono text-[9px] text-ink-2">
                      Msg 2
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Scope Clarity Meter */}
      <div className="rounded-lg border border-line bg-subtle p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-2">
            Scope Clarity Meter
          </span>
          <span className="font-mono text-xs text-ink tabular-nums">
            {confirmedCount} of 6 core dimensions confirmed
          </span>
        </div>

        <div
          className="mt-2.5 grid grid-cols-6 gap-1.5"
          role="img"
          aria-label={`${confirmedCount} of 6 core scope dimensions confirmed`}
        >
          {dimensionStatus.map((dim) => {
            const barColor =
              dim.state === "Conflict"
                ? "bg-[var(--rose-line)]"
                : dim.state === "Confirmed"
                ? "bg-[var(--emerald-line)]"
                : dim.state === "Unclear"
                ? "bg-[var(--amber-line)]"
                : "bg-elevated";
            return (
              <div key={dim.category} className="space-y-1">
                <div className={`h-1.5 rounded-full ${barColor}`} />
                <p
                  className="truncate text-[10px] text-muted"
                  title={`${dim.category}: ${dim.state}`}
                >
                  {dim.category.replace("Definition of Done", "DoD")}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Vague Terms Strip */}
      {vagueTerms.length > 0 && (
        <div className="rounded-lg border border-[var(--amber-border)] bg-[var(--amber-bg)] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--amber-text)]">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Vague Terms Flagged ({vagueTerms.length}) — click to locate
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {vagueTerms.map((term) => {
              const isSelected =
                activeHighlight?.kind === "vague" &&
                activeHighlight.start === term.start &&
                activeHighlight.end === term.end;
              return (
                <button
                  key={`${term.start}-${term.end}`}
                  type="button"
                  onClick={() => onJumpToVagueTerm(term)}
                  title={term.why_risky}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt ${
                    isSelected
                      ? "badge-amber ring-1 ring-[var(--amber-line)]"
                      : "border-[var(--amber-border)] bg-surface text-ink hover:bg-elevated"
                  }`}
                >
                  <span>&ldquo;{term.term}&rdquo;</span>
                  <span className="font-mono text-[10px] text-[var(--amber-text)] tabular-nums">
                    [{term.start}:{term.end}]
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter audit findings by status">
        {filterOptions.map((option) => {
          const active = filter === option;
          return (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              aria-pressed={active}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt ${
                active
                  ? "badge-cobalt"
                  : "border-line bg-subtle text-muted hover:border-line-strong hover:text-ink"
              }`}
            >
              {option}{" "}
              <span className="ml-0.5 font-mono text-[10px] opacity-75 tabular-nums">
                {counts[option]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Audit Cards */}
      <div className="space-y-2.5">
        {visibleItems.map((item) => {
          const targetMsg: 1 | 2 = item.source_message === 2 ? 2 : 1;
          const canJump =
            item.quote_verified &&
            item.source_quote !== null &&
            item.quote_span.end > item.quote_span.start;
          const isActive =
            activeHighlight?.kind === "audit" && activeHighlight.id === item.id;
          const isMsg2Resolved =
            item.source_message === 2 && item.status === "Confirmed";
          const isConflict = item.status === "Conflict";
          const selectedChoice = conflictChoices[item.id];

          const badgeStyles =
            item.status === "Conflict"
              ? "badge-rose"
              : item.status === "Confirmed"
              ? "badge-emerald"
              : item.status === "Unclear"
              ? "badge-amber"
              : "badge-rose";

          return (
            <article
              key={item.id}
              className={`rounded-lg border bg-surface p-3.5 transition-colors ${
                isActive
                  ? "border-[var(--emerald-line)] ring-1 ring-[var(--emerald-line)]"
                  : isConflict
                  ? "border-[var(--rose-border)]"
                  : "border-line"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-ink">
                    {item.category}
                  </span>

                  {isConflict ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${badgeStyles}`}
                    >
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      Conflict (Msg 1 vs Msg 2)
                    </span>
                  ) : isMsg2Resolved ? (
                    <span className="badge-emerald inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Resolved (Msg 2)
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${badgeStyles}`}
                    >
                      {item.status === "Confirmed" && (
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      )}
                      {item.status === "Unclear" && (
                        <HelpCircle className="h-3 w-3" aria-hidden="true" />
                      )}
                      {item.status === "Missing" && (
                        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      )}
                      {item.status}
                    </span>
                  )}
                </div>

                {canJump && !isConflict && (
                  <button
                    type="button"
                    onClick={() => onJumpToAudit(item.id, targetMsg)}
                    className="inline-flex items-center gap-1 rounded border border-line bg-elevated px-2 py-0.5 text-[11px] text-ink-2 transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
                  >
                    <LocateFixed className="h-3 w-3 text-[var(--emerald-line)]" aria-hidden="true" />
                    {targetMsg === 2 ? "Locate Msg 2" : "Locate"}
                  </button>
                )}
              </div>

              <p className="mt-2 text-sm text-ink">{item.summary}</p>

              {/* Conflict Comparison & Resolution Controls */}
              {isConflict && item.conflict_details && (
                <div className="mt-2.5 space-y-2 rounded-md border border-[var(--rose-border)] bg-subtle p-2.5">
                  <p className="text-xs font-medium text-[var(--amber-text)]">
                    {item.conflict_details.summary}
                  </p>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToSpan?.(
                          1,
                          item.conflict_details!.msg1_span.start,
                          item.conflict_details!.msg1_span.end,
                          "rose"
                        )
                      }
                      className="flex flex-col items-start gap-1 rounded border border-line bg-surface p-2 text-left text-xs transition-colors hover:border-line-strong"
                    >
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-muted">
                        Msg 1 [{item.conflict_details.msg1_span.start}:{item.conflict_details.msg1_span.end}]
                      </span>
                      <span className="font-mono text-[11px] text-ink">
                        &ldquo;{item.conflict_details.msg1_quote}&rdquo;
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onJumpToSpan?.(
                          2,
                          item.conflict_details!.msg2_span.start,
                          item.conflict_details!.msg2_span.end,
                          "rose"
                        )
                      }
                      className="flex flex-col items-start gap-1 rounded border border-[var(--rose-border)] bg-surface p-2 text-left text-xs transition-colors hover:border-line-strong"
                    >
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[var(--rose-text)]">
                        Msg 2 [{item.conflict_details.msg2_span.start}:{item.conflict_details.msg2_span.end}]
                      </span>
                      <span className="font-mono text-[11px] text-ink">
                        &ldquo;{item.conflict_details.msg2_quote}&rdquo;
                      </span>
                    </button>
                  </div>

                  {onResolveConflict && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onResolveConflict(item, "msg1")}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          selectedChoice === "msg1"
                            ? "badge-emerald"
                            : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"
                        }`}
                      >
                        Keep Msg 1
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveConflict(item, "msg2")}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          selectedChoice === "msg2"
                            ? "badge-emerald"
                            : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"
                        }`}
                      >
                        Use Msg 2
                      </button>
                      {selectedChoice && (
                        <span className="text-[11px] font-medium text-[var(--emerald-text)]">
                          Draft Brief updated ({selectedChoice === "msg1" ? "Msg 1" : "Msg 2"})
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {!isConflict && item.source_quote && (
                <button
                  type="button"
                  onClick={() => canJump && onJumpToAudit(item.id, targetMsg)}
                  className="mt-2.5 flex w-full items-start justify-between gap-2 rounded-md border border-line bg-subtle px-2.5 py-2 text-left text-xs text-ink-2 transition-colors hover:border-line-strong"
                >
                  <span className="font-mono text-[11px] leading-relaxed text-ink">
                    &ldquo;{item.source_quote}&rdquo;
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-[var(--emerald-text)] tabular-nums">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    {targetMsg === 2 ? "Msg 2 " : ""}
                    [{item.quote_span.start}:{item.quote_span.end}]
                  </span>
                </button>
              )}

              {!item.quote_verified && (
                <div className="badge-amber mt-2 inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px]">
                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  Unverified quote blocked from Draft Brief
                </div>
              )}

              <p className="mt-2 text-xs leading-relaxed text-muted">
                {item.risk_note}
              </p>
            </article>
          );
        })}

        {visibleItems.length === 0 && (
          <div className="rounded-lg border border-dashed border-line p-6 text-center text-xs text-muted">
            No findings match the &ldquo;{filter}&rdquo; filter.
          </div>
        )}
      </div>
    </div>
  );
}
