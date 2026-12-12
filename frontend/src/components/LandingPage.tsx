import type { AnalysisMode } from "../types/briefready";
import { CommandBar } from "./CommandBar";
import { ScrollShowcase } from "./ScrollShowcase";

interface LandingPageProps {
  mode: AnalysisMode | null;
  processingMs: number | null;
  isLoading: boolean;
  onExploreDemo: () => void;
  onOpenWorkspace: () => void;
  onTriggerImportSnapshot: () => void;
}

export function LandingPage({
  mode,
  processingMs,
  isLoading,
  onExploreDemo,
  onOpenWorkspace,
  onTriggerImportSnapshot,
}: LandingPageProps) {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <CommandBar
        route="landing"
        mode={mode}
        processingMs={processingMs}
        isLoading={isLoading}
        hasAnalysis={false}
        onNavigateOverview={() => undefined}
        onNavigateWorkspace={(demo) =>
          demo ? onExploreDemo() : onOpenWorkspace()
        }
        onTriggerImportSnapshot={onTriggerImportSnapshot}
        onOpenSignOffPreview={() => undefined}
      />

      <main>
        <ScrollShowcase
          onExploreDemo={onExploreDemo}
          onOpenWorkspace={onOpenWorkspace}
        />
      </main>
    </div>
  );
}
