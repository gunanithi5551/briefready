import { useCallback, useEffect, useRef, useState } from "react";
import { ClipboardCheck, FileText, HelpCircle, ShieldCheck } from "lucide-react";
import { AuditTab } from "./components/AuditTab";
import { BriefChecklistTab } from "./components/BriefChecklistTab";
import { CommandBar } from "./components/CommandBar";
import { EvidencePane } from "./components/EvidencePane";
import { ExportActionBar } from "./components/ExportActionBar";
import { QuestionsTab } from "./components/QuestionsTab";
import { ToastBanner, type ToastMessage } from "./components/ToastBanner";
import { SAMPLE_REQUESTS, type SampleRequest } from "./data/samples";
import type {
  ActiveHighlight,
  AnalyzeReplyResponse,
  AnalyzeResponse,
  AuditItem,
  ChecklistItem,
  ClientQuestion,
  ConflictChoice,
  DraftBrief,
  EditableWorkspaceState,
  ProjectType,
  VagueTerm,
} from "./types/briefready";
import {
  formatClientQuestionsMessage,
  formatDraftBriefMarkdown,
  formatFullMarkdownDocument,
  triggerMarkdownDownload,
} from "./utils/exportMarkdown";
import {
  clearDraftEdits,
  loadDraftEdits,
  loadLastAnalysis,
  loadProjectType,
  saveDraftEdits,
  saveLastAnalysis,
  saveProjectType,
  toEditableState,
} from "./utils/storage";

type RightTabId = "audit" | "brief" | "questions";

const TAB_CONFIG: Array<{ id: RightTabId; label: string }> = [
  { id: "audit", label: "Requirement Audit" },
  { id: "brief", label: "Editable Brief & Checklist" },
  { id: "questions", label: "Client Questions" },
];

