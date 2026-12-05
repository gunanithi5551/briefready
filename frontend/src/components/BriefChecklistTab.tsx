import { useState } from "react";
import {
  CheckSquare,
  Plus,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import type { ChecklistItem, DraftBrief } from "../types/briefready";

interface BriefChecklistTabProps {
  draftBrief: DraftBrief;
  checklist: ChecklistItem[];
  hasEdits: boolean;
  onUpdateBrief: (next: DraftBrief) => void;
  onUpdateChecklist: (next: ChecklistItem[]) => void;
  onResetToExtracted: () => void;
}

function isTbc(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized === "" || normalized === "to be confirmed";
}

function TbcBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="inline-flex items-center rounded border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-rose-300">
      To be confirmed
    </span>
  );
}

interface EditableListSectionProps {
  title: string;
  items: string[];
  addPlaceholder: string;
  onChange: (next: string[]) => void;
}

function EditableListSection({
  title,
  items,
  addPlaceholder,
  onChange,
}: EditableListSectionProps) {
  const [draftNew, setDraftNew] = useState("");

  const handleAdd = () => {
    const trimmed = draftNew.trim();
    if (!trimmed) return;
    onChange([...items, trimmed]);
    setDraftNew("");
  };

  return (
    <div className="space-y-2 rounded-lg border border-zinc-800/90 bg-[#0D0D10] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-200">{title}</span>
        <TbcBadge show={items.length === 0} />
      </div>

      {items.length === 0 ? (
        <p className="text-xs italic text-zinc-500">
          To be confirmed — no verified items extracted yet. Add confirmed items below.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-center gap-2">
              <input
                type="text"
                aria-label={`${title} item ${idx + 1}`}
                value={item}
                onChange={(e) => {
                  const copy = [...items];
                  copy[idx] = e.target.value;
                  onChange(copy);
                }}
                className="min-w-0 flex-1 rounded-md border border-zinc-800 bg-[#111113] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
              />
              <button
                type="button"
                aria-label={`Remove ${title} item ${idx + 1}`}
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-2 pt-1">
        <input
          type="text"
          aria-label={`Add ${title}`}
          value={draftNew}
          onChange={(e) => setDraftNew(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={addPlaceholder}
          className="min-w-0 flex-1 rounded-md border border-dashed border-zinc-700 bg-[#09090B] px-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-700 bg-[#16161A] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add
        </button>
      </div>
    </div>
  );
}

export function BriefChecklistTab({
  draftBrief,
  checklist,
  hasEdits,
  onUpdateBrief,
  onUpdateChecklist,
  onResetToExtracted,
}: BriefChecklistTabProps) {
  const [newChecklistText, setNewChecklistText] = useState("");

  const updateScalar = (
    field:
      | "project_summary"
      | "constraints"
      | "timeline"
      | "responsibilities"
      | "definition_of_done",
    value: string
  ) => {
    onUpdateBrief({
      ...draftBrief,
      [field]: value,
    });
  };

  const handleAddChecklist = () => {
    const trimmed = newChecklistText.trim();
    if (!trimmed) return;
    onUpdateChecklist([
      ...checklist,
      {
        id: `chk-${Date.now()}`,
        text: trimmed,
        status: "Confirmed",
        checked: false,
      },
    ]);
    setNewChecklistText("");
  };

  const scalarFields: Array<{
    key:
      | "constraints"
      | "timeline"
      | "responsibilities"
      | "definition_of_done";
    label: string;
  }> = [
    { key: "timeline", label: "Timeline" },
    { key: "constraints", label: "Constraints & Budget" },
    { key: "responsibilities", label: "Responsibilities" },
    { key: "definition_of_done", label: "Definition of Done" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-zinc-400">
          All edits save automatically to this browser. Unverified gaps stay locked to{" "}
          <span className="font-mono text-zinc-200">To be confirmed</span>.
        </p>
        <button
          type="button"
          onClick={onResetToExtracted}
          disabled={!hasEdits}
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#0D0D10] px-2.5 py-1 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Reset to Extracted
        </button>
      </div>

      {/* Project Summary */}
      <div className="space-y-1.5 rounded-lg border border-zinc-800/90 bg-[#0D0D10] p-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="brief-project-summary"
            className="text-xs font-semibold text-zinc-200"
          >
            Project Summary
          </label>
          <TbcBadge show={isTbc(draftBrief.project_summary)} />
        </div>
        <textarea
          id="brief-project-summary"
          rows={2}
          value={draftBrief.project_summary}
          onChange={(e) => updateScalar("project_summary", e.target.value)}
          className="w-full resize-y rounded-md border border-zinc-800 bg-[#111113] px-2.5 py-2 text-xs leading-relaxed text-zinc-100 focus:border-zinc-500 focus:outline-none"
        />
      </div>

      {/* Deliverables & Confirmed Features */}
      <EditableListSection
        title="Deliverables"
        items={draftBrief.deliverables}
        addPlaceholder="Add confirmed deliverable (e.g., 5-page marketing website)…"
        onChange={(next) => onUpdateBrief({ ...draftBrief, deliverables: next })}
      />

      <EditableListSection
        title="Confirmed Features"
        items={draftBrief.confirmed_features}
        addPlaceholder="Add confirmed feature (e.g., Stripe checkout)…"
        onChange={(next) =>
          onUpdateBrief({ ...draftBrief, confirmed_features: next })
        }
      />

      {/* Scalar Brief Fields */}
      <div className="grid gap-3 sm:grid-cols-2">
        {scalarFields.map(({ key, label }) => {
          const val = draftBrief[key];
          const tbc = isTbc(val);
          return (
            <div
              key={key}
              className="space-y-1.5 rounded-lg border border-zinc-800/90 bg-[#0D0D10] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`brief-${key}`}
                  className="text-xs font-semibold text-zinc-200"
                >
                  {label}
                </label>
                <TbcBadge show={tbc} />
              </div>
              <textarea
                id={`brief-${key}`}
                rows={2}
                value={val}
                onChange={(e) => updateScalar(key, e.target.value)}
                className={`w-full resize-y rounded-md border bg-[#111113] px-2.5 py-1.5 text-xs leading-relaxed focus:border-zinc-500 focus:outline-none ${
                  tbc
                    ? "border-rose-500/25 text-zinc-400"
                    : "border-zinc-800 text-zinc-100"
                }`}
              />
            </div>
          );
        })}
      </div>

      {/* Interactive Deliverables Checklist */}
      <div className="space-y-2.5 rounded-lg border border-zinc-800/90 bg-[#0D0D10] p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-zinc-200">
            Deliverables &amp; Verification Checklist
          </h3>
          <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
            {checklist.filter((i) => i.checked).length}/{checklist.length} done
          </span>
        </div>

        <ul className="space-y-1.5">
          {checklist.map((item, idx) => (
            <li
              key={item.id}
              className="flex items-center gap-2 rounded-md border border-zinc-800/80 bg-[#111113] px-2.5 py-1.5"
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={item.checked}
                aria-label={`Mark "${item.text}" as ${
                  item.checked ? "incomplete" : "complete"
                }`}
                onClick={() => {
                  const copy = [...checklist];
                  copy[idx] = { ...item, checked: !item.checked };
                  onUpdateChecklist(copy);
                }}
                className="shrink-0 text-zinc-400 hover:text-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                {item.checked ? (
                  <CheckSquare className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Square className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <input
                type="text"
                aria-label={`Checklist item ${idx + 1}`}
                value={item.text}
                onChange={(e) => {
                  const copy = [...checklist];
                  copy[idx] = { ...item, text: e.target.value };
                  onUpdateChecklist(copy);
                }}
                className={`min-w-0 flex-1 bg-transparent text-xs focus:outline-none ${
                  item.checked
                    ? "text-zinc-500 line-through"
                    : "text-zinc-100"
                }`}
              />

              <button
                type="button"
                onClick={() => {
                  const copy = [...checklist];
                  copy[idx] = {
                    ...item,
                    status:
                      item.status === "Confirmed"
                        ? "To be confirmed"
                        : "Confirmed",
                  };
                  onUpdateChecklist(copy);
                }}
                title="Click to toggle Confirmed / To be confirmed"
                className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                  item.status === "Confirmed"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-zinc-700 bg-zinc-800/80 text-zinc-400"
                }`}
              >
                {item.status}
              </button>

              <button
                type="button"
                aria-label={`Delete checklist item ${idx + 1}`}
                onClick={() =>
                  onUpdateChecklist(checklist.filter((_, i) => i !== idx))
                }
                className="shrink-0 rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            aria-label="Add new checklist deliverable"
            value={newChecklistText}
            onChange={(e) => setNewChecklistText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                e.preventDefault();
                handleAddChecklist();
              }
            }}
            placeholder="Add deliverable or sign-off step…"
            className="min-w-0 flex-1 rounded-md border border-dashed border-zinc-700 bg-[#09090B] px-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddChecklist}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-700 bg-[#16161A] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Item
          </button>
        </div>
      </div>
    </div>
  );
}
