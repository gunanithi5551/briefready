import { useEffect, useState } from "react";
import { CheckCircle2, X } from "lucide-react";

export interface ToastMessage {
  id: number;
  text: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!toast || paused) return;
    const timer = window.setTimeout(onDismiss, 3200);
    return () => window.clearTimeout(timer);
  }, [toast, paused, onDismiss]);

  return (
    <div
      role="region"
      aria-label="Notifications"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
    >
      <div aria-live="polite" className="sr-only">
        {toast ? toast.text : ""}
      </div>
      {toast && (
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-[var(--emerald-border)] bg-surface px-3.5 py-2.5 text-xs font-medium text-ink shadow-xl backdrop-blur-md"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--emerald-line)]" aria-hidden="true" />
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close notification"
            className="ml-1 rounded p-0.5 text-muted hover:bg-elevated hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