export default function App() {
  const [rawInput, setRawInput] = useState<string>("");
  const [analysis, setAnalysis] = useState<AnalyzeResponse | AnalyzeReplyResponse | null>(null);
  const [editable, setEditable] = useState<EditableWorkspaceState | null>(null);
  const [hasEdits, setHasEdits] = useState(false);
  const [isEditingInput, setIsEditingInput] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState<string>("");
  const [isAnalyzingReply, setIsAnalyzingReply] = useState(false);
  const [replyValidationError, setReplyValidationError] = useState<string | null>(null);
  const [activeMessage, setActiveMessage] = useState<1 | 2>(1);
  const [isReplyDrawerOpen, setIsReplyDrawerOpen] = useState(false);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [projectType, setProjectType] = useState<ProjectType>(() =>
    loadProjectType()
  );
  const [activeTab, setActiveTab] = useState<RightTabId>("audit");
  const [activeHighlight, setActiveHighlight] = useState<ActiveHighlight>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const replyAbortRef = useRef<AbortController | null>(null);
  const tabRefs = useRef<Record<RightTabId, HTMLButtonElement | null>>({
    audit: null,
    brief: null,
    questions: null,
  });

  useEffect(() => {
    return () => {
      replyAbortRef.current?.abort();
    };
  }, []);

  // Restore last session and any persisted local edits on load
  useEffect(() => {
    const savedAnalysis = loadLastAnalysis();
    if (!savedAnalysis) return;
    setAnalysis(savedAnalysis);
    setRawInput(savedAnalysis.original_text);
    setIsEditingInput(false);
    if ("client_reply" in savedAnalysis && savedAnalysis.client_reply) {
      setReplyInput(savedAnalysis.client_reply);
      setActiveMessage(2);
    }

    const savedEdits = loadDraftEdits(savedAnalysis.original_text);
    if (savedEdits) {
      setEditable(savedEdits);
      setHasEdits(true);
    } else {
      setEditable(toEditableState(savedAnalysis));
      setHasEdits(false);
    }
  }, []);

  const showToast = useCallback((text: string) => {
    setToast({ id: Date.now(), text });
  }, []);

  const handleProjectTypeChange = useCallback((next: ProjectType) => {
    setProjectType(next);
    saveProjectType(next);
  }, []);

  const runAnalysis = useCallback(
    async (
      textToAnalyze: string,
      sampleId: string | null,
      overrideProjectType?: ProjectType
    ) => {
      const effectiveProjectType = overrideProjectType ?? projectType;
      if (!textToAnalyze || !textToAnalyze.trim()) {
        setValidationError("Paste a client project request before analyzing.");
        return;
      }
      if (textToAnalyze.length > 15000) {
        setValidationError("Request must be 15,000 characters or fewer.");
        return;
      }

      replyAbortRef.current?.abort();
      setValidationError(null);
      setReplyValidationError(null);
      setReplyInput("");
      setIsReplyDrawerOpen(false);
      setActiveMessage(1);
      setIsLoading(true);
      setActiveSampleId(sampleId);

      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            raw_request: textToAnalyze,
            project_type: effectiveProjectType,
          }),
        });

      if (!response.ok) {
        let message = `Analysis failed (${response.status})`;
        try {
          const errJson = await response.json();
          if (typeof errJson?.detail === "string") {
            message = errJson.detail;
          } else if (Array.isArray(errJson?.detail) && errJson.detail[0]?.msg) {
            message = errJson.detail[0].msg;
          }
        } catch {
          // Keep generic error message
        }
        setValidationError(message);
        return;
      }

      const data = (await response.json()) as AnalyzeResponse;
      setAnalysis(data);
      saveLastAnalysis(data);

      const savedEdits = loadDraftEdits(data.original_text);
      if (savedEdits) {
        setEditable(savedEdits);
        setHasEdits(true);
      } else {
        setEditable(toEditableState(data));
        setHasEdits(false);
      }

      setIsEditingInput(false);
      setActiveHighlight(null);
      setActiveTab("audit");
    } catch {
      setValidationError("Unable to reach the BriefReady API. Ensure the backend server is running.");
    } finally {
      setIsLoading(false);
    }
  }, [projectType]);

  const runReplyAnalysis = useCallback(
    async (overrideText?: string) => {
      if (!analysis || isAnalyzingReply) return;
      const textToAnalyze = overrideText ?? replyInput;

      if (!textToAnalyze || !textToAnalyze.trim()) {
        setReplyValidationError("Paste a client reply before analyzing.");
        return;
      }
      if (Array.from(textToAnalyze).length > 15000) {
        setReplyValidationError("Client reply must be 15,000 characters or fewer.");
        return;
      }

      replyAbortRef.current?.abort();
      const controller = new AbortController();
      replyAbortRef.current = controller;

      setReplyValidationError(null);
      setIsAnalyzingReply(true);

      try {
        const response = await fetch("/api/analyze/reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            original_request: analysis.original_text,
            current_analysis: analysis,
            client_reply: textToAnalyze,
            project_type: projectType,
          }),
        });

        if (!response.ok) {
          let message = `Reply analysis failed (${response.status})`;
          try {
            const errJson = await response.json();
            if (typeof errJson?.detail === "string") {
              message = errJson.detail;
            } else if (Array.isArray(errJson?.detail) && errJson.detail[0]?.msg) {
              message = errJson.detail[0].msg;
            }
          } catch {
            // Keep generic error message
          }
          setReplyValidationError(message);
          return;
        }

        const data = (await response.json()) as AnalyzeReplyResponse;
        setAnalysis(data);
        saveLastAnalysis(data);

        const nextEditable = toEditableState(data);
        setEditable(nextEditable);
        saveDraftEdits(data.original_text, nextEditable);
        setHasEdits(false);

        setIsEditingInput(false);
        setIsReplyDrawerOpen(false);
        setActiveMessage(2);
        setActiveHighlight(null);
        setActiveTab("audit");
        showToast("Client reply merged into Brief Evolution");
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setReplyValidationError(
          "Unable to reach the BriefReady API. Ensure the backend server is running."
        );
      } finally {
        setIsAnalyzingReply(false);
      }
    },
    [analysis, isAnalyzingReply, projectType, replyInput, showToast]
  );

  const matchingSample = activeSampleId
    ? SAMPLE_REQUESTS.find((s) => s.id === activeSampleId) ?? null
    : null;

  const handleLoadSampleReply = () => {
    if (!matchingSample) return;
    setReplyInput(matchingSample.sampleReply);
    setReplyValidationError(null);
    void runReplyAnalysis(matchingSample.sampleReply);
  };

  const handleSelectSample = (sample: SampleRequest) => {
    setRawInput(sample.text);
    setValidationError(null);
    void runAnalysis(sample.text, sample.id);
  };

  const handleResetWorkspace = () => {
    replyAbortRef.current?.abort();
    if (analysis) {
      clearDraftEdits(analysis.original_text);
    }
    saveLastAnalysis(null);
    setAnalysis(null);
    setEditable(null);
    setHasEdits(false);
    setRawInput("");
    setReplyInput("");
    setReplyValidationError(null);
    setIsReplyDrawerOpen(false);
    setActiveMessage(1);
    setActiveSampleId(null);
    setActiveHighlight(null);
    setValidationError(null);
    setIsEditingInput(true);
  };

  const persistEditable = (next: EditableWorkspaceState) => {
    setEditable(next);
    setHasEdits(true);
    if (analysis) {
      saveDraftEdits(analysis.original_text, next);
    }
  };

  const handleUpdateBrief = (draft_brief: DraftBrief) => {
    if (!editable) return;
    persistEditable({ ...editable, draft_brief });
  };

  const handleUpdateChecklist = (checklist: ChecklistItem[]) => {
    if (!editable) return;
    persistEditable({ ...editable, checklist });
  };

  const handleUpdateQuestions = (client_questions: ClientQuestion[]) => {
    if (!editable) return;
    persistEditable({ ...editable, client_questions });
  };

  const handleResetToExtracted = () => {
    if (!analysis) return;
    clearDraftEdits(analysis.original_text);
    setEditable(toEditableState(analysis));
    setHasEdits(false);
    showToast("Restored extracted brief, checklist, and questions");
  };

  const handleResolveConflict = (item: AuditItem, choice: ConflictChoice) => {
    if (!editable || !analysis) return;

    const evolutionDiff =
      "evolution_diff" in analysis && Array.isArray(analysis.evolution_diff)
        ? analysis.evolution_diff
        : [];
    const matchingDiff = evolutionDiff.find(
      (d) => d.category === item.category && d.change_type === "conflict"
    );

    const chosenValue =
      choice === "msg1"
        ? matchingDiff?.previous_value || item.conflict_details?.msg1_quote || ""
        : matchingDiff?.new_value || item.conflict_details?.msg2_quote || "";

    const nextBrief: DraftBrief = {
      ...editable.draft_brief,
      deliverables: [...editable.draft_brief.deliverables],
      confirmed_features: [...editable.draft_brief.confirmed_features],
    };

    if (chosenValue) {
      switch (item.category) {
        case "Constraints":
          nextBrief.constraints = chosenValue;
          break;
        case "Timeline":
          nextBrief.timeline = chosenValue;
          break;
        case "Responsibilities":
          nextBrief.responsibilities = chosenValue;
          break;
        case "Definition of Done":
          nextBrief.definition_of_done = chosenValue;
          break;
        case "Deliverables":
          nextBrief.deliverables = [chosenValue];
          break;
        case "Features":
          nextBrief.confirmed_features = [chosenValue];
          break;
      }
    }

    persistEditable({
      ...editable,
      draft_brief: nextBrief,
      conflict_choices: {
        ...(editable.conflict_choices ?? {}),
        [item.id]: choice,
      },
    });
    showToast(
      `Updated ${item.category} using ${choice === "msg1" ? "Msg 1" : "Msg 2"}`
    );
  };

  const handleJumpToAudit = (auditId: string, message: 1 | 2 = 1) => {
    setIsEditingInput(false);
    setActiveMessage(message);
    setActiveHighlight({ kind: "audit", id: auditId, message, nonce: Date.now() });
  };

  const handleJumpToSpan = (
    message: 1 | 2,
    start: number,
    end: number,
    variant: "emerald" | "amber" | "rose" = "emerald"
  ) => {
    setIsEditingInput(false);
    setActiveMessage(message);
    setActiveHighlight({
      kind: "span",
      message,
      start,
      end,
      variant,
      nonce: Date.now(),
    });
  };

  const handleJumpToVagueTerm = (term: VagueTerm) => {
    setIsEditingInput(false);
    setActiveMessage(1);
    setActiveHighlight({
      kind: "vague",
      start: term.start,
      end: term.end,
      message: 1,
      nonce: Date.now(),
    });
  };

  const handleSelectAuditFromText = (auditId: string) => {
    const item = analysis?.audit_items.find((a) => a.id === auditId);
    const targetMsg: 1 | 2 = item?.source_message === 2 ? 2 : 1;
    setActiveTab("audit");
    setActiveHighlight({
      kind: "audit",
      id: auditId,
      message: targetMsg,
      nonce: Date.now(),
    });
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied to clipboard`);
    } catch {
      showToast(`Clipboard unavailable — use Download .md instead`);
    }
  };

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % TAB_CONFIG.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + TAB_CONFIG.length) % TAB_CONFIG.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TAB_CONFIG.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    const nextTab = TAB_CONFIG[nextIndex].id;
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#09090B] text-zinc-100">
      <CommandBar
        mode={analysis?.mode ?? null}
        processingMs={analysis?.processing_ms ?? null}
        isLoading={isLoading}
        activeSampleId={activeSampleId}
        onSelectSample={handleSelectSample}
      />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col px-4 py-4 sm:px-6 sm:py-5">
        <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          {/* Left Pane — Original Request & Live Evidence Highlighter */}
          <EvidencePane
            rawInput={rawInput}
            onRawInputChange={(val) => {
              setRawInput(val);
              if (validationError) setValidationError(null);
            }}
            analysis={analysis}
            isEditing={isEditingInput}
            isLoading={isLoading}
            validationError={validationError}
            activeHighlight={activeHighlight}
            onAnalyze={() => void runAnalysis(rawInput, activeSampleId)}
            onToggleEdit={setIsEditingInput}
            onResetWorkspace={handleResetWorkspace}
            onSelectAuditFromText={handleSelectAuditFromText}
            replyInput={replyInput}
            onReplyInputChange={(val) => {
              setReplyInput(val);
              if (replyValidationError) setReplyValidationError(null);
            }}
            isAnalyzingReply={isAnalyzingReply}
            replyValidationError={replyValidationError}
            activeMessage={activeMessage}
            onActiveMessageChange={setActiveMessage}
            isReplyDrawerOpen={isReplyDrawerOpen}
            onToggleReplyDrawer={setIsReplyDrawerOpen}
            matchingSampleReply={matchingSample?.sampleReply ?? null}
            onAnalyzeReply={(overrideText) => void runReplyAnalysis(overrideText)}
            onLoadSampleReply={handleLoadSampleReply}
            projectType={projectType}
            onProjectTypeChange={handleProjectTypeChange}
            onReanalyzeWithProfile={(profile) =>
              void runAnalysis(
                analysis?.original_text ?? rawInput,
                activeSampleId,
                profile
              )
            }
          />

          {/* Right Pane — 3-Tab Analysis Workbench + Sticky Export Bar */}
          <section
            aria-label="Scope audit, editable brief, and client questions"
            className="flex min-w-0 flex-col rounded-xl border border-zinc-800 bg-[#111113]"
          >
            <div
              role="tablist"
              aria-label="Analysis views"
              className="flex overflow-x-auto border-b border-zinc-800/90 px-3 pt-2"
            >
              {TAB_CONFIG.map((tab, index) => {
                const selected = activeTab === tab.id;
                const badgeCount =
                  tab.id === "audit"
                    ? analysis?.audit_items.length
                    : tab.id === "brief"
                    ? editable?.checklist.length
                    : editable?.client_questions.length;

                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    id={`tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                    className={`relative flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 py-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                      selected
                        ? "text-zinc-100 after:absolute after:inset-x-2 after:bottom-0 after:border-b-2 after:border-emerald-400"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {tab.id === "audit" && (
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {tab.id === "brief" && (
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {tab.id === "questions" && (
                      <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{tab.label}</span>
                    {badgeCount !== undefined && (
                      <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 tabular-nums">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pane-scroll flex-1 overflow-y-auto p-4 lg:max-h-[calc(100dvh-230px)]">
              {!analysis || !editable ? (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center rounded-lg border border-dashed border-zinc-800/90 bg-[#0D0D10] px-6 py-10 text-center">
                  <ClipboardCheck
                    className="h-8 w-8 text-zinc-600"
                    aria-hidden="true"
                  />
                  <h2 className="mt-3 text-sm font-semibold text-zinc-200">
                    Paste a client request or choose a Sample above
                  </h2>
                  <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
                    BriefReady audits 6 scope dimensions, highlights vague language directly
                    on the original text, locks unconfirmed fields to{" "}
                    <span className="font-mono text-zinc-200">To be confirmed</span>, and
                    builds ready-to-send client questions.
                  </p>
                </div>
              ) : (
                <>
                  <div
                    role="tabpanel"
                    aria-labelledby="tab-audit"
                    hidden={activeTab !== "audit"}
                    tabIndex={activeTab === "audit" ? 0 : undefined}
                  >
                    <AuditTab
                      auditItems={analysis.audit_items}
                      vagueTerms={analysis.vague_terms}
                      activeHighlight={activeHighlight}
                      onJumpToAudit={handleJumpToAudit}
                      onJumpToVagueTerm={handleJumpToVagueTerm}
                      evolutionDiff={
                        "evolution_diff" in analysis ? analysis.evolution_diff : []
                      }
                      evolutionSummary={
                        "evolution_summary" in analysis
                          ? analysis.evolution_summary
                          : null
                      }
                      conflictChoices={editable.conflict_choices ?? {}}
                      onResolveConflict={handleResolveConflict}
                      onJumpToSpan={handleJumpToSpan}
                      riskAssessment={analysis.risk_assessment ?? null}
                      activeProjectType={analysis.active_project_type}
                    />
                  </div>

                  <div
                    role="tabpanel"
                    aria-labelledby="tab-brief"
                    hidden={activeTab !== "brief"}
                    tabIndex={activeTab === "brief" ? 0 : undefined}
                  >
                    <BriefChecklistTab
                      draftBrief={editable.draft_brief}
                      checklist={editable.checklist}
                      hasEdits={hasEdits}
                      onUpdateBrief={handleUpdateBrief}
                      onUpdateChecklist={handleUpdateChecklist}
                      onResetToExtracted={handleResetToExtracted}
                    />
                  </div>

                  <div
                    role="tabpanel"
                    aria-labelledby="tab-questions"
                    hidden={activeTab !== "questions"}
                    tabIndex={activeTab === "questions" ? 0 : undefined}
                  >
                    <QuestionsTab
                      questions={editable.client_questions}
                      hasEdits={hasEdits}
                      onUpdateQuestions={handleUpdateQuestions}
                      onJumpToAudit={handleJumpToAudit}
                      onJumpToSpan={handleJumpToSpan}
                      onResetToExtracted={handleResetToExtracted}
                    />
                  </div>
                </>
              )}
            </div>

            {analysis && editable && (
              <ExportActionBar
                disabled={!editable}
                onCopyBrief={() =>
                  void copyToClipboard(
                    formatDraftBriefMarkdown(editable),
                    "Draft Brief (Markdown)"
                  )
                }
                onCopyQuestions={() =>
                  void copyToClipboard(
                    formatClientQuestionsMessage(editable.client_questions),
                    "Client Questions message"
                  )
                }
                onDownloadMarkdown={() => {
                  triggerMarkdownDownload(
                    "briefready-draft.md",
                    formatFullMarkdownDocument(
                      editable,
                      analysis.original_text,
                      analysis.mode,
                      "client_reply" in analysis ? analysis.client_reply : null
                    )
                  );
                  showToast("Downloaded briefready-draft.md");
                }}
              />
            )}
          </section>
        </div>
      </main>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
