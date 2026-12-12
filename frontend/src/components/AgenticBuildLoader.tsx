import { useEffect, useState } from "react";
import { Check, Loader2, ShieldCheck } from "lucide-react";

interface AgenticBuildLoaderProps {
  isActive: boolean;
  modeLabel?: "initial" | "reply";
}

const PIPELINE_STAGES = [
  {
    id: 1,
    title: "Stage 1: Pre-Scan",
    subtitle: "Scanning vague terms & explicit signals",
  },
  {
    id: 2,
    title: "Stage 2: Structured Extraction",
    subtitle: "Auditing 6 core scope dimensions",
  },
  {
    id: 3,
    title: "Stage 3: Quote Verification",
    subtitle: "Grounding substrings & risk rules",
  },
];

export function AgenticBuildLoader({
  isActive,
  modeLabel = "initial",
}: AgenticBuildLoaderProps) {
  const [activeStage, setActiveStage] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setActiveStage(0);
      return;
    }
    setActiveStage(0);
    const t1 = window.setTimeout(() => setActiveStage(1), 700);
    const t2 = window.setTimeout(() => setActiveStage(2), 1900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [isActive]);

  if (!isActive) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Running 3-stage anti-hallucination pipeline"
      className="mb-3 overflow-hidden rounded-xl border border-[var(--emerald-border)] bg-surface p-3 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--emerald-text)]">
          <Loader2
            className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          <span>
            {modeLabel === "reply"
              ? "Re-ingesting Client Reply (Msg 2) through 3-Stage Pipeline…"
              : "Running 3-Stage Anti-Hallucination Pipeline…"}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted">
          <ShieldCheck className="h-3 w-3 text-[var(--emerald-line)]" aria-hidden="true" />
          Zero-invention lock active
        </span>
      </div>

      {/* Smooth CSS-only indeterminate shimmer bar (compositor transform) */}
      <div
        aria-hidden="true"
        className="relative mt-2.5 h-1 w-full overflow-hidden rounded-full bg-elevated"
      >
        <div className="agentic-loader-sweep h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-[var(--emerald-line)] to-transparent motion-reduce:w-full motion-reduce:translate-x-0 motion-reduce:bg-[var(--emerald-line)]" />
      </div>

      {/* 3-Stage Indicator Steps */}
      <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
        {PIPELINE_STAGES.map((stage, idx) => {
          const isCompleted = idx < activeStage;
          const isCurrent = idx === activeStage;
          return (
            <div
              key={stage.id}
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors ${
                isCurrent
                  ? "badge-emerald font-medium"
                  : isCompleted
                  ? "border-[var(--emerald-border)] bg-subtle text-[var(--emerald-text)]"
                  : "border-line bg-subtle text-muted"
              }`}
            >
              <div className="flex items-center justify-between gap-1 font-semibold">
                <span>{stage.title}</span>
                {isCompleted ? (
                  <Check className="h-3 w-3" aria-hidden="true" />
                ) : isCurrent ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--emerald-line)]" />
                ) : null}
              </div>
              <p className="mt-0.5 truncate text-[10px] opacity-80">
                {stage.subtitle}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
