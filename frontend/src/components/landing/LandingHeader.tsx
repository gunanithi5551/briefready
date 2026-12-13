import { preloadWorkspace } from "../../utils/preload";
import { ArrowRight, FileSearch } from "lucide-react";
import { ThemeToggle } from "../ThemeToggle";

interface LandingHeaderProps {
  onOpenWorkspace: () => void;
  onExploreDemo: () => void;
  onNavigateSection: (sectionId: string) => void;
}

const NAV_LINKS = [
  { id: "how-it-works", href: "#how-it-works", label: "How It Works" },
  { id: "scope-traps", href: "#scope-traps", label: "Scope Traps" },
  { id: "pipeline", href: "#pipeline", label: "Pipeline" },
  { id: "use-cases", href: "#use-cases", label: "Use Cases" },
];

export function LandingHeader({
  onOpenWorkspace,
  onExploreDemo,
  onNavigateSection,
}: LandingHeaderProps) {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-[var(--bg-glass)] backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: BriefReady mark + wordmark */}
        <a
          href="#how-it-works"
          onClick={(e) => {
            e.preventDefault();
            onNavigateSection("how-it-works");
          }}
          className="inline-flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface shadow-sm">
            <FileSearch className="h-4 w-4 text-cobalt" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-ink sm:text-base">
            BriefReady
          </span>
        </a>

        {/* Center: Smooth Section Anchor Links */}
        <nav
          aria-label="Front page sections"
          className="hidden items-center gap-1 rounded-full border border-line bg-surface/80 px-1.5 py-1 lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => {
                e.preventDefault();
                onNavigateSection(link.id);
              }}
              className="rounded-full px-3 py-1 text-xs font-medium text-muted transition-colors hover:bg-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right: Theme Toggle + Open Workspace + Primary Cobalt Explore Demo */}
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />

          <button
            type="button"
            onClick={onOpenWorkspace}
            onMouseEnter={preloadWorkspace}
            onFocus={preloadWorkspace}
            className="hidden rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt sm:inline-flex"
          >
            Open Workspace
          </button>

          <button
            type="button"
            onClick={onExploreDemo}
            onMouseEnter={preloadWorkspace}
            onFocus={preloadWorkspace}
            className="inline-flex items-center gap-1.5 rounded-full bg-cobalt px-3.5 py-1.5 text-xs font-semibold text-cobalt-fg shadow-sm transition-colors hover:bg-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
          >
            <span>Explore Demo</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
