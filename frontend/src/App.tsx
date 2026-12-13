import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { LandingPage } from "./pages/LandingPage";
import type { ProjectType } from "./types/briefready";
import {
  navigateWithTransition,
  parseRoute,
  type RouteState,
} from "./utils/router";

const WorkspacePage = lazy(() => import("./pages/WorkspacePage"));

function WorkspaceFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas text-ink">
      <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-medium text-ink-2 shadow-sm">
        <span className="h-2 w-2 animate-pulse rounded-full bg-cobalt" />
        <span>Loading BriefReady Workspace…</span>
      </div>
    </div>
  );
}

export default function App() {
  const [routeState, setRouteState] = useState<RouteState>(() => parseRoute());

  useEffect(() => {
    const handlePopState = () => {
      setRouteState(parseRoute());
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  const navigateToOverview = useCallback(() => {
    navigateWithTransition(
      "/",
      () =>
        setRouteState({ route: "landing", isDemo: false, projectType: null }),
      "landing-heading"
    );
  }, []);

  const navigateToWorkspace = useCallback(
    (options?: { demo?: boolean; projectType?: ProjectType }) => {
      const demo = Boolean(options?.demo);
      const nextType = options?.projectType ?? null;
      const targetUrl = demo
        ? "/workspace?demo=1"
        : nextType
        ? `/workspace?type=${nextType}`
        : "/workspace";

      navigateWithTransition(
        targetUrl,
        () =>
          setRouteState({
            route: "workspace",
            isDemo: demo,
            projectType: nextType,
          }),
        "workspace-main"
      );
    },
    []
  );

  if (routeState.route === "landing") {
    return (
      <LandingPage
        onExploreDemo={() => navigateToWorkspace({ demo: true })}
        onOpenWorkspace={() => navigateToWorkspace()}
        onAuditUseCase={(slug) => navigateToWorkspace({ projectType: slug })}
      />
    );
  }

  return (
    <Suspense fallback={<WorkspaceFallback />}>
      <WorkspacePage
        routeState={routeState}
        onNavigateOverview={navigateToOverview}
        onNavigateWorkspace={navigateToWorkspace}
      />
    </Suspense>
  );
}
