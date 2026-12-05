import { CheckCircle2, FileSearch, Loader2, ShieldAlert } from "lucide-react";
import { SAMPLE_REQUESTS, type SampleRequest } from "../data/samples";
import type { AnalysisMode } from "../types/briefready";

interface CommandBarProps {
  mode: AnalysisMode | null;
  processingMs: number | null;
  isLoading: boolean;
  activeSampleId: string | null;
  onSelectSample: (sample: SampleRequest) => void;
}

export function CommandBar({
  mode,
  processingMs,
  isLoading,
  activeSampleId,
  onSelectSample,
}: CommandBarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-800/90 bg-[#09090B]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700/80 bg-[#111113] text-zinc-100 shadow-sm">
            <FileSearch className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-sm font-semibold tracking-tight text-zinc-100 sm:text-base">
              BriefReady
            </span>
            <span className="hidden text-xs text-zinc-500 md:inline">
              Evidence-Backed Scope Workbench
            </span>
          </div>

          {isLoading ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-[#111113] px-2.5 py-0.5 text-xs text-zinc-300">
              <Loader2 className="h-3 w-3 animate-spin text-emerald-400" aria-hidden="true" />
              Analyzing…
            </span>
          ) : mode === "llm_verified" ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300"
              title="Extracted via Gemini Interactions API and verified verbatim against original text"
            >
              <CheckCircle2 className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              LLM Verified
              {processingMs !== null && (
                <span className="font-mono text-[10px] text-emerald-400/80 tabular-nums">
                  {processingMs}ms
                </span>
              )}
            </span>
          ) : mode === "deterministic_fallback" ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300"
              title="Analyzed via deterministic Stage 1 + Stage 3 rule engine"
            >
              <ShieldAlert className="h-3 w-3 text-amber-400" aria-hidden="true" />
              Deterministic Fallback
              {processingMs !== null && (
                <span className="font-mono text-[10px] text-amber-400/80 tabular-nums">
                  {processingMs}ms
                </span>
              )}
            </span>
          ) : null}
        </div>

        <nav
          aria-label="Sample client requests"
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="mr-1 hidden text-[11px] font-medium uppercase tracking-wider text-zinc-500 sm:inline">
            Samples
          </span>
          {SAMPLE_REQUESTS.map((sample) => {
            const isSelected = activeSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                disabled={isLoading}
                onClick={() => onSelectSample(sample)}
                title={sample.shortDescription}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50 ${
                  isSelected
                    ? "border-zinc-500 bg-zinc-800 text-zinc-100"
                    : "border-zinc-800 bg-[#111113] text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100"
                }`}
              >
                {sample.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
