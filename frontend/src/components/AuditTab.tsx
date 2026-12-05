import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  LocateFixed,
  ShieldAlert,
} from "lucide-react";
import type {
  ActiveHighlight,
  AuditItem,
  AuditStatus,
  Category,
  VagueTerm,
} from "../types/briefready";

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
  onJumpToAudit: (auditId: string) => void;
  onJumpToVagueTerm: (term: VagueTerm) => void;
}

export function AuditTab({
  auditItems,
  vagueTerms,
  activeHighlight,
  onJumpToAudit,
  onJumpToVagueTerm,
}: AuditTabProps) {
  const [filter, setFilter] = useState<FilterOption>("All");

  const dimensionStatus = CORE_DIMENSIONS.map((cat) => {
    const items = auditItems.filter((i) => i.category === cat);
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
  };

  const visibleItems =
    filter === "All"
      ? auditItems
      : auditItems.filter((item) => item.status === filter);

  return (
    <div className="space-y-4">
      {/* Scope Clarity Meter */}
      <div className="rounded-lg border border-zinc-800 bg-[#0D0D10] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-300">
            Scope Clarity Meter
          </span>
          <span className="font-mono text-xs text-zinc-200 tabular-nums">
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
              dim.state === "Confirmed"
                ? "bg-emerald-500"
                : dim.state === "Unclear"
                ? "bg-amber-400/80"
                : "bg-zinc-800";
            return (
              <div key={dim.category} className="space-y-1">
                <div className={`h-1.5 rounded-full ${barColor}`} />
                <p className="truncate text-[10px] text-zinc-500" title={`${dim.category}: ${dim.state}`}>
                  {dim.category.replace("Definition of Done", "DoD")}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Vague Terms Strip */}
      {vagueTerms.length > 0 && (
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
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
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isSelected
                      ? "border-amber-400 bg-amber-500/25 text-amber-100"
                      : "border-amber-500/30 bg-[#111113] text-amber-200 hover:border-amber-400/60 hover:bg-amber-500/15"
                  }`}
                >
                  <span>&ldquo;{term.term}&rdquo;</span>
                  <span className="font-mono text-[10px] text-amber-400/75 tabular-nums">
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
        {(["All", "Confirmed", "Unclear", "Missing"] as FilterOption[]).map(
          (option) => {
            const active = filter === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setFilter(option)}
                aria-pressed={active}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  active
                    ? "border-zinc-500 bg-zinc-800 text-zinc-100"
                    : "border-zinc-800 bg-[#0D0D10] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                }`}
              >
                {option}{" "}
                <span className="ml-0.5 font-mono text-[10px] text-zinc-500 tabular-nums">
                  {counts[option]}
                </span>
              </button>
            );
          }
        )}
      </div>

      {/* Audit Cards */}
      <div className="space-y-2.5">
        {visibleItems.map((item) => {
          const canJump =
            item.quote_verified &&
            item.source_quote !== null &&
            item.quote_span.end > item.quote_span.start;
          const isActive =
            activeHighlight?.kind === "audit" && activeHighlight.id === item.id;

          const badgeStyles =
            item.status === "Confirmed"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : item.status === "Unclear"
              ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300";

          return (
            <article
              key={item.id}
              className={`rounded-lg border bg-[#0D0D10] p-3.5 transition-colors ${
                isActive
                  ? "border-emerald-400/70 ring-1 ring-emerald-400/30"
                  : "border-zinc-800/90"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-zinc-200">
                    {item.category}
                  </span>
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
                </div>

                {canJump && (
                  <button
                    type="button"
                    onClick={() => onJumpToAudit(item.id)}
                    className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#16161A] px-2 py-0.5 text-[11px] text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    <LocateFixed className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    Locate
                  </button>
                )}
              </div>

              <p className="mt-2 text-sm text-zinc-100">{item.summary}</p>

              {item.source_quote && (
                <button
                  type="button"
                  onClick={() => canJump && onJumpToAudit(item.id)}
                  className="mt-2.5 flex w-full items-start justify-between gap-2 rounded-md border border-zinc-800 bg-[#111113] px-2.5 py-2 text-left text-xs text-zinc-300 transition-colors hover:border-zinc-700"
                >
                  <span className="font-mono text-[11px] leading-relaxed text-zinc-300">
                    &ldquo;{item.source_quote}&rdquo;
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-emerald-400 tabular-nums">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    [{item.quote_span.start}:{item.quote_span.end}]
                  </span>
                </button>
              )}

              {!item.quote_verified && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-300">
                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  Unverified quote blocked from Draft Brief
                </div>
              )}

              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                {item.risk_note}
              </p>
            </article>
          );
        })}

        {visibleItems.length === 0 && (
          <div className="rounded-lg border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
            No findings match the &ldquo;{filter}&rdquo; filter.
          </div>
        )}
      </div>
    </div>
  );
}
