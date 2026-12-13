import { preloadWorkspace } from "../../utils/preload";
import { ArrowRight, ExternalLink, FileSearch, ShieldCheck } from "lucide-react";
import { AgenticDrawBox } from "./AgenticDrawBox";

interface ClosingFooterProps {
  onExploreDemo: () => void;
  onOpenWorkspace: () => void;
  onNavigateSection?: (sectionId: string) => void;
}

export function ClosingFooter({
  onExploreDemo,
  onOpenWorkspace,
  onNavigateSection,
}: ClosingFooterProps) {
  return (
    <footer className="overflow-hidden bg-subtle pt-16 sm:pt-24">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Centered Closing CTA */}
        <div className="mx-auto max-w-2xl text-center">
          <AgenticDrawBox
            agentName="@Brief-Architect"
            color="cobalt"
            tagLabel="closing.cta"
            mode="text"
            trigger="scroll"
            duration={0.85}
          >
            <div>
              <h2 className="font-section-title font-semibold text-ink">
                AI audits. You decide.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                Every requirement grounded to an exact quote. Every conflict surfaced
                before code starts. Export clean Sign-Off PDFs in zero-login flow.
              </p>
            </div>
          </AgenticDrawBox>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onExploreDemo}
            onMouseEnter={preloadWorkspace}
            onFocus={preloadWorkspace}
              className="inline-flex items-center gap-2 rounded-xl bg-cobalt px-5 py-2.5 text-sm font-semibold text-cobalt-fg shadow-sm transition-colors hover:bg-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              <span>Explore Demo</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenWorkspace}
            onMouseEnter={preloadWorkspace}
            onFocus={preloadWorkspace}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              <span>Open Workspace</span>
              <ArrowRight className="h-4 w-4 text-muted" aria-hidden="true" />
            </button>
          </div>

          {/* Trust Strip */}
          <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 font-mono text-[11px] text-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--emerald-line)]" aria-hidden="true" />
            <span>Zero Login</span>
            <span aria-hidden="true">·</span>
            <span>LocalStorage</span>
            <span aria-hidden="true">·</span>
            <span>Stateless Gemini API (store=False)</span>
          </div>
        </div>

        {/* Minimal Structured Footer Columns */}
        <div className="mt-16 grid gap-8 border-t border-line py-10 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 font-semibold text-ink">
              <FileSearch className="h-4 w-4 text-cobalt" aria-hidden="true" />
              <span>BriefReady</span>
            </div>
            <p className="max-w-xs leading-relaxed text-muted">
              Anti-hallucination scope auditing, Message 2 diff evolution,
              risk scoring, and Client Sign-Off Pack generation.
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
              Product
            </p>
            <ul className="space-y-1.5 text-ink-2">
              <li>
                <a
                  href="#how-it-works"
                  onClick={(e) => {
                    if (!onNavigateSection) return;
                    e.preventDefault();
                    onNavigateSection("how-it-works");
                  }}
                  className="inline-flex min-h-[24px] items-center hover:text-ink"
                >
                  How It Works
                </a>
              </li>
              <li>
                <a
                  href="#scope-traps"
                  onClick={(e) => {
                    if (!onNavigateSection) return;
                    e.preventDefault();
                    onNavigateSection("scope-traps");
                  }}
                  className="inline-flex min-h-[24px] items-center hover:text-ink"
                >
                  8 Scope Traps
                </a>
              </li>
              <li>
                <a
                  href="#pipeline"
                  onClick={(e) => {
                    if (!onNavigateSection) return;
                    e.preventDefault();
                    onNavigateSection("pipeline");
                  }}
                  className="inline-flex min-h-[24px] items-center hover:text-ink"
                >
                  4-Stage Pipeline
                </a>
              </li>
              <li>
                <a
                  href="#use-cases"
                  onClick={(e) => {
                    if (!onNavigateSection) return;
                    e.preventDefault();
                    onNavigateSection("use-cases");
                  }}
                  className="inline-flex min-h-[24px] items-center hover:text-ink"
                >
                  Project Templates
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
              Architecture
            </p>
            <ul className="space-y-1.5 text-muted">
              <li>Stage 1 Deterministic Pre-Scan</li>
              <li>Stage 2 Gemini JSON Extraction</li>
              <li>Stage 3 Substring Offset Verifier</li>
              <li>Client-Side jsPDF + .briefready.json</li>
            </ul>
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
              Repository &amp; Access
            </p>
            <ul className="space-y-1.5 text-ink-2">
              <li>
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="inline-flex min-h-[24px] items-center hover:text-cobalt"
                >
                  Launch Clean Workspace -&gt;
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onExploreDemo}
                  className="inline-flex min-h-[24px] items-center hover:text-cobalt"
                >
                  Run Preloaded Demo -&gt;
                </button>
              </li>
              <li>
                <a
                  href="https://github.com/BriefReady/BriefReady"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex min-h-[24px] items-center gap-1 hover:text-cobalt"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Full-Width Subtle Monumental Watermark */}
      <div
        aria-hidden="true"
        className="mx-auto max-w-[1440px] select-none overflow-hidden px-4 pb-2 text-center sm:px-6 lg:px-8"
      >
        <div className="font-watermark font-bold uppercase text-ink/[0.04]">
          BRIEFREADY
        </div>
      </div>
    </footer>
  );
}
