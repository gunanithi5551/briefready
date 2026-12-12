import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  LocateFixed,
  ShieldAlert,
} from "lucide-react";
import { getProjectTypeOption } from "../data/projectTypes";
import type {
  AuditItem,
  Category,
  ConflictChoice,
  ProjectType,
  RiskAssessment,
  RiskLevel,
  ScopeContradiction,
} from "../types/briefready";

const CORE_CATEGORIES: Category[] = [
  "Deliverables",
  "Features",
  "Constraints",
  "Timeline",
  "Responsibilities",
  "Definition of Done",
];

interface RiskAssessmentCardProps {
  riskAssessment: RiskAssessment;
  activeProjectType?: string;
  auditItems: AuditItem[];
  conflictChoices: Record<string, ConflictChoice>;
  onJumpToSpan?: (
    message: 1 | 2,
    start: number,
    end: number,
    variant?: "emerald" | "amber" | "rose"
  ) => void;
}

function deriveRiskLevel(score: number): RiskLevel {
  if (score <= 25) return "Low";
  if (score <= 50) return "Moderate";
  if (score <= 75) return "High";
  return "Critical";
}

function getRiskStyle(level: RiskLevel): {
  badge: string;
  bar: string;
  text: string;
} {
  switch (level) {
    case "Low":
      return {
        badge: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
        bar: "bg-emerald-500",
        text: "text-emerald-300",
      };
    case "Moderate":
      return {
        badge: "border-amber-500/35 bg-amber-500/10 text-amber-300",
        bar: "bg-amber-400",
        text: "text-amber-300",
      };
    case "High":
      return {
        badge: "border-orange-500/35 bg-orange-500/10 text-orange-300",
        bar: "bg-orange-500",
        text: "text-orange-300",
      };
    case "Critical":
      return {
        badge: "border-rose-500/40 bg-rose-500/15 text-rose-300",
        bar: "bg-rose-500",
        text: "text-rose-300",
      };
  }
}

function formatProfileLabel(profile?: string): string | null {
  if (!profile) return null;
  const opt = getProjectTypeOption(profile as ProjectType);
  if (opt.id === profile) return opt.label;
  return profile.replace(/_/g, " ");
}

interface QuoteChipProps {
  quote: string | null;
  span: [number, number] | null;
  sourceMessage: 1 | 2;
  severity: "high" | "medium";
  onJumpToSpan?: RiskAssessmentCardProps["onJumpToSpan"];
}

