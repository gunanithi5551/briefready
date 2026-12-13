import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { useGSAP } from "@gsap/react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  FileCheck2,
  GitCompare,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { PIPELINE_STAGES } from "../../data/landingData";
import { AgenticDrawBox } from "./AgenticDrawBox";

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, useGSAP);

const HEADLINE_WORDS = ["Scan.", "Flag.", "Diff.", "Sign-Off."];

const STAGE_METRICS = [
  { dimensionsVerified: 0, riskScore: 78, riskLabel: "High Risk" },
  { dimensionsVerified: 2, riskScore: 58, riskLabel: "Moderate Risk" },
  { dimensionsVerified: 5, riskScore: 42, riskLabel: "Managed Risk" },
  { dimensionsVerified: 6, riskScore: 24, riskLabel: "Sign-Off Ready" },
];

const CHECKLIST_MILESTONES = [
  { label: "Pre-scan vague terms & exact spans", unlockAt: 0 },
  { label: "Verify verbatim quotes · block guesses", unlockAt: 1 },
  { label: "Merge Msg 2 diff & lock Sign-Off PDF", unlockAt: 2 },
];

export function PipelineShowcase() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const pinTriggerRef = useRef<ScrollTrigger | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const progressBarToRef = useRef<((v: number) => void) | null>(null);
  const bottomBarRef = useRef<HTMLDivElement | null>(null);
  const bottomBarToRef = useRef<((v: number) => void) | null>(null);
  const isProgrammaticScrollRef = useRef(false);
  const activeIndexRef = useRef(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [activeIndex, setActiveIndex] = useState(0);
  activeIndexRef.current = activeIndex;

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
        () => {
          if (progressBarRef.current) {
            gsap.set(progressBarRef.current, { scaleX: 0.14, force3D: true });
            progressBarToRef.current = gsap.quickTo(
              progressBarRef.current,
              "scaleX",
              { duration: 0.18, ease: "power2.out", force3D: true }
            );
          }
          if (bottomBarRef.current) {
            gsap.set(bottomBarRef.current, { scaleX: 0.25, force3D: true });
            bottomBarToRef.current = gsap.quickTo(
              bottomBarRef.current,
              "scaleX",
              { duration: 0.18, ease: "power2.out", force3D: true }
            );
          }

          const st = ScrollTrigger.create({
            id: "pipeline-pin",
            trigger: sectionRef.current,
            start: "top 64px",
            end: "+=2000",
            pin: true,
            scrub: 0.6,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            refreshPriority: 1,
            onUpdate: (self) => {
              if (!self.isActive) return;
              const clampedP = Math.max(0, Math.min(1, self.progress));
              progressBarToRef.current?.(Math.max(0.14, clampedP));
              bottomBarToRef.current?.(Math.max(0.25, clampedP));

              if (isProgrammaticScrollRef.current) return;
              const nextIdx = Math.min(
                PIPELINE_STAGES.length - 1,
                Math.max(0, Math.floor(self.progress * PIPELINE_STAGES.length))
              );
              if (nextIdx !== activeIndexRef.current) {
                setActiveIndex(nextIdx);
              }
            },
          });

          pinTriggerRef.current = st;
        }
      );

      return () => {
        progressBarToRef.current = null;
        bottomBarToRef.current = null;
        pinTriggerRef.current = null;
        mm.revert();
      };
    },
    { scope: sectionRef }
  );

  const stage = PIPELINE_STAGES[activeIndex] ?? PIPELINE_STAGES[0];
  const metric = STAGE_METRICS[activeIndex] ?? STAGE_METRICS[0];

  const handleSelectStage = contextSafe((idx: number) => {
    const clamped =
      ((idx % PIPELINE_STAGES.length) + PIPELINE_STAGES.length) %
      PIPELINE_STAGES.length;
    setActiveIndex(clamped);

    const discreteScale = Math.max(0.14, (clamped + 1) / PIPELINE_STAGES.length);
    progressBarToRef.current?.(discreteScale);
    bottomBarToRef.current?.((clamped + 1) / PIPELINE_STAGES.length);

    const st = pinTriggerRef.current;
    if (st && st.isActive) {
      const targetProgress = (clamped + 0.35) / PIPELINE_STAGES.length;
      const targetY = st.start + targetProgress * (st.end - st.start);
      isProgrammaticScrollRef.current = true;
      gsap.to(window, {
        duration: 0.45,
        scrollTo: { y: targetY, autoKill: true },
        ease: "power2.out",
        overwrite: "auto",
        onComplete: () => {
          isProgrammaticScrollRef.current = false;
        },
        onInterrupt: () => {
          isProgrammaticScrollRef.current = false;
        },
      });
    }
  });

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let next = idx;
    if (event.key === "ArrowRight") {
      next = (idx + 1) % PIPELINE_STAGES.length;
    } else if (event.key === "ArrowLeft") {
      next = (idx - 1 + PIPELINE_STAGES.length) % PIPELINE_STAGES.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = PIPELINE_STAGES.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    handleSelectStage(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <section
      id="pipeline"
      ref={sectionRef}
      aria-labelledby="pipeline-heading"
      className="scroll-mt-16 border-b border-line bg-subtle py-12 lg:flex lg:min-h-[calc(100svh-4rem)] lg:flex-col lg:justify-between lg:pb-12 lg:pt-8"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Centered Dynamic Headline */}
        <div className="mx-auto max-w-3xl text-center">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-cobalt">
            4-Stage Pinned Verification Studio
          </span>
          <AgenticDrawBox
            agentName="@Quote-Verifier"
            color="emerald"
            tagLabel="pipeline.stage"
            mode="text"
            trigger="scroll"
            className="mt-2"
          >
            <div>
              <h2
                id="pipeline-heading"
                className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[clamp(1.9rem,4vw,3.3rem)] font-bold tracking-tight"
              >
                {HEADLINE_WORDS.map((word, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={word}
                      type="button"
                      onClick={() => handleSelectStage(idx)}
                      className={`transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt ${
                        isCurrent
                          ? "text-cobalt underline decoration-cobalt/40 decoration-2 underline-offset-8"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-muted sm:text-sm">
                {stage.stageSummary}
              </p>
            </div>
          </AgenticDrawBox>
        </div>

        {/* Brandora 3-Column Open Studio Stage */}
        <div className="grid items-center gap-6 lg:grid-cols-[0.82fr_1.34fr_0.94fr]">
          {/* Left Column: Open Editorial Telemetry (Unboxed) */}
          <div className="space-y-5 lg:pr-2">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">
                Verified Dimensions
              </p>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="font-mono text-4xl font-bold tracking-tight text-ink tabular-nums sm:text-5xl">
                  {metric.dimensionsVerified}
                  <span className="text-muted"> / 6</span>
                </span>
                <span className="font-mono text-xs font-medium text-[var(--emerald-text)]">
                  Dimensions Checked
                </span>
              </div>
              <div className="mt-2.5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-elevated">
                <div
                  ref={progressBarRef}
                  className="h-full w-full origin-left rounded-full bg-cobalt will-change-transform"
                  style={{
                    transform: `scaleX(${Math.max(0.14, metric.dimensionsVerified / 6)})`,
                  }}
                />
              </div>
            </div>

            <div className="border-t border-line pt-4">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">
                Dynamic Risk Index
              </p>
              <div className="mt-1 flex items-center gap-2.5">
                <span className="font-mono text-2xl font-bold text-ink tabular-nums">
                  {metric.riskScore}
                  <span className="text-xs font-normal text-muted"> / 100</span>
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${
                    metric.riskScore >= 70
                      ? "badge-rose"
                      : metric.riskScore >= 40
                      ? "badge-amber"
                      : "badge-emerald"
                  }`}
                >
                  {metric.riskLabel}
                </span>
              </div>
            </div>

            {/* 3 Progressive Check-off Rows */}
            <ul className="space-y-2 border-t border-line pt-4">
              {CHECKLIST_MILESTONES.map((item) => {
                const done = activeIndex >= item.unlockAt;
                return (
                  <li
                    key={item.label}
                    className={`flex items-center gap-2.5 text-xs transition-opacity duration-300 ${
                      done ? "text-ink opacity-100" : "text-muted"
                    }`}
                  >
                    {done ? (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-[var(--emerald-line)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="h-4 w-4 shrink-0 text-muted"
                        aria-hidden="true"
                      />
                    )}
                    <span className="font-medium">{item.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Centerpiece: 3D Perspective Orbital Ring + Morphing Audit Card */}
          <div className="relative flex flex-col items-center justify-center py-4">
            {/* Angled CSS 3D Orbital Verification Ring Platform */}
            <div
              aria-hidden="true"
              className="orbital-ring-stage pointer-events-none absolute inset-x-0 bottom-0 flex justify-center"
            >
              <div className="orbital-ring-tilt relative flex h-56 w-[420px] max-w-full items-center justify-center">
                <div
                  className="h-48 w-96 rounded-full border border-cobalt/35"
                  style={{
                    background:
                      "radial-gradient(ellipse at center, var(--accent-soft-bg) 0%, transparent 72%)",
                  }}
                />
                <svg
                  viewBox="0 0 320 320"
                  className="orbital-arc-spin absolute h-64 w-64 text-cobalt/50"
                >
                  <circle
                    cx="160"
                    cy="160"
                    r="142"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeDasharray="10 8"
                  />
                  <circle
                    cx="160"
                    cy="160"
                    r="116"
                    fill="none"
                    stroke="var(--emerald-line)"
                    strokeWidth="1"
                    strokeDasharray="4 10"
                    opacity="0.7"
                  />
                </svg>
              </div>
            </div>

            {/* Floating Active Stage Card */}
            <div
              key={stage.id}
              className="trap-card-enter surface-card relative z-10 w-full rounded-2xl p-5 shadow-lg"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  {activeIndex === 0 && (
                    <ScanLine className="h-4 w-4 text-[var(--amber-line)]" aria-hidden="true" />
                  )}
                  {activeIndex === 1 && (
                    <ShieldCheck className="h-4 w-4 text-[var(--emerald-line)]" aria-hidden="true" />
                  )}
                  {activeIndex === 2 && (
                    <GitCompare className="h-4 w-4 text-cobalt" aria-hidden="true" />
                  )}
                  {activeIndex === 3 && (
                    <FileCheck2 className="h-4 w-4 text-[var(--emerald-line)]" aria-hidden="true" />
                  )}
                  <h3 className="text-sm font-semibold text-ink sm:text-base">
                    {stage.stageTitle}
                  </h3>
                </div>

                <span className="badge-emerald inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px]">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Stage {stage.stepNum}
                </span>
              </div>

              {/* Stage-specific Visual Micro-Card */}
              <div className="mt-4 rounded-xl border border-line bg-subtle p-4">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted">
                  <span>
                    {activeIndex === 0 && "Deterministic Regex + Vague Tokens"}
                    {activeIndex === 1 && "100% Span Matched · Guard Active"}
                    {activeIndex === 2 && "Message 1 vs Message 2 Evolution"}
                    {activeIndex === 3 && "A4 Client Sign-Off Pack Ready"}
                  </span>
                  <span className="text-cobalt">LIVE SNAPSHOT</span>
                </div>

                <p className="mt-2 font-mono text-xs leading-relaxed text-ink sm:text-[13px]">
                  {stage.previewQuote}
                </p>

                {activeIndex === 1 && (
                  <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[var(--rose-border)] bg-[var(--rose-bg)] px-2.5 py-1.5 font-mono text-[10px] text-[var(--rose-text)]">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Blocked unquoted guess -&gt; locked to &ldquo;To be confirmed&rdquo;
                  </div>
                )}

                {activeIndex === 2 && (
                  <div className="mt-2.5 grid gap-2 font-mono text-[10px] sm:grid-cols-2">
                    <div className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-muted">
                      Before: <span className="text-ink">To be confirmed</span>
                    </div>
                    <div className="rounded-lg border border-[var(--emerald-border)] bg-[var(--emerald-bg)] px-2.5 py-1.5 text-[var(--emerald-text)]">
                      After: Confirmed · Msg 2
                    </div>
                  </div>
                )}

                {activeIndex === 3 && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-[10px] text-ink-2">
                    <span>Client Sign-Off Line + Scope Lock</span>
                    <span className="text-cobalt">briefready-signoff.pdf</span>
                  </div>
                )}
              </div>

              <div className="mt-3.5 flex flex-wrap gap-2">
                {stage.previewBadges.map((badge) => {
                  const cls =
                    badge.variant === "emerald"
                      ? "badge-emerald"
                      : badge.variant === "rose"
                      ? "badge-rose"
                      : badge.variant === "cobalt"
                      ? "badge-cobalt"
                      : "badge-amber";
                  return (
                    <span
                      key={badge.text}
                      className={`${cls} rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium`}
                    >
                      {badge.text}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Verifier Chip + Dark-Glass AUDIT ACTIVITY Log */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2 font-mono text-[10px]">
              <span className="font-semibold text-ink">
                {stage.label.toUpperCase()} AGENT
              </span>
              <span className="text-cobalt">
                gemini-3.5-flash-lite · store=False
              </span>
            </div>

            <div className="pipeline-terminal flex flex-col justify-between rounded-2xl p-4 shadow-lg sm:p-5">
              <div>
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-200">
                    <Terminal className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    AUDIT ACTIVITY
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Step {stage.stepNum}
                  </span>
                </div>

                <ul className="mt-3 space-y-2 font-mono text-[11px] leading-relaxed">
                  {stage.logs.map((entry, idx) => (
                    <li
                      key={`${stage.id}-${idx}`}
                      className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2"
                    >
                      <span
                        className={`mr-2 font-semibold ${
                          entry.level === "ok"
                            ? "text-emerald-400"
                            : entry.level === "warn"
                            ? "text-amber-300"
                            : "text-blue-300"
                        }`}
                      >
                        [{entry.tag}]
                      </span>
                      <span className="text-zinc-200">{entry.message}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-3.5 border-t border-white/10 pt-2.5 font-mono text-[10px] text-zinc-400">
                POST /api/analyze · POST /api/analyze/reply · Parity active
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Scrubber Bar */}
        <div className="space-y-3 border-t border-line pt-3">
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-elevated">
            <div
              ref={bottomBarRef}
              className="h-full w-full origin-left bg-cobalt will-change-transform"
              style={{
                transform: `scaleX(${(activeIndex + 1) / PIPELINE_STAGES.length})`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 font-mono text-[11px]">
            <span className="font-semibold text-ink tabular-nums">
              STAGE {String(activeIndex + 1).padStart(2, "0")} / 04
            </span>
            <span className="hidden text-muted sm:inline">
              · SCROLL TO SCRUB
            </span>
          </div>

          {/* Clickable Stage Pills */}
          <div
            role="tablist"
            aria-label="Four-stage verification pipeline"
            className="flex flex-wrap items-center gap-1.5"
          >
            {PIPELINE_STAGES.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => handleSelectStage(idx)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt ${
                    selected
                      ? "border-transparent bg-cobalt text-cobalt-fg shadow-sm"
                      : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"
                  }`}
                >
                  <span className={selected ? "opacity-90" : "text-ink-2"}>{item.stepNum}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous pipeline stage"
              onClick={() => handleSelectStage(activeIndex - 1)}
              className="rounded-lg border border-line bg-surface p-1.5 text-ink-2 transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next pipeline stage"
              onClick={() => handleSelectStage(activeIndex + 1)}
              className="rounded-lg border border-line bg-surface p-1.5 text-ink-2 transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
