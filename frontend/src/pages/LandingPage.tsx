import { useCallback, useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ClosingFooter } from "../components/landing/ClosingFooter";
import { HeroSection } from "../components/landing/HeroSection";
import { LandingHeader } from "../components/landing/LandingHeader";
import { PipelineShowcase } from "../components/landing/PipelineShowcase";
import { ScopeTrapsDeck } from "../components/landing/ScopeTrapsDeck";
import { UseCasesAndTrail } from "../components/landing/UseCasesAndTrail";
import type { ProjectType } from "../types/briefready";

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

interface LandingPageProps {
  onExploreDemo: () => void;
  onOpenWorkspace: () => void;
  onAuditUseCase: (projectType: ProjectType) => void;
}

export function LandingPage({
  onExploreDemo,
  onOpenWorkspace,
  onAuditUseCase,
}: LandingPageProps) {
  // Ensure stacked ScrollTriggers settle accurately once webfonts finish loading
  useEffect(() => {
    let active = true;
    const refreshTriggers = () => {
      if (!active) return;
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    };

    const rafId = window.requestAnimationFrame(refreshTriggers);
    if (document.fonts && typeof document.fonts.ready?.then === "function") {
      document.fonts.ready.then(refreshTriggers).catch(() => {});
    }

    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleNavigateSection = useCallback((sectionId: string) => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let target: number | string = `#${sectionId}`;
    let offsetY = 64;

    if (sectionId === "how-it-works") {
      target = 0;
      offsetY = 0;
    } else if (sectionId === "scope-traps") {
      const st = ScrollTrigger.getById("scope-traps-pin");
      if (st) {
        target = st.start;
        offsetY = 0;
      }
    } else if (sectionId === "pipeline") {
      const st = ScrollTrigger.getById("pipeline-pin");
      if (st) {
        target = st.start;
        offsetY = 0;
      }
    }

    if (prefersReduced) {
      if (typeof target === "number") {
        window.scrollTo({ top: target, behavior: "auto" });
      } else {
        const el = document.querySelector(target);
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY - offsetY;
          window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
        }
      }
      return;
    }

    gsap.to(window, {
      duration: 0.72,
      scrollTo: { y: target, offsetY, autoKill: true },
      ease: "power3.inOut",
      overwrite: "auto",
    });
  }, []);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <LandingHeader
        onExploreDemo={onExploreDemo}
        onOpenWorkspace={onOpenWorkspace}
        onNavigateSection={handleNavigateSection}
      />

      <main>
        <HeroSection
          onExploreDemo={onExploreDemo}
          onOpenWorkspace={onOpenWorkspace}
        />
        <ScopeTrapsDeck onAuditUseCase={onAuditUseCase} />
        <PipelineShowcase />
        <UseCasesAndTrail onAuditUseCase={onAuditUseCase} />
        <ClosingFooter
          onExploreDemo={onExploreDemo}
          onOpenWorkspace={onOpenWorkspace}
          onNavigateSection={handleNavigateSection}
        />
      </main>
    </div>
  );
}
