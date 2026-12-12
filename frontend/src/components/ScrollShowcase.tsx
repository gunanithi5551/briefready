import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitCompareArrows,
  Lock,
  MousePointer2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface ScrollShowcaseProps {
  onExploreDemo: () => void;
  onOpenWorkspace: () => void;
}

export function ScrollShowcase({
  onExploreDemo,
  onOpenWorkspace,
}: ScrollShowcaseProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const beat1Ref = useRef<HTMLDivElement | null>(null);
  const beat2Ref = useRef<HTMLDivElement | null>(null);
  const beat3Ref = useRef<HTMLDivElement | null>(null);

  const cursorPreRef = useRef<HTMLDivElement | null>(null);
  const cursorVerifyRef = useRef<HTMLDivElement | null>(null);
  const cursorRiskRef = useRef<HTMLDivElement | null>(null);

  const [activeBeat, setActiveBeat] = useState<1 | 2 | 3>(1);

  useGSAP(
    () => {
      const container = containerRef.current;
      const stage = stageRef.current;
      const beat1 = beat1Ref.current;
      const beat2 = beat2Ref.current;
      const beat3 = beat3Ref.current;
      if (!container || !stage || !beat1 || !beat2 || !beat3) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const progressBar = document.getElementById("showcase-progress-bar");
        const quotes = container.querySelectorAll(".showcase-quote");
        const vaguePills = container.querySelectorAll(".showcase-vague");
        const tbcLocks = container.querySelectorAll(".showcase-lock");

        gsap.set(beat1, { autoAlpha: 1, y: 0 });
        gsap.set(beat2, { autoAlpha: 0, y: 24 });
        gsap.set(beat3, {
          autoAlpha: 0,
          scale: 0.96,
          clipPath: "inset(10% 8% 12% 8% round 20px)",
        });

        // Keep text readable from t=0 using theme CSS variables
        gsap.set(quotes, {
          autoAlpha: 1,
          backgroundColor: "transparent",
        });
        gsap.set(vaguePills, {
          autoAlpha: 1,
          backgroundColor: "transparent",
          borderColor: "transparent",
        });
        gsap.set(tbcLocks, { autoAlpha: 0.6, x: 6 });
        gsap.set(cursorPreRef.current, { x: 0, y: 0, autoAlpha: 1 });
        gsap.set(cursorVerifyRef.current, { x: -16, y: 4, autoAlpha: 0.35 });
        gsap.set(cursorRiskRef.current, { x: -24, y: 4, autoAlpha: 0.35 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: container,
            start: "top top",
            end: "+=190%",
            pin: stage,
            pinSpacing: true,
            scrub: 0.55,
            invalidateOnRefresh: true,
            anticipatePin: 1,
            onUpdate: (self) => {
              const p = self.progress;
              if (progressBar) {
                gsap.set(progressBar, { scaleX: p });
              }
              if (p < 0.43) {
                setActiveBeat(1);
              } else if (p < 0.75) {
                setActiveBeat(2);
              } else {
                setActiveBeat(3);
              }
            },
            onLeave: () => {
              if (progressBar) gsap.set(progressBar, { scaleX: 1 });
            },
          },
        });

        tl.to(
          cursorPreRef.current,
          { x: 24, y: -4, autoAlpha: 1, duration: 0.14, ease: "power2.out" },
          0.02
        )
          .to(
            vaguePills,
            {
              backgroundColor: "var(--amber-bg)",
              borderColor: "var(--amber-border)",
              color: "var(--amber-text)",
              stagger: 0.03,
              duration: 0.12,
              ease: "power2.out",
            },
            0.05
          )
          .to(
            cursorVerifyRef.current,
            { x: 20, y: -4, autoAlpha: 1, duration: 0.14, ease: "power2.out" },
            0.11
          )
          .to(
            quotes,
            {
              backgroundColor: "var(--emerald-bg)",
              color: "var(--emerald-text)",
              stagger: 0.03,
              duration: 0.12,
              ease: "power2.out",
            },
            0.14
          )
          .to(
            cursorRiskRef.current,
            { x: 16, y: -4, autoAlpha: 1, duration: 0.14, ease: "power2.out" },
            0.2
          )
          .to(
            tbcLocks,
            { autoAlpha: 1, x: 0, stagger: 0.03, duration: 0.12, ease: "power2.out" },
            0.23
          )
          .to(
            beat1,
            { autoAlpha: 0, y: -20, duration: 0.09, ease: "power2.in" },
            0.41
          )
          .to(
            beat2,
            { autoAlpha: 1, y: 0, duration: 0.1, ease: "power2.out" },
            0.47
          )
          .to(
            beat2,
            { autoAlpha: 0, y: -18, duration: 0.09, ease: "power2.in" },
            0.73
          )
          .to(
            beat3,
            {
              autoAlpha: 1,
              scale: 1,
              clipPath: "inset(0% 0% 0% 0% round 16px)",
              duration: 0.22,
              ease: "power2.out",
            },
            0.78
          );
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        const progressBar = document.getElementById("showcase-progress-bar");
        if (progressBar) gsap.set(progressBar, { scaleX: 1 });
        gsap.set([beat1, beat2, beat3], {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          clearProps: "clipPath",
        });
      });

      return () => mm.revert();
    },
    { scope: containerRef }
  );

  return (
    <section
      id="showcase-top"
      ref={containerRef}
      aria-label="BriefReady Overview Showcase"
      className="relative bg-canvas"
    >
      <div
        ref={stageRef}
        className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-[1440px] flex-col justify-between px-4 pb-6 pt-20 sm:px-6 sm:pb-8 sm:pt-24 lg:px-8"
      >
        {/* Top Hero Intro & Beat Pill Rail */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="badge-emerald inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Anti-Hallucination Scope &amp; Brief Workbench
            </div>
            <h1
              id="landing-heading"
              tabIndex={-1}
              className="mt-3 text-2xl font-semibold tracking-tight text-ink focus:outline-none sm:text-3xl lg:text-4xl"
            >
              Turn messy client threads into evidence-backed briefs.
            </h1>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-muted sm:text-sm">
              Every confirmed requirement is verified verbatim against original text.
              Unresolved gaps lock transparently to{" "}
              <code className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
                To be confirmed
              </code>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-surface p-1 shadow-sm"
              aria-label="Showcase progress stages"
            >
              {[
                { num: 1 as const, label: "01 Agentic Build" },
                { num: 2 as const, label: "02 Msg 2 & Risk" },
                { num: 3 as const, label: "03 Workspace Ready" },
              ].map((b) => (
                <span
                  key={b.num}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    activeBeat === b.num
                      ? "badge-cobalt border"
                      : "text-muted"
                  }`}
                >
                  {b.label}
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={onExploreDemo}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt px-3 py-1.5 text-xs font-semibold text-cobalt-fg transition-colors hover:bg-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              Explore Demo
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Center Pinned Editorial Stage */}
        <div className="my-5 grid flex-1 items-center">
          {/* BEAT 1 — Agentic Build */}
          <div
            ref={beat1Ref}
            className="surface-card col-start-1 row-start-1 grid gap-4 rounded-2xl p-4 sm:p-6 lg:grid-cols-[1.25fr_0.95fr] motion-reduce:static motion-reduce:mb-4"
          >
            <div className="relative overflow-hidden rounded-xl border border-line bg-subtle p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between text-[11px] text-muted">
                <span className="font-mono uppercase tracking-wider">
                  Beat 01 · Client Request Evidence Scan
                </span>
                <span className="font-mono text-[var(--emerald-text)]">
                  Stage 1 -&gt; Stage 3
                </span>
              </div>

              <div className="relative space-y-2.5 text-sm leading-relaxed text-ink sm:text-base">
                <p>
                  &ldquo;Need a{" "}
                  <span className="showcase-vague inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-medium">
                    modern
                  </span>{" "}
                  SaaS website{" "}
                  <span className="showcase-vague inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-medium">
                    ASAP
                  </span>{" "}
                  &mdash;{" "}
                  <span className="showcase-quote inline-block origin-left rounded px-1 underline decoration-[var(--emerald-line)] decoration-2 underline-offset-4">
                    user dashboard
                  </span>
                  ,{" "}
                  <span className="showcase-quote inline-block origin-left rounded px-1 underline decoration-[var(--emerald-line)] decoration-2 underline-offset-4">
                    Stripe checkout
                  </span>
                  , and{" "}
                  <span className="showcase-vague inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-medium">
                    clean
                  </span>{" "}
                  <span className="showcase-quote inline-block origin-left rounded px-1 underline decoration-[var(--emerald-line)] decoration-2 underline-offset-4">
                    admin panel
                  </span>
                  .
                </p>
                <p>Hosting and launch date still flexible — let me know!&rdquo;</p>

                {/* Dedicated Agent Cursor Rail */}
                <div
                  aria-hidden="true"
                  className="mt-4 hidden flex-wrap items-center gap-3 border-t border-line pt-3 sm:flex motion-reduce:hidden"
                >
                  <div
                    ref={cursorPreRef}
                    className="badge-amber inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium shadow-sm"
                  >
                    <MousePointer2 className="h-3 w-3" />
                    @Pre-Scanner
                  </div>
                  <div
                    ref={cursorVerifyRef}
                    className="badge-emerald inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium shadow-sm"
                  >
                    <MousePointer2 className="h-3 w-3" />
                    @Quote-Verifier
                  </div>
                  <div
                    ref={cursorRiskRef}
                    className="badge-rose inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium shadow-sm"
                  >
                    <MousePointer2 className="h-3 w-3" />
                    @Risk-Auditor
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-elevated p-4 sm:p-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Draft Brief Output (Strict Grounding)
                </p>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="badge-emerald flex items-center justify-between rounded-lg border px-3 py-2">
                    <span>Confirmed Features</span>
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      3 Verbatim Quotes
                    </span>
                  </div>
                  <div className="showcase-lock flex items-center justify-between rounded-lg border border-line bg-surface px-3 py-2">
                    <span className="text-muted">Timeline</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-ink">
                      <Lock className="h-3 w-3 text-muted" aria-hidden="true" />
                      To be confirmed
                    </span>
                  </div>
                  <div className="showcase-lock flex items-center justify-between rounded-lg border border-line bg-surface px-3 py-2">
                    <span className="text-muted">Responsibilities</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-ink">
                      <Lock className="h-3 w-3 text-muted" aria-hidden="true" />
                      To be confirmed
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-muted">
                3 vague terms flagged before kickoff; unverified assumptions blocked.
              </p>
            </div>
          </div>

          {/* BEAT 2 — Round 3 Evolution & Risk Catch */}
          <div
            ref={beat2Ref}
            className="surface-card col-start-1 row-start-1 grid gap-4 rounded-2xl p-4 sm:p-6 lg:grid-cols-2 motion-reduce:static motion-reduce:mb-4"
          >
            <div className="rounded-xl border border-[var(--emerald-border)] bg-subtle p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--emerald-text)]">
                  <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
                  Beat 02 · Client Reply Evolution (Msg 2)
                </span>
                <span className="badge-emerald rounded border px-2 py-0.5 font-mono text-[10px]">
                  Resolved · Msg 2
                </span>
              </div>
              <p className="mt-3 rounded-lg border border-line bg-surface p-3 text-xs leading-relaxed text-ink sm:text-sm">
                &ldquo;Can we go live{" "}
                <span className="evidence-emerald rounded px-1">this Friday</span>{" "}
                for a max budget of{" "}
                <span className="evidence-rose rounded px-1">$1,800</span>
                ?&rdquo;
              </p>
              <div className="mt-3 flex items-center justify-between text-xs text-muted">
                <span>Timeline upgraded:</span>
                <span className="font-mono text-[11px] font-medium text-[var(--emerald-text)]">
                  To be confirmed -&gt; this Friday
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--rose-border)] bg-subtle p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--rose-text)]">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  Scope Contradiction Caught
                </span>
                <span className="badge-rose rounded border px-2 py-0.5 font-mono text-[10px] uppercase">
                  Budget vs Timeline Risk
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-2 sm:text-sm">
                <strong className="text-ink">Web App Profile Alert:</strong>{" "}
                Combining{" "}
                <span className="font-medium text-ink">
                  user dashboard + Stripe + admin panel
                </span>{" "}
                with a <span className="font-medium text-[var(--rose-text)]">$1,800</span>{" "}
                budget and{" "}
                <span className="font-medium text-[var(--rose-text)]">
                  &ldquo;this Friday&rdquo;
                </span>{" "}
                deadline scores{" "}
                <span className="font-mono font-semibold text-[var(--rose-text)]">
                  84 / 100 Critical Risk
                </span>
                .
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-0.5">
                  <ShieldAlert className="h-3 w-3 text-[var(--amber-text)]" aria-hidden="true" />
                  Generates P1 Client Questions + Sign-Off PDF
                </span>
              </div>
            </div>
          </div>

          {/* BEAT 3 — Clip-Path Workspace Reveal */}
          <div
            ref={beat3Ref}
            className="surface-card col-start-1 row-start-1 rounded-2xl border border-[var(--accent-soft-border)] bg-surface p-6 text-center sm:p-8 motion-reduce:static"
          >
            <span className="badge-emerald inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Beat 03 · Dedicated Split-Pane Workspace
            </span>
            <h2 className="mt-3 text-lg font-semibold tracking-tight text-ink sm:text-2xl">
              Zero login. Full-screen evidence workbench.
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-muted sm:text-sm">
              Launch the preloaded interactive demo or open a clean workspace to audit
              your own client thread, compare Message 2 diffs, and export a Client
              Sign-Off Pack PDF or{" "}
              <code className="font-mono text-ink">.briefready.json</code> snapshot.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onExploreDemo}
                className="inline-flex items-center gap-2 rounded-lg bg-cobalt px-4 py-2 text-xs font-semibold text-cobalt-fg transition-colors hover:bg-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                Explore Demo
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-elevated px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                Open Workspace
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Scroll Cue */}
        <div className="flex items-center justify-between border-t border-line pt-3 text-[11px] text-muted">
          <span>Scroll through the 3-beat audit pipeline or launch the workspace</span>
          <span className="hidden font-mono sm:inline">
            Editorial Light · Midnight Dark · Reduced-Motion Safe
          </span>
        </div>
      </div>
    </section>
  );
}
