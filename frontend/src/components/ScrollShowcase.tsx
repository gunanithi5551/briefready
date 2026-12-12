import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  AlertTriangle,
  ArrowDown,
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
  onJumpToWorkbench: () => void;
}

export function ScrollShowcase({ onJumpToWorkbench }: ScrollShowcaseProps) {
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
        gsap.set(quotes, {
          autoAlpha: 1,
          color: "#e4e4e7",
          backgroundColor: "rgba(16, 185, 129, 0)",
        });
        gsap.set(vaguePills, {
          autoAlpha: 1,
          color: "#e4e4e7",
          backgroundColor: "rgba(245, 158, 11, 0)",
          borderColor: "rgba(245, 158, 11, 0)",
        });
        gsap.set(tbcLocks, { autoAlpha: 0.6, x: 6 });
        gsap.set(cursorPreRef.current, { x: 0, y: 0, autoAlpha: 1 });
        gsap.set(cursorVerifyRef.current, { x: -16, y: 4, autoAlpha: 0.25 });
        gsap.set(cursorRiskRef.current, { x: -24, y: 4, autoAlpha: 0.25 });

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

        // Total timeline duration = 1.00 so scroll progress % matches keyframes 1:1
        // Beat 1 (0.00 -> 0.42): Peak annotated view around 35%
        tl.to(
          cursorPreRef.current,
          { x: 24, y: -4, autoAlpha: 1, duration: 0.14, ease: "power2.out" },
          0.02
        )
          .to(
            vaguePills,
            {
              color: "#fde68a",
              backgroundColor: "rgba(245, 158, 11, 0.16)",
              borderColor: "rgba(245, 158, 11, 0.45)",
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
              color: "#a7f3d0",
              backgroundColor: "rgba(16, 185, 129, 0.16)",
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
          // Transition Beat 1 -> Beat 2 (0.41 -> 0.50)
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
          // Hold Beat 2 cleanly through ~70%, then transition to Beat 3 (0.73 -> 1.00)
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
      className="relative border-b border-zinc-800/80 bg-[#09090B]"
    >
      <div
        ref={stageRef}
        className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-[1440px] flex-col justify-between px-4 pb-5 pt-16 sm:px-6 sm:pb-8 sm:pt-20 lg:px-8"
      >
        {/* Top Hero Intro & Beat Pill Rail */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
              <Sparkles className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              Anti-Hallucination Scope &amp; Brief Workbench
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl lg:text-4xl">
              Turn messy client threads into evidence-backed briefs.
            </h1>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
              Every confirmed requirement is verified verbatim against original text.
              Unresolved gaps lock transparently to{" "}
              <code className="rounded border border-zinc-800 bg-[#111113] px-1.5 py-0.5 font-mono text-[11px] text-zinc-200">
                To be confirmed
              </code>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex flex-wrap items-center gap-1.5 rounded-lg border border-zinc-800/90 bg-[#111113] p-1"
              aria-label="Showcase progress stages"
            >
              {[
                { num: 1 as const, label: "01 Agentic Build" },
                { num: 2 as const, label: "02 Msg 2 & Risk" },
                { num: 3 as const, label: "03 Workbench Reveal" },
              ].map((b) => (
                <span
                  key={b.num}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    activeBeat === b.num
                      ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                      : "text-zinc-500"
                  }`}
                >
                  {b.label}
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={onJumpToWorkbench}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#16161A] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              Skip to Live Tool
              <ArrowDown className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Center Pinned Editorial Stage (Grid stack on no-reduce, vertical stack under reduced motion) */}
        <div className="my-5 grid flex-1 items-center">
          {/* BEAT 1 — Agentic Build */}
          <div
            ref={beat1Ref}
            className="col-start-1 row-start-1 grid gap-4 rounded-2xl border border-zinc-800 bg-[#111113] p-4 shadow-2xl sm:p-6 lg:grid-cols-[1.25fr_0.95fr] motion-reduce:static motion-reduce:mb-4"
          >
            <div className="relative overflow-hidden rounded-xl border border-zinc-800/90 bg-[#09090B] p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between text-[11px] text-zinc-500">
                <span className="font-mono uppercase tracking-wider">
                  Beat 01 · Client Request Evidence Scan
                </span>
                <span className="font-mono text-emerald-400/90">Stage 1 -&gt; Stage 3</span>
              </div>

              <div className="relative space-y-2.5 text-sm leading-relaxed text-zinc-200 sm:text-base">
                <p>
                  &ldquo;Need a{" "}
                  <span className="showcase-vague inline-flex items-center rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-xs font-medium text-amber-200">
                    modern
                  </span>{" "}
                  SaaS website{" "}
                  <span className="showcase-vague inline-flex items-center rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-xs font-medium text-amber-200">
                    ASAP
                  </span>{" "}
                  &mdash;{" "}
                  <span className="showcase-quote inline-block origin-left rounded bg-emerald-500/15 px-1 text-emerald-200 underline decoration-emerald-400/80 underline-offset-4">
                    user dashboard
                  </span>
                  ,{" "}
                  <span className="showcase-quote inline-block origin-left rounded bg-emerald-500/15 px-1 text-emerald-200 underline decoration-emerald-400/80 underline-offset-4">
                    Stripe checkout
                  </span>
                  , and{" "}
                  <span className="showcase-vague inline-flex items-center rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-xs font-medium text-amber-200">
                    clean
                  </span>{" "}
                  <span className="showcase-quote inline-block origin-left rounded bg-emerald-500/15 px-1 text-emerald-200 underline decoration-emerald-400/80 underline-offset-4">
                    admin panel
                  </span>
                  .
                </p>
                <p>Hosting and launch date still flexible — let me know!&rdquo;</p>

                {/* Labeled Agent Cursors Track (dedicated lane below copy, hidden under reduced motion) */}
                <div
                  aria-hidden="true"
                  className="mt-4 hidden flex-wrap items-center gap-3 border-t border-zinc-800/70 pt-3 sm:flex motion-reduce:hidden"
                >
                  <div
                    ref={cursorPreRef}
                    className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-zinc-950 px-2.5 py-0.5 text-[10px] font-medium text-amber-200 shadow-lg"
                  >
                    <MousePointer2 className="h-3 w-3 text-amber-400" />
                    @Pre-Scanner
                  </div>
                  <div
                    ref={cursorVerifyRef}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-zinc-950 px-2.5 py-0.5 text-[10px] font-medium text-emerald-200 shadow-lg"
                  >
                    <MousePointer2 className="h-3 w-3 text-emerald-400" />
                    @Quote-Verifier
                  </div>
                  <div
                    ref={cursorRiskRef}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-400/50 bg-zinc-950 px-2.5 py-0.5 text-[10px] font-medium text-rose-200 shadow-lg"
                  >
                    <MousePointer2 className="h-3 w-3 text-rose-400" />
                    @Risk-Auditor
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800/90 bg-[#0D0D10] p-4 sm:p-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Draft Brief Output (Strict Grounding)
                </p>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2">
                    <span className="text-zinc-300">Confirmed Features</span>
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      3 Verbatim Quotes
                    </span>
                  </div>
                  <div className="showcase-lock flex items-center justify-between rounded-lg border border-zinc-800 bg-[#111113] px-3 py-2">
                    <span className="text-zinc-400">Timeline</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-200">
                      <Lock className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                      To be confirmed
                    </span>
                  </div>
                  <div className="showcase-lock flex items-center justify-between rounded-lg border border-zinc-800 bg-[#111113] px-3 py-2">
                    <span className="text-zinc-400">Responsibilities</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-200">
                      <Lock className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                      To be confirmed
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-zinc-500">
                3 vague terms flagged before kickoff; unverified assumptions blocked.
              </p>
            </div>
          </div>

          {/* BEAT 2 — Round 3 Evolution & Risk Catch */}
          <div
            ref={beat2Ref}
            className="col-start-1 row-start-1 grid gap-4 rounded-2xl border border-zinc-800 bg-[#111113] p-4 shadow-2xl sm:p-6 lg:grid-cols-2 motion-reduce:static motion-reduce:mb-4"
          >
            <div className="rounded-xl border border-emerald-500/30 bg-[#09090B] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
                  Beat 02 · Client Reply Evolution (Msg 2)
                </span>
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  Resolved · Msg 2
                </span>
              </div>
              <p className="mt-3 rounded-lg border border-zinc-800 bg-[#111113] p-3 text-xs leading-relaxed text-zinc-200 sm:text-sm">
                &ldquo;Can we go live{" "}
                <span className="rounded bg-emerald-500/15 px-1 text-emerald-200 underline decoration-emerald-400">
                  this Friday
                </span>{" "}
                for a max budget of{" "}
                <span className="rounded bg-rose-500/15 px-1 text-rose-200 underline decoration-rose-400">
                  $1,800
                </span>
                ?&rdquo;
              </p>
              <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
                <span>Timeline upgraded:</span>
                <span className="font-mono text-[11px] text-emerald-300">
                  To be confirmed -&gt; this Friday
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-rose-500/30 bg-[#09090B] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  Scope Contradiction Caught
                </span>
                <span className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] uppercase text-rose-200">
                  Budget vs Timeline Risk
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-zinc-300 sm:text-sm">
                <strong className="text-zinc-100">Web App Profile Alert:</strong>{" "}
                Combining <span className="text-zinc-100">user dashboard + Stripe + admin panel</span> with a{" "}
                <span className="text-rose-200">$1,800</span> budget and{" "}
                <span className="text-rose-200">&ldquo;this Friday&rdquo;</span> deadline scores{" "}
                <span className="font-mono font-semibold text-rose-300">84 / 100 Critical Risk</span>.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#111113] px-2 py-0.5">
                  <ShieldAlert className="h-3 w-3 text-amber-400" aria-hidden="true" />
                  Generates P1 Client Questions + Sign-Off PDF
                </span>
              </div>
            </div>
          </div>

          {/* BEAT 3 — Clip-Path Workbench Reveal */}
          <div
            ref={beat3Ref}
            className="col-start-1 row-start-1 rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-[#111113] via-[#0D0D10] to-[#09090B] p-6 text-center shadow-2xl sm:p-8 motion-reduce:static"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Beat 03 · Ready for Live Audit
            </span>
            <h2 className="mt-3 text-lg font-semibold tracking-tight text-zinc-100 sm:text-2xl">
              Zero login. Full native workbench directly below.
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
              Paste your own client email, load one of 3 realistic samples, merge Message 2 replies,
              inspect project-type risk scores, and export a Client Sign-Off Pack PDF or{" "}
              <code className="font-mono text-zinc-200">.briefready.json</code> snapshot.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onJumpToWorkbench}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                Enter Split-Pane Workbench
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Scroll Cue */}
        <div className="flex items-center justify-between border-t border-zinc-900 pt-3 text-[11px] text-zinc-500">
          <span>Scroll through the 3-beat audit pipeline or jump straight in</span>
          <span className="hidden font-mono sm:inline">
            GSAP ScrollTrigger · Zero WebGL · Reduced-Motion Safe
          </span>
        </div>
      </div>
    </section>
  );
}
