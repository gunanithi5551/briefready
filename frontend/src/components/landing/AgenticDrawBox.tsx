import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export type AgenticColor = "cobalt" | "emerald" | "amber" | "rose";

export interface AgenticDrawBoxProps {
  children: ReactNode;
  agentName: string;
  color: AgenticColor;
  tagLabel: string;
  mode: "box" | "text";
  trigger: "timeline" | "scroll";
  delay?: number;
  duration?: number;
  replayKey?: number;
  className?: string;
  onComplete?: () => void;
}

const COLOR_TOKENS: Record<
  AgenticColor,
  {
    stroke: string;
    wash: string;
    pillClass: string;
    tagClass: string;
  }
> = {
  cobalt: {
    stroke: "var(--accent-primary)",
    wash: "var(--accent-soft-bg)",
    pillClass: "border-cobalt/50 bg-cobalt text-cobalt-fg shadow-md",
    tagClass:
      "border-[var(--accent-soft-border)] bg-surface text-cobalt shadow-sm",
  },
  emerald: {
    stroke: "var(--emerald-line)",
    wash: "var(--emerald-bg)",
    pillClass:
      "border-[var(--emerald-border)] bg-[var(--emerald-bg)] text-[var(--emerald-text)] shadow-md",
    tagClass:
      "border-[var(--emerald-border)] bg-surface text-[var(--emerald-text)] shadow-sm",
  },
  amber: {
    stroke: "var(--amber-line)",
    wash: "var(--amber-bg)",
    pillClass:
      "border-[var(--amber-border)] bg-[var(--amber-bg)] text-[var(--amber-text)] shadow-md",
    tagClass:
      "border-[var(--amber-border)] bg-surface text-[var(--amber-text)] shadow-sm",
  },
  rose: {
    stroke: "var(--rose-line)",
    wash: "var(--rose-bg)",
    pillClass:
      "border-[var(--rose-border)] bg-[var(--rose-bg)] text-[var(--rose-text)] shadow-md",
    tagClass:
      "border-[var(--rose-border)] bg-surface text-[var(--rose-text)] shadow-sm",
  },
};

