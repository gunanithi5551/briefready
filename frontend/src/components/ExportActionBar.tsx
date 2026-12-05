import { Copy, Download, Mail } from "lucide-react";

interface ExportActionBarProps {
  disabled: boolean;
  onCopyBrief: () => void;
  onCopyQuestions: () => void;
  onDownloadMarkdown: () => void;
}

export function ExportActionBar({
  disabled,
  onCopyBrief,
  onCopyQuestions,
  onDownloadMarkdown,
}: ExportActionBarProps) {
  return (
    <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-zinc-800 bg-[#0D0D10]/95 px-4 py-3 backdrop-blur-md">
      <span className="text-[11px] text-zinc-500">
        Exports include all inline brief, checklist &amp; question edits
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={onCopyBrief}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#16161A] px-3 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-40"
        >
          <Copy className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          Copy Draft Brief
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onCopyQuestions}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#16161A] px-3 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-40"
        >
          <Mail className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          Copy Client Questions
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onDownloadMarkdown}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download .md
        </button>
      </div>
    </div>
  );
}
