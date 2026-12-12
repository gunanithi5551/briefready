import {
  Copy,
  Download,
  FileCheck2,
  FileJson,
  Mail,
  Upload,
} from "lucide-react";

interface ExportActionBarProps {
  disabled: boolean;
  onCopyBrief: () => void;
  onCopyQuestions: () => void;
  onDownloadMarkdown: () => void;
  onOpenSignOffPreview: () => void;
  onExportSnapshot: () => void;
  onTriggerImportSnapshot: () => void;
}

export function ExportActionBar({
  disabled,
  onCopyBrief,
  onCopyQuestions,
  onDownloadMarkdown,
  onOpenSignOffPreview,
  onExportSnapshot,
  onTriggerImportSnapshot,
}: ExportActionBarProps) {
  return (
    <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-line bg-[var(--bg-glass)] px-4 py-3 backdrop-blur-md">
      <span className="text-[11px] text-muted">
        Exports include all inline brief, checklist &amp; question edits
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={onCopyBrief}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt disabled:opacity-40"
        >
          <Copy className="h-3.5 w-3.5 text-[var(--emerald-line)]" aria-hidden="true" />
          Copy Draft Brief
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onCopyQuestions}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt disabled:opacity-40"
        >
          <Mail className="h-3.5 w-3.5 text-[var(--amber-line)]" aria-hidden="true" />
          Copy Client Questions
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onDownloadMarkdown}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5 text-ink-2" aria-hidden="true" />
          Download .md
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onExportSnapshot}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt disabled:opacity-40"
        >
          <FileJson className="h-3.5 w-3.5 text-ink-2" aria-hidden="true" />
          Export Snapshot
        </button>

        <button
          type="button"
          onClick={onTriggerImportSnapshot}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
        >
          <Upload className="h-3.5 w-3.5 text-ink-2" aria-hidden="true" />
          Import Snapshot
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onOpenSignOffPreview}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt px-3 py-1.5 text-xs font-semibold text-cobalt-fg transition-colors hover:bg-cobalt-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt disabled:opacity-40"
        >
          <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
          Sign-Off PDF
        </button>
      </div>
    </div>
  );
}
