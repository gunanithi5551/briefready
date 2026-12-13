import { preloadWorkspace } from "../../utils/preload";
import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowRight, CheckCircle2, Layers } from "lucide-react";
import {
  AUDIT_TRAIL_STEPS,
  USE_CASE_TEMPLATES,
} from "../../data/landingData";
import type { ProjectType } from "../../types/briefready";
import { AgenticDrawBox, type AgenticColor } from "./AgenticDrawBox";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const STEP_AGENTS: Array<{ agent: string; color: AgenticColor }> = [
  { agent: "@Pre-Scanner", color: "amber" },
  { agent: "@Quote-Verifier", color: "emerald" },
  { agent: "@Risk-Auditor", color: "rose" },
  { agent: "@Brief-Architect", color: "cobalt" },
];

interface UseCasesAndTrailProps {
  onAuditUseCase: (projectType: ProjectType) => void;
}

export function UseCasesAndTrail({ onAuditUseCase }: UseCasesAndTrailProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const trailRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const lineBarRef = useRef<HTMLDivElement | null>(null);
  const travelDotRef = useRef<HTMLDivElement | null>(null);

  const [reachedCount, setReachedCount] = useState(0);
  const reachedRef = useRef(0);

  useGSAP(
    () => {
      const lineBar = lineBarRef.current;
      const trail = trailRef.current;
      const rail = railRef.current;
      const dot = travelDotRef.current;
      if (!lineBar || !trail || !rail || !dot) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(lineBar, { scaleY: 0, force3D: true });
        gsap.set(dot, { y: 0, opacity: 0.95, force3D: true });

        const drawTl = gsap.timeline({
          scrollTrigger: {
            trigger: rail,
            start: "top 74%",
            end: "bottom 64%",
            scrub: 0.4,
            refreshPriority: 0,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const stepIdx =
                self.progress <= 0.02
                  ? 0
                  : Math.min(
                      AUDIT_TRAIL_STEPS.length,
                      Math.ceil(self.progress * AUDIT_TRAIL_STEPS.length)
                    );
              if (stepIdx !== reachedRef.current) {
                reachedRef.current = stepIdx;
                setReachedCount(stepIdx);
              }
            },
          },
        });

        drawTl
          .to(lineBar, { scaleY: 1, ease: "none", force3D: true }, 0)
          .to(
            dot,
            {
              y: () => Math.max(0, rail.clientHeight - 48),
              ease: "none",
              force3D: true,
            },
            0
          );

        const steps = Array.from(
          trail.querySelectorAll<HTMLElement>(".trail-step")
        );
        steps.forEach((stepEl, idx) => {
          const isLeft = idx % 2 === 0;
          gsap.from(stepEl, {
            opacity: 0,
            x: isLeft ? -18 : 18,
            y: 12,
            duration: 0.48,
            ease: "power2.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: stepEl,
              start: "top 86%",
              once: true,
              refreshPriority: 0,
              invalidateOnRefresh: true,
            },
          });
        });

        const profileCards = Array.from(
          sectionRef.current?.querySelectorAll<HTMLElement>(".profile-card") ?? []
        );
        if (profileCards.length > 0) {
          gsap.from(profileCards, {
            opacity: 0,
            y: 16,
            duration: 0.45,
            stagger: 0.08,
            ease: "power2.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: profileCards[0],
              start: "top 86%",
              once: true,
              refreshPriority: 0,
              invalidateOnRefresh: true,
            },
          });
        }
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(lineBar, { scaleY: 1, force3D: true });
        gsap.set(dot, {
          y: Math.max(0, rail.clientHeight - 48),
          opacity: 1,
          force3D: true,
        });
        gsap.set(trail.querySelectorAll(".trail-step"), {
          opacity: 1,
          x: 0,
          y: 0,
        });
        gsap.set(
          sectionRef.current?.querySelectorAll<HTMLElement>(".profile-card") ?? [],
          { opacity: 1, y: 0 }
        );
        setReachedCount(AUDIT_TRAIL_STEPS.length);
      });

      return () => mm.revert();
    },
    { scope: sectionRef }
  );

  return (
    <section
      id="use-cases"
      ref={sectionRef}
      aria-labelledby="use-cases-heading"
      className="scroll-mt-20 border-b border-line bg-canvas pb-16 pt-16 sm:pb-24 sm:pt-24"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Top Part: 5 Project-Type Templates */}
        <div className="max-w-2xl">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cobalt">
            5 Domain Audit Profiles
          </span>
          <AgenticDrawBox
            agentName="@Pre-Scanner"
            color="amber"
            tagLabel="profiles.title"
            mode="text"
            trigger="scroll"
            duration={0.85}
            className="mt-2"
          >
            <div>
              <h2
                id="use-cases-heading"
                className="font-section-title font-semibold text-ink"
              >
                Blind spots tuned to the work you actually ship.
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-muted sm:text-sm">
                Pick a template to inject domain-specific risk weights and missing
                deliverable checks straight into both Gemini extraction and deterministic fallback.
              </p>
            </div>
          </AgenticDrawBox>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {USE_CASE_TEMPLATES.map((tpl) => (
            <article
              key={tpl.slug}
              className="profile-card surface-card flex flex-col justify-between rounded-2xl p-5 transition-colors hover:border-line-strong"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Layers className="h-4 w-4 text-cobalt" aria-hidden="true" />
                    {tpl.label}
                  </span>
                  <span className="rounded border border-line bg-subtle px-2 py-0.5 font-mono text-[10px] text-muted">
                    {tpl.slug}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {tpl.tagline}
                </p>

                <ul className="mt-3.5 space-y-1.5">
                  {tpl.blindSpotsCaught.map((spot) => (
                    <li
                      key={spot}
                      className="flex items-center gap-2 text-xs text-ink-2"
                    >
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-[var(--emerald-line)]"
                        aria-hidden="true"
                      />
                      <span>{spot}</span>
                    </li>
                  ))}
                </ul>

                <p className="mt-3 rounded-lg border border-line bg-subtle px-3 py-2 text-[11px] leading-relaxed text-muted">
                  <strong className="text-ink">Catches:</strong> {tpl.typicalTrap}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onAuditUseCase(tpl.slug)}
            onMouseEnter={preloadWorkspace}
            onFocus={preloadWorkspace}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cobalt transition-colors hover:text-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <span>Audit this type</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>

        {/* Bottom Part: Alternating Scroll-Drawn Vertical Workflow Timeline */}
        <div
          ref={trailRef}
          className="mt-16 border-t border-line pt-14 sm:mt-20 sm:pt-16"
        >
          <div className="mx-auto max-w-2xl text-center">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cobalt">
              End-to-End Audit Trail
            </span>
            <AgenticDrawBox
              agentName="@Brief-Architect"
              color="cobalt"
              tagLabel="trail.heading"
              mode="text"
              trigger="scroll"
              duration={0.85}
              className="mt-2"
            >
              <h3 className="text-xl font-semibold tracking-tight text-ink sm:text-3xl">
                From Chaotic Thread to Locked Sign-Off
              </h3>
            </AgenticDrawBox>
            <p className="mt-2 text-xs leading-relaxed text-muted sm:text-sm">
              Every decision leaves a verbatim quote trail, risk delta, and
              portable audit snapshot.
            </p>
          </div>

          <div ref={railRef} className="relative mx-auto mt-12 max-w-5xl">
            {/* Scroll-drawn Center GPU Vertical Spine (Left on mobile, Center on md+) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-6 left-4 top-6 w-6 -translate-x-1/2 md:left-1/2"
            >
              {/* Static Background Rail */}
              <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 rounded-full bg-line" />

              {/* GPU-Composited Cobalt Fill Bar */}
              <div
                ref={lineBarRef}
                className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 origin-top rounded-full bg-cobalt will-change-transform"
              />

              {/* Glowing Traveling Progress Node */}
              <div
                ref={travelDotRef}
                className="absolute left-1/2 top-0 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-cobalt-fg bg-cobalt will-change-transform"
              />
            </div>

            {/* Alternating Left / Right Timeline Milestones */}
            <div className="space-y-8 sm:space-y-10">
              {AUDIT_TRAIL_STEPS.map((step, idx) => {
                const isLeft = idx % 2 === 0;
                const isReached = idx < reachedCount;

                return (
                  <div
                    key={step.num}
                    className="relative grid grid-cols-1 items-start md:grid-cols-2 md:gap-16"
                  >
                    {/* Milestone Node Circle on Spine */}
                    <div
                      aria-hidden="true"
                      className={`absolute left-4 top-6 z-10 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full border font-mono text-[11px] font-bold transition-colors duration-200 md:left-1/2 ${
                        isReached
                          ? "border-cobalt bg-cobalt text-cobalt-fg shadow-[0_0_14px_var(--accent-soft-bg)]"
                          : "border-line-strong bg-surface text-muted"
                      }`}
                    >
                      {step.num}
                    </div>

                    {/* Alternating Card Placement */}
                    <div
                      className={`trail-step pl-12 md:pl-0 ${
                        isLeft
                          ? "md:col-start-1 md:pr-4 md:text-right"
                          : "md:col-start-2 md:pl-4 md:text-left"
                      }`}
                    >
                      <article className="surface-card rounded-2xl p-5 transition-colors hover:border-line-strong">
                        <div
                          className={`flex flex-wrap items-center gap-2 ${
                            isLeft ? "md:flex-row-reverse" : ""
                          } justify-between`}
                        >
                          <span className="badge-cobalt rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold">
                            Step {step.num}
                          </span>
                          <span className="font-mono text-[11px] text-muted">
                            {step.subtitle}
                          </span>
                        </div>
                        <AgenticDrawBox
                          agentName={STEP_AGENTS[idx]?.agent ?? "@Brief-Architect"}
                          color={STEP_AGENTS[idx]?.color ?? "cobalt"}
                          tagLabel={`trail.step_${step.num}`}
                          mode="text"
                          trigger="scroll"
                          duration={0.65}
                          className="mt-3"
                        >
                          <h4 className="text-base font-semibold text-ink sm:text-lg">
                            {step.title}
                          </h4>
                        </AgenticDrawBox>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">
                          {step.detail}
                        </p>
                      </article>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