export function AgenticDrawBox({
  children,
  agentName,
  color,
  tagLabel,
  mode,
  trigger,
  delay = 0,
  duration = 0.85,
  replayKey = 0,
  className = "",
  onComplete,
}: AgenticDrawBoxProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const washRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const topEdgeRef = useRef<HTMLDivElement | null>(null);
  const bottomEdgeRef = useRef<HTMLDivElement | null>(null);
  const leftEdgeRef = useRef<HTMLDivElement | null>(null);
  const rightEdgeRef = useRef<HTMLDivElement | null>(null);

  const handleTLRef = useRef<HTMLSpanElement | null>(null);
  const handleTRRef = useRef<HTMLSpanElement | null>(null);
  const handleBLRef = useRef<HTMLSpanElement | null>(null);
  const handleBRRef = useRef<HTMLSpanElement | null>(null);

  const lockFlashRef = useRef<HTMLDivElement | null>(null);
  const tagRef = useRef<HTMLSpanElement | null>(null);
  const dimWrapRef = useRef<HTMLSpanElement | null>(null);
  const dimTextRef = useRef<HTMLSpanElement | null>(null);
  const clickRingRef = useRef<HTMLSpanElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const tokens = COLOR_TOKENS[color];

  useGSAP(
    () => {
      const root = rootRef.current;
      const content = contentRef.current;
      const overlay = overlayRef.current;
      const cursor = cursorRef.current;
      if (!root || !content || !overlay || !cursor) return;

      const frameEls = [
        topEdgeRef.current,
        bottomEdgeRef.current,
        leftEdgeRef.current,
        rightEdgeRef.current,
        handleTLRef.current,
        handleTRRef.current,
        handleBLRef.current,
        handleBRRef.current,
        tagRef.current,
        dimWrapRef.current,
      ].filter(Boolean) as HTMLElement[];

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(content, { clearProps: "clipPath,opacity", opacity: 1 });
        gsap.set(overlay, { opacity: 0 });
        gsap.set(cursor, { opacity: 0 });
        onCompleteRef.current?.();
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Strictly hide wrapped target until cursor drags box open
        gsap.set(content, {
          clipPath: "inset(0 100% 100% 0)",
          opacity: 0,
        });
        gsap.set(overlay, { opacity: 0 });
        gsap.set(lockFlashRef.current, { opacity: 0 });
        gsap.set(clickRingRef.current, { opacity: 0, scale: 0.35 });
        gsap.set(cursor, { opacity: 0, x: -24, y: -20, scale: 0.92 });
        gsap.set(washRef.current, { opacity: 0, xPercent: -100 });

        const proxy = { p: 0 };

        const applyDragProgress = (rawP: number, boxW: number, boxH: number) => {
          const p = Math.max(0, Math.min(1, rawP));
          const curX = p * boxW;
          const curY = p * boxH;

          // Stretch 4 non-distorting hairline dashed edges
          gsap.set(topEdgeRef.current, { scaleX: Math.max(0.001, p) });
          gsap.set(leftEdgeRef.current, { scaleY: Math.max(0.001, p) });
          gsap.set(bottomEdgeRef.current, {
            y: curY,
            scaleX: Math.max(0.001, p),
          });
          gsap.set(rightEdgeRef.current, {
            x: curX,
            scaleY: Math.max(0.001, p),
          });

          // Corner resize squares locked to active marquee bounds
          gsap.set(handleTLRef.current, { x: -3, y: -3 });
          gsap.set(handleTRRef.current, { x: curX - 4, y: -3 });
          gsap.set(handleBLRef.current, { x: -3, y: curY - 4 });
          gsap.set(handleBRRef.current, { x: curX - 4, y: curY - 4 });

          // Live W x H dimension badge tucked cleanly under bottom-right corner
          const clampedBadgeX = Math.max(0, Math.min(boxW - 88, curX - 72));
          gsap.set(dimWrapRef.current, { x: clampedBadgeX, y: curY + 7 });
          if (dimTextRef.current) {
            dimTextRef.current.textContent = `${Math.round(curX)} × ${Math.round(curY)} px`;
          }

          // Cursor tracks exact bottom-right corner during drag
          gsap.set(cursor, { x: curX, y: curY });

          // Reveal real element inside dragged marquee
          const rightPct = ((1 - p) * 100).toFixed(2);
          const bottomPct = (
            (1 - (mode === "text" ? Math.min(1, p * 1.12) : p)) *
            100
          ).toFixed(2);
          gsap.set(content, {
            opacity: p > 0.01 ? 1 : 0,
            clipPath: `inset(0 ${rightPct}% ${bottomPct}% 0)`,
          });
        };

        const buildAndPlay = () => {
          const boxW = Math.max(60, overlay.offsetWidth);
          const boxH = Math.max(28, overlay.offsetHeight);

          proxy.p = 0;
          applyDragProgress(0, boxW, boxH);
          gsap.set(frameEls, { opacity: 1 });
          gsap.set(cursor, { x: -24, y: -20, opacity: 0, scale: 0.92 });

          const phase1End = duration * 0.16;
          const phase2Dur = duration * 0.56;
          const phase3Start = phase1End + phase2Dur;
          const phase3Dur = duration * 0.28;

          const tl = gsap.timeline({
            delay: trigger === "timeline" ? delay : 0,
            onComplete: () => {
              gsap.set(content, { clearProps: "clipPath,opacity", opacity: 1 });
              gsap.set(overlay, { opacity: 0 });
              gsap.set(cursor, { opacity: 0 });
              onCompleteRef.current?.();
            },
          });

          // Phase 1 (0% -> 15%): Cursor lands top-left & clicks
          tl.to(
            cursor,
            {
              x: 0,
              y: 0,
              opacity: 1,
              scale: 1,
              duration: phase1End,
              ease: "power2.out",
            },
            0
          )
            .to(
              overlay,
              { opacity: 1, duration: phase1End * 0.65, ease: "power1.out" },
              phase1End * 0.35
            )
            .fromTo(
              clickRingRef.current,
              { opacity: 0.95, scale: 0.35 },
              {
                opacity: 0,
                scale: 1.9,
                duration: Math.max(0.14, phase1End * 0.95),
                ease: "power2.out",
              },
              phase1End * 0.55
            )
            .to(
              cursor,
              {
                scale: 0.88,
                duration: 0.06,
                yoyo: true,
                repeat: 1,
                ease: "power1.inOut",
              },
              phase1End * 0.55
            );

          // Phase 2 (15% -> 72%): Live diagonal drag (0x0 -> WxH) + sweep reveal
          tl.to(
            proxy,
            {
              p: 1,
              duration: phase2Dur,
              ease: "power2.inOut",
              onUpdate: () => applyDragProgress(proxy.p, boxW, boxH),
            },
            phase1End
          );

          if (mode === "text" && washRef.current) {
            tl.fromTo(
              washRef.current,
              { opacity: 0, xPercent: -100 },
              {
                opacity: 0.65,
                xPercent: 110,
                duration: phase2Dur * 0.95,
                ease: "power2.inOut",
              },
              phase1End
            ).to(
              washRef.current,
              { opacity: 0, duration: 0.14, ease: "power1.out" },
              phase3Start - 0.08
            );
          }

          // Phase 3 (72% -> 100%): Solid lock flash, clear wireframe, cursor glides away
          tl.fromTo(
            lockFlashRef.current,
            { opacity: 0 },
            {
              opacity: 0.95,
              duration: phase3Dur * 0.38,
              yoyo: true,
              repeat: 1,
              ease: "power2.out",
            },
            phase3Start
          )
            .to(
              [overlay, ...frameEls],
              {
                opacity: 0,
                duration: phase3Dur * 0.65,
                ease: "power2.out",
              },
              phase3Start + phase3Dur * 0.35
            )
            .to(
              cursor,
              {
                x: boxW + 18,
                y: boxH + 12,
                opacity: 0,
                scale: 0.88,
                duration: phase3Dur * 0.72,
                ease: "power2.in",
              },
              phase3Start + phase3Dur * 0.25
            );

          return tl;
        };

        if (trigger === "timeline") {
          const tl = buildAndPlay();
          return () => tl.kill();
        }

        let scrollTl: gsap.core.Timeline | null = null;
        let played = false;

        const playOnce = () => {
          if (played) return;
          played = true;
          scrollTl = buildAndPlay();
        };

        const st = ScrollTrigger.create({
          trigger: root,
          start: "top 85%",
          once: true,
          invalidateOnRefresh: true,
          onEnter: playOnce,
        });

        // Handle cases where section is already in/above viewport on load or anchor jump
        if (st.progress > 0 || root.getBoundingClientRect().top < window.innerHeight * 0.88) {
          playOnce();
        }

        return () => {
          st.kill();
          scrollTl?.kill();
        };
      });

      return () => mm.revert();
    },
    {
      scope: rootRef,
      dependencies: [
        trigger,
        delay,
        duration,
        mode,
        trigger === "timeline" ? replayKey : 0,
      ],
      revertOnUpdate: trigger === "timeline",
    }
  );

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {/* Clipped Real Content + Optional Text Sweep Wash */}
      <div ref={contentRef} className="relative">
        {children}

        {mode === "text" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div
              ref={washRef}
              className="h-full w-2/3 opacity-0"
              style={{
                background: `linear-gradient(90deg, transparent, ${tokens.wash}, transparent)`,
              }}
            />
          </div>
        )}
      </div>

      {/* Live Dragged Wireframe Marquee Overlay */}
      <div
        ref={overlayRef}
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-1.5 -inset-y-1 z-30 opacity-0"
      >
        {/* Solid Phase-3 Lock Flash */}
        <div
          ref={lockFlashRef}
          className="absolute inset-0 rounded-md opacity-0"
          style={{
            border: `1.5px solid ${tokens.stroke}`,
            boxShadow: `0 0 0 2px ${tokens.wash}`,
          }}
        />

        {/* 4 Non-Distorting Dashed Edges */}
        <div
          ref={topEdgeRef}
          className="absolute left-0 top-0 h-[1.5px] w-full origin-left"
          style={{ borderTop: `1.5px dashed ${tokens.stroke}` }}
        />
        <div
          ref={leftEdgeRef}
          className="absolute left-0 top-0 h-full w-[1.5px] origin-top"
          style={{ borderLeft: `1.5px dashed ${tokens.stroke}` }}
        />
        <div
          ref={bottomEdgeRef}
          className="absolute left-0 top-0 h-[1.5px] w-full origin-left"
          style={{ borderTop: `1.5px dashed ${tokens.stroke}` }}
        />
        <div
          ref={rightEdgeRef}
          className="absolute left-0 top-0 h-full w-[1.5px] origin-top"
          style={{ borderLeft: `1.5px dashed ${tokens.stroke}` }}
        />

        {/* 4 Corner Resize Handles */}
        <span
          ref={handleTLRef}
          className="absolute left-0 top-0 h-[7px] w-[7px] bg-surface"
          style={{ border: `1.5px solid ${tokens.stroke}` }}
        />
        <span
          ref={handleTRRef}
          className="absolute left-0 top-0 h-[7px] w-[7px] bg-surface"
          style={{ border: `1.5px solid ${tokens.stroke}` }}
        />
        <span
          ref={handleBLRef}
          className="absolute left-0 top-0 h-[7px] w-[7px] bg-surface"
          style={{ border: `1.5px solid ${tokens.stroke}` }}
        />
        <span
          ref={handleBRRef}
          className="absolute left-0 top-0 h-[7px] w-[7px] bg-surface"
          style={{ border: `1.5px solid ${tokens.stroke}` }}
        />

        {/* Top-Left Zone Tag */}
        <span
          ref={tagRef}
          className={`absolute -top-6 left-0 inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-tight ${tokens.tagClass}`}
        >
          {tagLabel}
        </span>

        {/* Live Bottom-Right W x H Readout */}
        <span
          ref={dimWrapRef}
          className={`absolute left-0 top-0 inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold tabular-nums ${tokens.tagClass}`}
        >
          <span ref={dimTextRef}>0 × 0 px</span>
        </span>

        {/* Phase-1 Click Ripple Ring at (0, 0) */}
        <span
          ref={clickRingRef}
          className="absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full opacity-0"
          style={{ border: `2px solid ${tokens.stroke}` }}
        />

        {/* Active Labeled Agent Cursor */}
        <div
          ref={cursorRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 z-40 opacity-0 will-change-transform"
        >
          <div className="flex -translate-x-0.5 -translate-y-0.5 items-start gap-1">
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              className="shrink-0 drop-shadow-sm"
            >
              <path
                d="M2 2L7.2 15.5L9.4 9.9L15 7.7L2 2Z"
                fill={tokens.stroke}
                stroke="var(--bg-surface)"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className={`mt-2.5 inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${tokens.pillClass}`}
            >
              {agentName}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
