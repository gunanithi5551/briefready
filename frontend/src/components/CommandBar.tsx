import {
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  FileSearch,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import type { AnalysisMode } from "../types/briefready";

interface CommandBarProps {
  mode: AnalysisMode | null;
  processingMs: number | null;
  isLoading: boolean;
  inWorkbench: boolean;
  onJumpToWorkbench: () => void;
  onJumpToOverview: () => void;
}

export function CommandBar({
  mode,
  processingMs,
  isLoading,
  inWorkbench,
  onJumpToWorkbench,
  onJumpToOverview,
}: CommandBarProps) {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-zinc-800/80 bg-[#09090B]/75 backdrop-blur-md">
      <div className="mx-auto grid max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2.5 sm:px-6">
        {/* Left Slot: Brand Mark + Live Engine Pill */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-700/80 bg-[#111113] text-zinc-100 shadow-sm sm:h-8 sm:w-8">
            <FileSearch className="h-3.5 w-3.5 text-emerald-400 sm:h-4 sm:w-4" aria-hidden="true" />
          </div>

          {isLoading ? (
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-zinc-700 bg-[#111113] px-2 py-0.5 text-[11px] text-zinc-300 sm:px-2.5 sm:text-xs">
              <Loader2 className="h-3 w-3 shrink-0 animate-spin text-emerald-400" aria-hidden="true" />
              <span className="truncate">Analyzing…</span>
            </span>
          ) : mode === "llm_verified" ? (
            <span
              className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 sm:px-2.5 sm:text-xs"
              title="Extracted via Gemini Interactions API and verified verbatim against original text"
            >
              <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" aria-hidden="true" />
              <span className="truncate">LLM Verified</span>
              {processingMs !== null && (
                <span className="hidden font-mono text-[10px] text-emerald-400/80 tabular-nums md:inline">
                  {processingMs}ms
                </span>
              )}
            </span>
          ) : mode === "deterministic_fallback" ? (
            <span
              className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300 sm:px-2.5 sm:text-xs"
              title="Analyzed via deterministic Stage 1 + Stage 3 rule engine"
            >
              <ShieldAlert className="h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />
              <span className="truncate">Deterministic Fallback</span>
              {processingMs !== null && (
                <span className="hidden font-mono text-[10px] text-amber-400/80 tabular-nums md:inline">
                  {processingMs}ms
                </span>
              )}
            </span>
          ) : (
            <span className="hidden items-center gap-1.5 rounded-full border border-zinc-800 bg-[#111113]/90 px-2.5 py-0.5 text-[11px] text-zinc-400 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              Evidence Engine
            </span>
          )}
        </div>

        {/* Center Slot: Centered Wordmark */}
        <div className="flex items-center justify-center px-1">
          <a
            href={inWorkbench ? "#workbench-root" : "#showcase-top"}
            onClick={(e) => {
              e.preventDefault();
              if (inWorkbench) {
                onJumpToOverview();
              } else {
                onJumpToWorkbench();
              }
            }}
            className="text-center text-sm font-semibold tracking-tight text-zinc-100 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded px-1.5 py-0.5 sm:text-base"
          >
            BriefReady
          </a>
        </div>

        {/* Right Slot: Open Workbench -> / ^ Overview Jump Control */}
        <div className="flex min-w-0 items-center justify-end">
          {inWorkbench ? (
            <button
              type="button"
              onClick={onJumpToOverview}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700/90 bg-[#111113]/90 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:px-3 sm:text-xs"
            >
              <ArrowUp className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              <span>Overview</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onJumpToWorkbench}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-950 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:px-3 sm:text-xs"
            >
              <span className="whitespace-nowrap">Open Workbench</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Hairline Scroll Progress Bar driven via GSAP ScrollTrigger */}
      <div
        aria-hidden="true"
        className="h-[1.5px] w-full bg-zinc-800/50"
      >
        <div
          id="showcase-progress-bar"
          className="h-full w-full origin-left scale-x-0 bg-gradient-to-r from-emerald-400 via-emerald-300 to-zinc-200"
        />
      </div>
    </header>
  );
}
