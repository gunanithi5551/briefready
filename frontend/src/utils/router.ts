import { flushSync } from "react-dom";
import type { ProjectType } from "../types/briefready";

export type AppRoute = "landing" | "workspace";

export interface RouteState {
  route: AppRoute;
  isDemo: boolean;
  projectType: ProjectType | null;
}

const VALID_PROJECT_TYPES = new Set<ProjectType>([
  "auto",
  "web_app",
  "marketing_website",
  "mobile_app",
  "internal_tool",
  "design_branding",
]);

export function parseRoute(
  pathname: string = typeof window !== "undefined" ? window.location.pathname : "/",
  search: string = typeof window !== "undefined" ? window.location.search : ""
): RouteState {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (normalized === "/workspace") {
    const params = new URLSearchParams(search);
    const rawType = params.get("type");
    const validType =
      rawType && VALID_PROJECT_TYPES.has(rawType as ProjectType)
        ? (rawType as ProjectType)
        : null;
    return {
      route: "workspace",
      isDemo: params.get("demo") === "1",
      projectType: validType,
    };
  }
  return {
    route: "landing",
    isDemo: false,
    projectType: null,
  };
}

export function navigateWithTransition(
  targetPath: string,
  applyRouteState: () => void,
  focusTargetId?: string
): void {
  if (typeof window === "undefined") return;
  const current = `${window.location.pathname}${window.location.search}`;
  if (current !== targetPath) {
    window.history.pushState(null, "", targetPath);
  }

  const prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const commit = () => {
    flushSync(() => {
      applyRouteState();
    });
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const routeFocus = () => {
    if (!focusTargetId) return;
    window.requestAnimationFrame(() => {
      document.getElementById(focusTargetId)?.focus({ preventScroll: true });
    });
  };

  const docWithVT = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };

  if (!prefersReducedMotion && typeof docWithVT.startViewTransition === "function") {
    const transition = docWithVT.startViewTransition(() => {
      commit();
    });
    void transition.finished.finally(routeFocus);
  } else {
    commit();
    routeFocus();
  }
}
