import { preloadWorkspace } from "../../utils/preload";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AgenticDrawBox } from "./AgenticDrawBox";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface HeroSectionProps {
  onExploreDemo: () => void;
  onOpenWorkspace: () => void;
}

export function HeroSection({
  onExploreDemo,
  onOpenWorkspace,
}: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stackRef = useRef<HTMLDivElement | null>(null);
  const card1Ref = useRef<HTMLDivElement | null>(null);
  const card2Ref = useRef<HTMLDivElement | null>(null);
  const card3Ref = useRef<HTMLDivElement | null>(null);

  const rotateXToRef = useRef<((v: number) => void) | null>(null);
  const rotateYToRef = useRef<((v: number) => void) | null>(null);

  const [replayKey, setReplayKey] = useState(0);
  const [buildPhase, setBuildPhase] = useState<"assembling" | "verified">(
    "assembling"
  );
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) {
        setBuildPhase("verified");
      }
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
        () => {
          if (!stackRef.current) return;

          rotateXToRef.current = gsap.quickTo(stackRef.current, "rotateX", {
            duration: 0.45,
            ease: "power2.out",
          });
          rotateYToRef.current = gsap.quickTo(stackRef.current, "rotateY", {
            duration: 0.45,
            ease: "power2.out",
          });

          // Gentle scroll parallax inside Hero without pinning
          gsap.to([card1Ref.current, card2Ref.current, card3Ref.current], {
            y: (i) => -8 - i * 6,
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top top",
              end: "bottom top",
              scrub: 0.6,
              refreshPriority: 3,
              invalidateOnRefresh: true,
            },
          });
        }
      );

      return () => mm.revert();
    },
    { scope: sectionRef }
  );

  const handleReplayBuild = () => {
    if (reducedMotion) return;
    setBuildPhase("assembling");
    setReplayKey((prev) => prev + 1);
  };

  const handleMouseMove = contextSafe(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!rotateXToRef.current || !rotateYToRef.current) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const relX = (event.clientX - rect.left) / rect.width - 0.5;
      const relY = (event.clientY - rect.top) / rect.height - 0.5;
      rotateYToRef.current(relX * 8);
      rotateXToRef.current(-relY * 8);
    }
  );

  const handleMouseLeave = contextSafe(() => {
    rotateXToRef.current?.(0);
    rotateYToRef.current?.(0);
  });

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="scroll-mt-20 border-b border-line bg-canvas pb-12 pt-8 sm:pb-16 sm:pt-11"
    >
      <div className="relative mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Eyebrow */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="badge-emerald inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] font-medium tracking-wider">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            EVIDENCE-BACKED SCOPE WORKBENCH · ZERO LOGIN
          </span>
          <span className="hidden font-mono text-[11px] text-muted md:inline">
            Gemini Interactions API (store=False) + Stage 3 Quote Verifier
          </span>
        </div>

        {/* Target 1: Display Wordmark drawn by @Brief-Architect */}
        <div className="mt-4 border-b border-line pb-5 sm:mt-6 sm:pb-7">
          <AgenticDrawBox
            agentName="@Brief-Architect"
            color="cobalt"
            tagLabel="hero.wordmark"
            mode="text"
            trigger="timeline"
            delay={0.05}
            duration={0.85}
            replayKey={replayKey}
          >
            <div
              aria-hidden="true"
              className="font-display-briefready select-none font-bold uppercase text-ink"
            >
              BRIEFREADY
            </div>
          </AgenticDrawBox>
        </div>

        {/* 3-Column Desktop Editorial Grid */}
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.02fr_1.18fr_0.9fr] lg:items-center">
          {/* Target 2: Left Column — Thesis + Non-Blocking CTAs */}
          <div className="space-y-5">
            <AgenticDrawBox
              agentName="@Brief-Architect"
              color="cobalt"
              tagLabel="hero.thesis"
              mode="text"
              trigger="timeline"
              delay={0.42}
              duration={0.9}
              replayKey={replayKey}
            >
              <div className="space-y-4">
                <h1
                  id="landing-heading"
                  tabIndex={-1}
                  className="font-hero-thesis font-semibold text-ink focus:outline-none"
                >
                  Every requirement quoted.
                  <br />
                  Every gap exposed.
                  <br />
                  Every sign-off locked.
                </h1>

                <p className="max-w-lg text-sm leading-relaxed text-muted [text-wrap:pretty] sm:text-base">
                  Paste a messy client email or Slack thread. BriefReady verifies
                  every confirmed deliverable against verbatim text, catches risky
                  contradictions, and locks missing fields to{" "}
                  <code className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">
                    To be confirmed
                  </code>
                  .
                </p>
              </div>
            </AgenticDrawBox>

            {/* CTAs remain immediately visible and interactive from t=0 */}
            <div className="relative z-20 flex flex-wrap items-center gap-3 pt-1">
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
          </div>

          {/* Target 3: Center Column — Evidence Stage dragged by @Pre-Scanner */}
          <AgenticDrawBox
            agentName="@Pre-Scanner"
            color="amber"
            tagLabel="evidence.stage"
            mode="box"
            trigger="timeline"
            delay={0.85}
            duration={0.95}
            replayKey={replayKey}
          >
            <div
              className="hero-iso-stage relative"
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
            >
              <div
                ref={stackRef}
                className="hero-iso-stack surface-card relative overflow-hidden rounded-2xl p-4 sm:p-5"
              >
                {/* Animated vertical scan beam */}
                <div
                  aria-hidden="true"
                  className="hero-scan-beam pointer-events-none absolute inset-x-4 top-0 z-10 h-10 bg-gradient-to-b from-transparent via-[var(--accent-soft-bg)] to-transparent"
                />

                {/* Raw Messy Message Backdrop */}
                <div className="rounded-xl border border-line bg-subtle p-3.5 text-xs leading-relaxed text-ink-2">
                  <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <ScanLine className="h-3 w-3 text-cobalt" aria-hidden="true" />
                      RAW INPUT · MSG 1
                    </span>
                    <span>0–15,000 CHARS</span>
                  </div>
                  <p>
                    &ldquo;Need a{" "}
                    <span className="evidence-amber inline-block rounded px-1 font-medium">
                      modern
                    </span>{" "}
                    client dashboard +{" "}
                    <span className="evidence-emerald inline-block rounded px-1 font-medium">
                      Stripe checkout
                    </span>{" "}
                    live{" "}
                    <span className="evidence-rose inline-block rounded px-1 font-medium">
                      this Friday
                    </span>
                    . Hosting TBD.&rdquo;
                  </p>
                </div>

                {/* 3 Stacked Isometric Agent Cards */}
                <div className="mt-3.5 grid gap-2.5">
                  <div
                    ref={card1Ref}
                    className="rounded-xl border border-[var(--amber-border)] bg-surface p-3 shadow-sm transition-transform lg:translate-x-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[var(--amber-text)]">
                        @Pre-Scanner
                      </span>
                      <span className="badge-amber rounded-full border px-2 py-0.5 font-mono text-[10px]">
                        Vague Span [7:13]
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Flagged &ldquo;modern&rdquo; &amp; &ldquo;this Friday&rdquo;
                      before LLM inference.
                    </p>
                  </div>

                  <div
                    ref={card2Ref}
                    className="rounded-xl border border-[var(--emerald-border)] bg-surface p-3 shadow-sm transition-transform lg:-translate-x-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[var(--emerald-text)]">
                        @Quote-Verifier
                      </span>
                      <span className="badge-emerald inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px]">
                        <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                        Stripe checkout [30:45]
                      </span>
                    </div>
                    <p className="mt-1 flex items-center justify-between text-xs text-muted">
                      <span>Hosting assumption blocked</span>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-ink">
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        To be confirmed
                      </span>
                    </p>
                  </div>

                  <div
                    ref={card3Ref}
                    className="rounded-xl border border-[var(--rose-border)] bg-surface p-3 shadow-sm transition-transform lg:translate-x-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[var(--rose-text)]">
                        @Risk-Auditor
                      </span>
                      <span className="badge-rose inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px]">
                        <ShieldAlert className="h-2.5 w-2.5" aria-hidden="true" />
                        78 / 100 High Risk
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Emits P1 blocker questions + conflict check across Msg 2.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </AgenticDrawBox>

          {/* Right Column: Two Executive Telemetry Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            {/* Target 4: Telemetry Card 1 dragged by @Quote-Verifier */}
            <AgenticDrawBox
              agentName="@Quote-Verifier"
              color="emerald"
              tagLabel="telemetry.verifier"
              mode="box"
              trigger="timeline"
              delay={1.25}
              duration={0.85}
              replayKey={replayKey}
            >
              <div className="surface-card rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                    Anti-Hallucination Verifier
                  </span>
                  <ShieldCheck
                    className="h-4 w-4 text-[var(--emerald-line)]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 text-sm font-semibold text-ink">
                  Verbatim Span Checked
                </p>
                <p className="mt-1 text-xs text-muted">
                  Ungrounded LLM guesses are stripped before entering{" "}
                  <span className="font-mono text-ink">draft_brief</span>.
                </p>

                <div className="mt-3 rounded-lg border border-line bg-subtle p-2.5">
                  <svg
                    viewBox="0 0 220 44"
                    className="h-10 w-full"
                    role="img"
                    aria-label="Quote grounding verification telemetry bars"
                  >
                    <rect
                      x="4"
                      y="22"
                      width="14"
                      height="18"
                      rx="3"
                      fill="var(--emerald-line)"
                      opacity="0.45"
                    />
                    <rect
                      x="24"
                      y="14"
                      width="14"
                      height="26"
                      rx="3"
                      fill="var(--emerald-line)"
                      opacity="0.65"
                    />
                    <rect
                      x="44"
                      y="8"
                      width="14"
                      height="32"
                      rx="3"
                      fill="var(--emerald-line)"
                    />
                    <rect
                      x="64"
                      y="26"
                      width="14"
                      height="14"
                      rx="3"
                      fill="var(--amber-line)"
                      opacity="0.8"
                    />
                    <rect
                      x="84"
                      y="10"
                      width="14"
                      height="30"
                      rx="3"
                      fill="var(--emerald-line)"
                    />
                    <rect
                      x="104"
                      y="18"
                      width="14"
                      height="22"
                      rx="3"
                      fill="var(--rose-line)"
                      opacity="0.85"
                    />
                    <polyline
                      fill="none"
                      stroke="var(--accent-primary)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points="128,32 148,22 168,26 188,12 212,8"
                    />
                    <circle cx="212" cy="8" r="3.5" fill="var(--emerald-line)" />
                  </svg>
                </div>
              </div>
            </AgenticDrawBox>

            {/* Target 5: Telemetry Card 2 dragged by @Risk-Auditor */}
            <AgenticDrawBox
              agentName="@Risk-Auditor"
              color="rose"
              tagLabel="telemetry.risk"
              mode="box"
              trigger="timeline"
              delay={1.65}
              duration={0.95}
              replayKey={replayKey}
              onComplete={() => setBuildPhase("verified")}
            >
              <div className="surface-card rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                    Scope Risk Engine
                  </span>
                  <span className="badge-cobalt rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium">
                    Live Parity
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-ink">
                  6 Dimensions · 5 Templates · Msg 2 Diff
                </p>
                <p className="mt-1 text-xs text-muted">
                  Scores timeline/budget clashes, re-ingests follow-ups, and
                  exports Sign-Off PDFs.
                </p>

                <div className="mt-3 grid grid-cols-3 gap-1.5 text-center font-mono text-[10px]">
                  <div className="rounded-md border border-line bg-subtle px-2 py-1.5">
                    <div className="font-semibold text-ink">6</div>
                    <div className="text-muted">Audit Cats</div>
                  </div>
                  <div className="rounded-md border border-line bg-subtle px-2 py-1.5">
                    <div className="font-semibold text-[var(--emerald-text)]">
                      Msg 2
                    </div>
                    <div className="text-muted">Reply Diff</div>
                  </div>
                  <div className="rounded-md border border-line bg-subtle px-2 py-1.5">
                    <div className="font-semibold text-cobalt">A4 PDF</div>
                    <div className="text-muted">+ .json</div>
                  </div>
                </div>
              </div>
            </AgenticDrawBox>
          </div>
        </div>

        {/* Bottom Agentic Assembly Status + Replay Pill */}
        <div className="mt-8 flex justify-center">
          <div className="inline-flex flex-wrap items-center gap-3 rounded-full border border-line bg-surface px-4 py-1.5 shadow-sm">
            <span className="inline-flex items-center gap-2 font-mono text-[11px] text-ink">
              <span
                className={`h-2 w-2 rounded-full ${
                  buildPhase === "assembling"
                    ? "animate-pulse bg-cobalt"
                    : "bg-[var(--emerald-line)]"
                }`}
              />
              {buildPhase === "assembling"
                ? "Assembling workbench · 4 agents active"
                : "4 agents · verified in 2.6s"}
            </span>

            {!reducedMotion && (
              <>
                <span className="h-3.5 w-px bg-line" aria-hidden="true" />
                <button
                  type="button"
                  onClick={handleReplayBuild}
                  className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-medium text-cobalt transition-colors hover:bg-[var(--accent-soft-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Replay build</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
