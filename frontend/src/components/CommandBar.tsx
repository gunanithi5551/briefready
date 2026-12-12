import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FileSearch,
  Loader2,
  ShieldAlert,
  Sparkles,
  Upload,
} from "lucide-react";
import type { AnalysisMode } from "../types/briefready";
import { ThemeToggle } from "./ThemeToggle";

interface CommandBarProps {
  route: "landing" | "workspace";
  mode: AnalysisMode | null;
  processingMs: number | null;
  isLoading: boolean;
  hasAnalysis: boolean;
  onNavigateOverview: () => void;
  onNavigateWorkspace: (demo?: boolean) => void;
  onTriggerImportSnapshot: () => void;
  onOpenSignOffPreview: () => void;
}

function ModeStatusPill({
  mode,
  processingMs,
  isLoading,
}: {
  mode: AnalysisMode | null;
  processingMs: number | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink-2 sm:text-xs">
        <Loader2 className="h-3 w-3 shrink-0 animate-spin text-cobalt" aria-hidden="true" />
        <span className="truncate">Analyzing…</span>
      </span>
    );
  }

  if (mode === "llm_verified") {
    return (
      <span
        className="badge-emerald inline-flex min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:text-xs"
        title="Extracted via Gemini Interactions API and verified verbatim against original text"
      >
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span className="truncate">LLM Verified</span>
        {processingMs !== null && (
          <span className="hidden font-mono text-[10px] opacity-80 tabular-nums md:inline">
            {processingMs}ms
          </span>
        )}
      </span>
    );
  }

  if (mode === "deterministic_fallback") {
    return (
      <span
        className="badge-amber inline-flex min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:text-xs"
        title="Analyzed via deterministic Stage 1 + Stage 3 rule engine"
      >
        <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span className="truncate">Deterministic Fallback</span>
        {processingMs !== null && (
          <span className="hidden font-mono text-[10px] opacity-80 tabular-nums md:inline">
            {processingMs}ms
          </span>
        )}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
      <span className="hidden sm:inline">Anti-Hallucination Engine</span>
      <span className="sm:hidden">Ready</span>
    </span>
  );
}

export function CommandBar({
  route,
  mode,
  processingMs,
  isLoading,
  hasAnalysis,
  onNavigateOverview,
  onNavigateWorkspace,
  onTriggerImportSnapshot,
  onOpenSignOffPreview,
}: CommandBarProps) {
  if (route === "workspace") {
    return (
      <header className="sticky top-0 z-40 border-b border-line bg-[var(--bg-glass)] backdrop-blur-md">
        <div className="mx-auto grid max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2.5 sm:px-6">
          {/* Left: <- Overview + BriefReady Logo */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onNavigateOverview}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Overview</span>
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line bg-surface shadow-sm">
                <FileSearch className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
              </div>
              <span className="hidden truncate text-sm font-semibold tracking-tight text-ink sm:inline">
                BriefReady
              </span>
            </div>
          </div>

          {/* Center: Active Engine / Mode Pill */}
          <div className="flex items-center justify-center">
            <ModeStatusPill
              mode={mode}
              processingMs={processingMs}
              isLoading={isLoading}
            />
          </div>

          {/* Right: ThemeToggle, Import Snapshot, Sign-Off Pack */}
          <div className="flex min-w-0 items-center justify-end gap-1.5 sm:gap-2">
            <ThemeToggle />

            <button
              type="button"
              onClick={onTriggerImportSnapshot}
              className="hidden items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt md:inline-flex"
            >
              <Upload className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
              <span>Import Snapshot</span>
            </button>

            <button
              type="button"
              disabled={!hasAnalysis}
              onClick={onOpenSignOffPreview}
              title={
                hasAnalysis
                  ? "Open Sign-Off Pack preview & PDF export"
                  : "Analyze a request first to generate a Sign-Off Pack"
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt px-2.5 py-1.5 text-xs font-semibold text-cobalt-fg transition-colors hover:bg-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt disabled:opacity-40 sm:px-3"
            >
              <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign-Off Pack</span>
              <span className="sm:hidden">PDF</span>
            </button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-[var(--bg-glass)] backdrop-blur-md">
      <div className="mx-auto grid max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2.5 sm:px-6">
        {/* Left: Mark + Engine Pill */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line bg-surface shadow-sm sm:h-8 sm:w-8">
            <FileSearch className="h-3.5 w-3.5 text-cobalt sm:h-4 sm:w-4" aria-hidden="true" />
          </div>
          <div className="hidden md:block">
            <ModeStatusPill
              mode={mode}
              processingMs={processingMs}
              isLoading={isLoading}
            />
          </div>
        </div>

        {/* Center: Centered BriefReady Wordmark */}
        <div className="flex items-center justify-center px-1">
          <span className="text-center text-sm font-semibold tracking-tight text-ink sm:text-base">
            BriefReady
          </span>
        </div>

        {/* Right: Theme Toggle + Explore Demo + Open Workspace */}
        <div className="flex min-w-0 items-center justify-end gap-1.5 sm:gap-2">
          <ThemeToggle />

          <button
            type="button"
            onClick={() => onNavigateWorkspace(true)}
            className="hidden items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt sm:inline-flex"
          >
            <Sparkles className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
            <span>Explore Demo</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateWorkspace(false)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt px-2.5 py-1.5 text-[11px] font-semibold text-cobalt-fg transition-colors hover:bg-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt sm:px-3 sm:text-xs"
          >
            <span className="whitespace-nowrap">Open Workspace</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Hairline Scroll Progress Bar */}
      <div aria-hidden="true" className="h-[1.5px] w-full bg-subtle">
        <div
          id="showcase-progress-bar"
          className="h-full w-full origin-left scale-x-0 bg-gradient-to-r from-[var(--accent-primary)] via-[var(--emerald-line)] to-[var(--amber-line)]"
        />
      </div>
    </header>
  );
}
