import { Moon, Sun } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={`Switch to ${isDark ? "editorial light" : "midnight dark"} theme`}
      title={isDark ? "Switch to Editorial Light Mode" : "Switch to Midnight Dark Mode"}
      className="group relative inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
    >
      <span className="relative flex h-4 w-4 items-center justify-center overflow-hidden">
        <Sun
          className={`absolute h-3.5 w-3.5 text-amber-500 transition-all duration-300 motion-reduce:transition-none ${
            isDark
              ? "translate-y-4 rotate-90 opacity-0"
              : "translate-y-0 rotate-0 opacity-100"
          }`}
          aria-hidden="true"
        />
        <Moon
          className={`absolute h-3.5 w-3.5 text-indigo-400 transition-all duration-300 motion-reduce:transition-none ${
            isDark
              ? "translate-y-0 rotate-0 opacity-100"
              : "-translate-y-4 -rotate-90 opacity-0"
          }`}
          aria-hidden="true"
        />
      </span>
      <span className="hidden sm:inline">{isDark ? "Dark" : "Light"}</span>
    </button>
  );
}
