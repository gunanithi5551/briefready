import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  LocateFixed,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { ClientQuestion, QuestionPriority } from "../types/briefready";

interface QuestionsTabProps {
  questions: ClientQuestion[];
  hasEdits: boolean;
  onUpdateQuestions: (next: ClientQuestion[]) => void;
  onJumpToAudit: (auditId: string) => void;
  onResetToExtracted: () => void;
}

const PRIORITY_STYLES: Record<QuestionPriority, string> = {
  P1: "border-rose-500/35 bg-rose-500/10 text-rose-300",
  P2: "border-amber-500/35 bg-amber-500/10 text-amber-300",
  P3: "border-zinc-700 bg-zinc-800/80 text-zinc-300",
};

const PRIORITY_LABELS: Record<QuestionPriority, string> = {
  P1: "P1 Blocker",
  P2: "P2 Clarify",
  P3: "P3 Optional",
};

export function QuestionsTab({
  questions,
  hasEdits,
  onUpdateQuestions,
  onJumpToAudit,
  onResetToExtracted,
}: QuestionsTabProps) {
  const [newPriority, setNewPriority] = useState<QuestionPriority>("P1");
  const [newCategory, setNewCategory] = useState("Scope");
  const [newText, setNewText] = useState("");

  const handleAdd = () => {
    const trimmed = newText.trim();
    if (!trimmed) return;
    onUpdateQuestions([
      ...questions,
      {
        id: `q-${Date.now()}`,
        priority: newPriority,
        category: newCategory.trim() || "Scope",
        question: trimmed,
        linked_audit_id: null,
      },
    ]);
    setNewText("");
  };

  const moveQuestion = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= questions.length) return;
    const copy = [...questions];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onUpdateQuestions(copy);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-zinc-400">
          Short, prioritized questions ready to send. Edit priority, wording, or order before copying.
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

      <div className="space-y-2.5">
        {questions.map((q, idx) => (
          <div
            key={q.id}
            className="rounded-lg border border-zinc-800/90 bg-[#0D0D10] p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`Priority for question ${idx + 1}`}
                  value={q.priority}
                  onChange={(e) => {
                    const copy = [...questions];
                    copy[idx] = {
                      ...q,
                      priority: e.target.value as QuestionPriority,
                    };
                    onUpdateQuestions(copy);
                  }}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium focus:outline-none ${
                    PRIORITY_STYLES[q.priority]
                  }`}
                >
                  {(["P1", "P2", "P3"] as QuestionPriority[]).map((p) => (
                    <option key={p} value={p} className="bg-[#111113] text-zinc-100">
                      {PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  aria-label={`Category for question ${idx + 1}`}
                  value={q.category}
                  onChange={(e) => {
                    const copy = [...questions];
                    copy[idx] = { ...q, category: e.target.value };
                    onUpdateQuestions(copy);
                  }}
                  className="w-36 rounded border border-zinc-800 bg-[#111113] px-2 py-0.5 text-xs text-zinc-300 focus:border-zinc-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1">
                {q.linked_audit_id && (
                  <button
                    type="button"
                    onClick={() => onJumpToAudit(q.linked_audit_id!)}
                    className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#16161A] px-2 py-0.5 text-[11px] text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
                    title="Locate linked evidence in original request"
                  >
                    <LocateFixed className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    Evidence
                  </button>
                )}

                <button
                  type="button"
                  aria-label={`Move question ${idx + 1} up`}
                  disabled={idx === 0}
                  onClick={() => moveQuestion(idx, -1)}
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move question ${idx + 1} down`}
                  disabled={idx === questions.length - 1}
                  onClick={() => moveQuestion(idx, 1)}
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove question ${idx + 1}`}
                  onClick={() =>
                    onUpdateQuestions(questions.filter((_, i) => i !== idx))
                  }
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <textarea
              rows={2}
              aria-label={`Question ${idx + 1} text`}
              value={q.question}
              onChange={(e) => {
                const copy = [...questions];
                copy[idx] = { ...q, question: e.target.value };
                onUpdateQuestions(copy);
              }}
              className="mt-2 w-full resize-y rounded-md border border-zinc-800 bg-[#111113] px-2.5 py-1.5 text-xs leading-relaxed text-zinc-100 focus:border-zinc-500 focus:outline-none"
            />
          </div>
        ))}
      </div>

      {/* Add new question */}
      <div className="space-y-2 rounded-lg border border-dashed border-zinc-800 bg-[#0D0D10] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="New question priority"
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as QuestionPriority)}
            className="rounded-md border border-zinc-700 bg-[#111113] px-2 py-1 text-xs text-zinc-200 focus:border-zinc-500 focus:outline-none"
          >
            <option value="P1">P1 Blocker</option>
            <option value="P2">P2 Clarify</option>
            <option value="P3">P3 Optional</option>
          </select>

          <input
            type="text"
            aria-label="New question category"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="Category"
            className="w-36 rounded-md border border-zinc-800 bg-[#111113] px-2.5 py-1 text-xs text-zinc-200 focus:border-zinc-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            aria-label="New client question"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="Add a custom client question…"
            className="min-w-0 flex-1 rounded-md border border-zinc-800 bg-[#09090B] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-700 bg-[#16161A] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Question
          </button>
        </div>
      </div>
    </div>
  );
}
