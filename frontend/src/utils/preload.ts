let workspacePreloadPromise: Promise<unknown> | null = null;

export function preloadWorkspace(): void {
  if (!workspacePreloadPromise) {
    workspacePreloadPromise = import("../pages/WorkspacePage").catch(() => {
      workspacePreloadPromise = null;
    });
  }
}
