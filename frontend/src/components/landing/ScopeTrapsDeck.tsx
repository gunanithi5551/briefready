import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { useGSAP } from "@gsap/react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Lock,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  SCOPE_TRAPS,
  TRAP_FILTERS,
  type ScopeTrapItem,
  type TrapFilter,
} from "../../data/landingData";
import type { ProjectType } from "../../types/briefready";
import { AgenticDrawBox } from "./AgenticDrawBox";

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, useGSAP);

interface ScopeTrapsDeckProps {
  onAuditUseCase: (projectType: ProjectType) => void;
}

const TRAP_TO_PROJECT_TYPE: Record<string, ProjectType> = {
  "trap-01": "marketing_website",
  "trap-02": "web_app",
  "trap-03": "marketing_website",
  "trap-04": "web_app",
  "trap-05": "marketing_website",
  "trap-06": "internal_tool",
  "trap-07": "design_branding",
  "trap-08": "auto",
};

const CATEGORY_STAGE_LABEL: Record<ScopeTrapItem["category"], string> = {
  "VAGUE TERMS": "Stage 1 Pre-Scan",
  CONTRADICTIONS: "Stage 3 Contradiction Rule",
  "MSG 2 DIFFS": "Msg 2 Reply Diff Engine",
  "BLIND SPOTS": "Stage 3 Quote Verifier",
};

interface FlippableTrapCardProps {
  trap: ScopeTrapItem;
  isFlipped: boolean;
  onToggleFlip: () => void;
  onAuditUseCase: (projectType: ProjectType) => void;
  compact?: boolean;
}