function QuoteChip({
  quote,
  span,
  sourceMessage,
  severity,
  onJumpToSpan,
}: QuoteChipProps) {
  if (!quote) return null;
  const canJump = Boolean(span && span[1] > span[0] && onJumpToSpan);
  const variant = severity === "high" ? "rose" : "amber";

  return (
    <button
      type="button"
      disabled={!canJump}
      onClick={() => {
        if (span && span[1] > span[0] && onJumpToSpan) {
          onJumpToSpan(sourceMessage, span[0], span[1], variant);
        }
      }}
      className={`group flex flex-col items-start gap-1 rounded-md border px-2.5 py-2 text-left text-xs transition-colors disabled:cursor-default ${
        canJump
          ? "border-zinc-800 bg-[#0D0D10] hover:border-zinc-600 hover:bg-zinc-900/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          : "border-zinc-800/70 bg-[#0D0D10]/60 opacity-80"
      }`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
          Msg {sourceMessage}
          {span ? ` [${span[0]}:${span[1]}]` : ""}
        </span>
        {canJump && (
          <LocateFixed
            className="h-3 w-3 text-zinc-500 transition-colors group-hover:text-emerald-400"
            aria-hidden="true"
          />
        )}
      </div>
      <span className="line-clamp-2 font-mono text-[11px] leading-snug text-zinc-200">
        &ldquo;{quote}&rdquo;
      </span>
    </button>
  );
}

export function RiskAssessmentCard({
  riskAssessment,
  activeProjectType,
  auditItems,
  conflictChoices,
  onJumpToSpan,
}: RiskAssessmentCardProps) {
  const [breakdownOpen, setBreakdownOpen] = useState(false);

  const conflictItems = auditItems.filter((item) => item.status === "Conflict");
  const resolvedLocalCount = conflictItems.filter((item) =>
    Boolean(conflictChoices[item.id])
  ).length;

  const adjustedScore =
    resolvedLocalCount > 0
      ? Math.max(
          0,
          riskAssessment.overall_score -
            Math.min(
              resolvedLocalCount * 12,
              Math.max(0, riskAssessment.overall_score - 15)
            )
        )
      : riskAssessment.overall_score;

  const displayedLevel: RiskLevel =
    resolvedLocalCount > 0
      ? deriveRiskLevel(adjustedScore)
      : riskAssessment.risk_level;

  const riskStyle = getRiskStyle(displayedLevel);
  const profileLabel = formatProfileLabel(activeProjectType);
  const previousScore = riskAssessment.previous_score;
  const hasDelta = previousScore !== null && previousScore !== undefined;
  const delta = hasDelta ? adjustedScore - previousScore : 0;

  return (
    <div className="space-y-3">
      {/* Scope Risk Score Gauge */}
      <div className="rounded-lg border border-zinc-800 bg-[#0D0D10] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert
              className={`h-4 w-4 ${riskStyle.text}`}
              aria-hidden="true"
            />
            <span className="text-xs font-semibold text-zinc-200">
              Scope Risk Score
            </span>
            {profileLabel && (
              <span className="rounded border border-zinc-800 bg-[#16161A] px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                {profileLabel}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasDelta && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                  delta < 0
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                    : delta > 0
                    ? "border-rose-500/35 bg-rose-500/10 text-rose-300"
                    : "border-zinc-700 bg-zinc-800/70 text-zinc-300"
                }`}
              >
                <span>Risk: {previousScore}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                <span>{adjustedScore}</span>
              </span>
            )}

            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${riskStyle.badge}`}
            >
              {displayedLevel}
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-3">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-mono text-2xl font-semibold tabular-nums ${riskStyle.text}`}
            >
              {adjustedScore}
            </span>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">
              / 100
            </span>
            {resolvedLocalCount > 0 && (
              <span className="ml-2 text-[11px] text-emerald-300/90">
                ({resolvedLocalCount} conflict
                {resolvedLocalCount > 1 ? "s" : ""} resolved locally)
              </span>
            )}
          </div>

          <button
            type="button"
            aria-expanded={breakdownOpen}
            onClick={() => setBreakdownOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-[#16161A] px-2 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <span>6-Category Breakdown</span>
            {breakdownOpen ? (
              <ChevronUp className="h-3 w-3 text-zinc-400" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3 w-3 text-zinc-400" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Gauge Bar */}
        <div
          className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-800/90"
          role="progressbar"
          aria-valuenow={adjustedScore}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Scope risk score ${adjustedScore} out of 100 (${displayedLevel})`}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${riskStyle.bar}`}
            style={{ width: `${Math.min(100, Math.max(0, adjustedScore))}%` }}
          />
        </div>

        {/* Expandable 6-Category Risk Breakdown */}
        {breakdownOpen && (
          <div className="mt-3 space-y-2 border-t border-zinc-800/80 pt-3">
            {CORE_CATEGORIES.map((category) => {
              const rawScore = riskAssessment.category_scores?.[category] ?? 0;
              const score = Math.min(100, Math.max(0, Math.round(rawScore)));
              const catLevel = deriveRiskLevel(score);
              const catStyle = getRiskStyle(catLevel);

              return (
                <div key={category} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-zinc-300">{category}</span>
                    <span
                      className={`font-mono tabular-nums ${catStyle.text}`}
                    >
                      {score}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800/90">
                    <div
                      className={`h-full rounded-full ${catStyle.bar}`}
                      style={{ width: `${score}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Scope Contradictions */}
      {riskAssessment.contradictions.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
              <span>
                Scope Contradictions ({riskAssessment.contradictions.length})
              </span>
            </div>
            <span className="text-[11px] text-zinc-500">
              Click quote chips to locate span
            </span>
          </div>

          {riskAssessment.contradictions.map(
            (contradiction: ScopeContradiction) => {
              const isHigh = contradiction.severity === "high";
              return (
                <article
                  key={contradiction.id}
                  className={`rounded-lg border bg-[#111113] p-3 ${
                    isHigh ? "border-rose-500/35" : "border-amber-500/30"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-zinc-100">
                      {contradiction.title}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          isHigh
                            ? "border-rose-500/35 bg-rose-500/15 text-rose-300"
                            : "border-amber-500/35 bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {contradiction.severity}
                      </span>
                      <span className="rounded border border-zinc-800 bg-[#0D0D10] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        {contradiction.source === "deterministic_rule"
                          ? "Rule"
                          : "LLM"}
                      </span>
                    </div>
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                    {contradiction.explanation}
                  </p>

                  {(contradiction.quote_a || contradiction.quote_b) && (
                    <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                      <QuoteChip
                        quote={contradiction.quote_a}
                        span={contradiction.span_a}
                        sourceMessage={contradiction.source_message_a}
                        severity={contradiction.severity}
                        onJumpToSpan={onJumpToSpan}
                      />
                      <QuoteChip
                        quote={contradiction.quote_b}
                        span={contradiction.span_b}
                        sourceMessage={contradiction.source_message_b}
                        severity={contradiction.severity}
                        onJumpToSpan={onJumpToSpan}
                      />
                    </div>
                  )}

                  {contradiction.recommended_resolution && (
                    <p className="mt-2.5 rounded border border-zinc-800/90 bg-[#0D0D10] px-2.5 py-1.5 text-[11px] leading-relaxed text-emerald-300/90">
                      <span className="font-semibold text-emerald-300">
                        Recommended:{" "}
                      </span>
                      {contradiction.recommended_resolution}
                    </p>
                  )}
                </article>
              );
            }
          )}
        </div>
      )}
    </div>
  );
}