function FlippableTrapCard({
  trap,
  isFlipped,
  onToggleFlip,
  onAuditUseCase,
  compact = false,
}: FlippableTrapCardProps) {
  const spanClass =
    trap.spanVariant === "rose"
      ? "evidence-rose"
      : trap.spanVariant === "emerald"
      ? "evidence-emerald"
      : "evidence-amber";

  const verdictBadgeClass =
    trap.spanVariant === "rose"
      ? "badge-rose"
      : trap.spanVariant === "emerald"
      ? "badge-emerald"
      : "badge-amber";

  const targetType = TRAP_TO_PROJECT_TYPE[trap.id] ?? "auto";

  return (
    <div
      key={trap.id}
      className="trap-3d-stage trap-card-enter w-full"
    >
      <div
        className={`trap-3d-card grid grid-cols-1 ${
          isFlipped ? "is-flipped" : ""
        }`}
      >
        {/* FRONT FACE: The Scope Trap */}
        <div
          aria-hidden={isFlipped}
          ref={(el) => {
            if (el) (el as HTMLElement & { inert: boolean }).inert = isFlipped;
          }}
          onClick={onToggleFlip}
          className={`trap-3d-face surface-card col-start-1 row-start-1 flex cursor-pointer flex-col justify-between rounded-2xl text-left ${
            compact ? "p-4" : "min-h-[340px] p-6"
          } ${isFlipped ? "pointer-events-none" : ""}`}
        >
          <div className="space-y-4">
            {/* Top Row: ID + Category + Flip Cue */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-line bg-subtle px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                  #{trap.num}
                </span>
                <span className="badge-cobalt rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium">
                  {trap.category}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${verdictBadgeClass}`}
                >
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  {trap.verdict}
                </span>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFlip();
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-subtle px-2.5 py-1 font-mono text-[10px] font-medium text-cobalt transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Flip to Verifier Fix -&gt;
              </button>
            </div>

            {/* Title & Risk Reason */}
            <div>
              <h3 className="text-lg font-semibold tracking-tight text-ink sm:text-xl">
                {trap.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">
                {trap.whyDangerous}
              </p>
            </div>

            {/* Raw Client Excerpt */}
            <div className="rounded-xl border border-line bg-subtle p-4">
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                <span>Raw Client Excerpt</span>
                <span>Trapped Span</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink sm:text-[15px]">
                {trap.quoteBefore}
                <span
                  className={`${spanClass} rounded px-1.5 py-0.5 font-medium`}
                >
                  {trap.trapSpan}
                </span>
                {trap.quoteAfter}
              </p>
            </div>
          </div>

          {/* Front Footer Hint */}
          <div className="mt-5 flex items-center justify-between border-t border-line pt-3 font-mono text-[10px] text-muted">
            <span>FRONT · CLIENT SCOPE TRAP</span>
            <span className="text-ink-2">Click card to inspect deterministic fix</span>
          </div>
        </div>

        {/* BACK FACE: BriefReady Deterministic Fix */}
        <div
          aria-hidden={!isFlipped}
          ref={(el) => {
            if (el) (el as HTMLElement & { inert: boolean }).inert = !isFlipped;
          }}
          onClick={onToggleFlip}
          className={`trap-3d-face trap-3d-face-back surface-card col-start-1 row-start-1 flex cursor-pointer flex-col justify-between rounded-2xl border-cobalt/35 text-left ${
            compact ? "p-4" : "min-h-[340px] p-6"
          } ${!isFlipped ? "pointer-events-none" : ""}`}
        >
          <div className="space-y-4">
            {/* Back Top Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge-emerald inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  {CATEGORY_STAGE_LABEL[trap.category]}
                </span>
                <span className="font-mono text-[11px] text-muted">
                  Trap #{trap.num} Fixed
                </span>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFlip();
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-subtle px-2.5 py-1 font-mono text-[10px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                &lt;- Back to Raw Quote
              </button>
            </div>

            {/* Locked Safeguard + P1 Question */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--emerald-border)] bg-[var(--emerald-bg)] p-3.5">
                <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--emerald-text)]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  BriefReady Safeguard
                </p>
                <p className="mt-2 font-mono text-xs font-semibold leading-relaxed text-ink">
                  {trap.safeguard}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-bg)] p-3.5">
                <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--rose-text)]">
                  <HelpCircle className="h-3 w-3" aria-hidden="true" />
                  Auto-Generated P1 Question
                </p>
                <p className="mt-2 text-xs leading-relaxed text-ink">
                  {trap.p1Question}
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-muted">
              Verified against exact substring indices before anything reaches{" "}
              <code className="rounded border border-line bg-subtle px-1 py-0.5 font-mono text-[11px] text-ink">
                draft_brief
              </code>
              .
            </p>
          </div>

          {/* Back Footer CTA */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <span className="font-mono text-[10px] text-muted">
              BACK · DETERMINISTIC GUARD
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAuditUseCase(targetType);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt px-3.5 py-1.5 text-xs font-semibold text-cobalt-fg transition-colors hover:bg-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              <span>Test this in Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ScopeTrapsDeck({ onAuditUseCase }: ScopeTrapsDeckProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const pinTriggerRef = useRef<ScrollTrigger | null>(null);
  const deckBarRef = useRef<HTMLDivElement | null>(null);
  const deckBarToRef = useRef<((v: number) => void) | null>(null);
  const isProgrammaticScrollRef = useRef(false);

  const [filter, setFilter] = useState<TrapFilter>("ALL");
  const [activeId, setActiveId] = useState<string>(SCOPE_TRAPS[0].id);
  const [isFlipped, setIsFlipped] = useState(false);

  const visibleTraps = useMemo(() => {
    if (filter === "ALL") return SCOPE_TRAPS;
    return SCOPE_TRAPS.filter((item) => item.category === filter);
  }, [filter]);

  const visibleTrapsRef = useRef(visibleTraps);
  visibleTrapsRef.current = visibleTraps;

  const activeIndex = useMemo(() => {
    const idx = visibleTraps.findIndex((t) => t.id === activeId);
    return idx === -1 ? 0 : idx;
  }, [visibleTraps, activeId]);

  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  const activeTrap = visibleTraps[activeIndex] ?? visibleTraps[0];

  const leftSpines = visibleTraps.slice(0, activeIndex);
  const rightSpines = visibleTraps.slice(activeIndex + 1);

  // Reset flip state cleanly whenever active trap changes
  useEffect(() => {
    setIsFlipped(false);
  }, [activeTrap?.id]);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
        () => {
          if (deckBarRef.current) {
            const initialScale = 1 / Math.max(1, visibleTrapsRef.current.length);
            gsap.set(deckBarRef.current, { scaleX: initialScale, force3D: true });
            deckBarToRef.current = gsap.quickTo(deckBarRef.current, "scaleX", {
              duration: 0.18,
              ease: "power2.out",
              force3D: true,
            });
          }

          const st = ScrollTrigger.create({
            id: "scope-traps-pin",
            trigger: sectionRef.current,
            start: "top 64px",
            end: "+=1400",
            pin: true,
            scrub: 0.8,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            refreshPriority: 2,
            onUpdate: (self) => {
              if (!self.isActive) return;
              const list = visibleTrapsRef.current;
              const minScale = 1 / Math.max(1, list.length);
              deckBarToRef.current?.(
                Math.max(minScale, Math.min(1, self.progress))
              );
              if (isProgrammaticScrollRef.current || list.length <= 1) return;
              const idx = Math.min(
                list.length - 1,
                Math.max(0, Math.floor(self.progress * list.length))
              );
              if (idx !== activeIndexRef.current && list[idx]) {
                setActiveId(list[idx].id);
              }
            },
          });

          pinTriggerRef.current = st;
        }
      );

      return () => {
        deckBarToRef.current = null;
        pinTriggerRef.current = null;
        mm.revert();
      };
    },
    { scope: sectionRef }
  );

  const syncScrollToIndex = contextSafe((idx: number, total: number) => {
    const st = pinTriggerRef.current;
    if (!st || !st.isActive || total <= 1) return;
    const slotProgress = (idx + 0.35) / total;
    const targetY = st.start + slotProgress * (st.end - st.start);
    isProgrammaticScrollRef.current = true;
    gsap.to(window, {
      duration: 0.42,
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
  });

  const selectTrapByIndex = (idx: number) => {
    const list = visibleTraps;
    if (list.length === 0) return;
    const clamped = ((idx % list.length) + list.length) % list.length;
    setActiveId(list[clamped].id);
    setIsFlipped(false);
    deckBarToRef.current?.((clamped + 1) / list.length);
    syncScrollToIndex(clamped, list.length);
  };

  const handleFilterChange = (next: TrapFilter) => {
    setFilter(next);
    setIsFlipped(false);
    const nextList =
      next === "ALL"
        ? SCOPE_TRAPS
        : SCOPE_TRAPS.filter((item) => item.category === next);
    if (nextList.length > 0 && !nextList.some((t) => t.id === activeId)) {
      setActiveId(nextList[0].id);
      syncScrollToIndex(0, nextList.length);
    }
  };

  const handleSpineKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      selectTrapByIndex(idx + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectTrapByIndex(idx - 1);
    }
  };

  return (
    <section
      id="scope-traps"
      ref={sectionRef}
      aria-labelledby="scope-traps-heading"
      className="scroll-mt-16 border-b border-line bg-canvas py-12 lg:flex lg:min-h-[calc(100svh-4rem)] lg:flex-col lg:justify-center lg:py-8"
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Header + Filter Controls */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cobalt">
              Interactive 3D Failure Deck
            </span>
            <AgenticDrawBox
              agentName="@Risk-Auditor"
              color="rose"
              tagLabel="traps.title"
              mode="text"
              trigger="scroll"
              className="mt-2"
            >
              <h2
                id="scope-traps-heading"
                className="font-section-title font-semibold text-ink"
              >
                Eight Quiet Scope Traps. One Verifier That Catches Them.
              </h2>
            </AgenticDrawBox>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Filter scope traps by category"
              className="flex flex-wrap items-center gap-1.5"
            >
              {TRAP_FILTERS.map((cat) => {
                const selected = filter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleFilterChange(cat)}
                    className={`rounded-full border px-3 py-1 font-mono text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt ${
                      selected
                        ? "bg-cobalt border-transparent text-cobalt-fg"
                        : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous scope trap"
                onClick={() => selectTrapByIndex(activeIndex - 1)}
                className="rounded-lg border border-line bg-surface p-1.5 text-ink-2 transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[3.5rem] text-center font-mono text-xs text-muted tabular-nums">
                {String(activeIndex + 1).padStart(2, "0")} /{" "}
                {String(visibleTraps.length).padStart(2, "0")}
              </span>
              <button
                type="button"
                aria-label="Next scope trap"
                onClick={() => selectTrapByIndex(activeIndex + 1)}
                className="rounded-lg border border-line bg-surface p-1.5 text-ink-2 transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Centered Featured Card + Flanking Vertical Spines */}
        <div className="mt-7 hidden gap-2.5 lg:flex lg:items-stretch">
          {/* Left Flanking Spines */}
          {leftSpines.map((trap) => {
            const realIdx = visibleTraps.findIndex((t) => t.id === trap.id);
            return (
              <button
                key={trap.id}
                type="button"
                aria-expanded="false"
                onClick={() => selectTrapByIndex(realIdx)}
                onKeyDown={(e) => handleSpineKeyDown(e, realIdx)}
                className="group flex w-12 shrink-0 flex-col items-center justify-between rounded-2xl border border-line bg-surface py-4 text-left transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt xl:w-14"
              >
                <span className="font-mono text-xs font-semibold text-muted group-hover:text-cobalt">
                  {trap.num}
                </span>
                <span
                  className="max-h-52 overflow-hidden truncate text-xs font-medium tracking-wide text-ink-2 group-hover:text-ink"
                  style={{
                    writingMode: "vertical-rl",
                    transform: "rotate(180deg)",
                  }}
                >
                  {trap.title}
                </span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    trap.spanVariant === "rose"
                      ? "bg-[var(--rose-line)]"
                      : trap.spanVariant === "emerald"
                      ? "bg-[var(--emerald-line)]"
                      : "bg-[var(--amber-line)]"
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}

          {/* Centered Featured 3D Flippable Trap Card */}
          {activeTrap && (
            <div className="flex min-w-0 flex-1 items-stretch">
              <FlippableTrapCard
                trap={activeTrap}
                isFlipped={isFlipped}
                onToggleFlip={() => setIsFlipped((prev) => !prev)}
                onAuditUseCase={onAuditUseCase}
              />
            </div>
          )}

          {/* Right Flanking Spines */}
          {rightSpines.map((trap) => {
            const realIdx = visibleTraps.findIndex((t) => t.id === trap.id);
            return (
              <button
                key={trap.id}
                type="button"
                aria-expanded="false"
                onClick={() => selectTrapByIndex(realIdx)}
                onKeyDown={(e) => handleSpineKeyDown(e, realIdx)}
                className="group flex w-12 shrink-0 flex-col items-center justify-between rounded-2xl border border-line bg-surface py-4 text-left transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt xl:w-14"
              >
                <span className="font-mono text-xs font-semibold text-muted group-hover:text-cobalt">
                  {trap.num}
                </span>
                <span
                  className="max-h-52 overflow-hidden truncate text-xs font-medium tracking-wide text-ink-2 group-hover:text-ink"
                  style={{
                    writingMode: "vertical-rl",
                    transform: "rotate(180deg)",
                  }}
                >
                  {trap.title}
                </span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    trap.spanVariant === "rose"
                      ? "bg-[var(--rose-line)]"
                      : trap.spanVariant === "emerald"
                      ? "bg-[var(--emerald-line)]"
                      : "bg-[var(--amber-line)]"
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <div className="mt-4 hidden lg:block">
          <div className="mx-auto h-[2px] w-full max-w-md overflow-hidden rounded-full bg-elevated">
            <div
              ref={deckBarRef}
              className="h-full w-full origin-left bg-cobalt will-change-transform"
              style={{
                transform: `scaleX(${(activeIndex + 1) / Math.max(1, visibleTraps.length)})`,
              }}
            />
          </div>
          <p className="mt-2.5 text-center font-mono text-[11px] uppercase tracking-widest text-muted">
            SCROLL TO BROWSE · CLICK CARD TO FLIP
          </p>
        </div>

        {/* Mobile & Tablet: Stacked Accordion with Flippable Cards */}
        <div className="mt-6 space-y-2.5 lg:hidden">
          {visibleTraps.map((trap) => {
            const isOpen = trap.id === activeTrap?.id;
            return (
              <div
                key={trap.id}
                className="surface-card overflow-hidden rounded-2xl"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => {
                    setActiveId(trap.id);
                    setIsFlipped(false);
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-cobalt">
                      {trap.num}
                    </span>
                    <span className="truncate text-sm font-semibold text-ink">
                      {trap.title}
                    </span>
                  </div>
                  <span className="badge-cobalt shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px]">
                    {trap.category}
                  </span>
                </button>
                {isOpen && (
                  <div className="border-t border-line p-3.5">
                    <FlippableTrapCard
                      trap={trap}
                      isFlipped={isFlipped}
                      onToggleFlip={() => setIsFlipped((prev) => !prev)}
                      onAuditUseCase={onAuditUseCase}
                      compact
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
