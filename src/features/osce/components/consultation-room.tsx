// Active History Taking / Counselling station (Guided and Free-form).
// The patient's latest line stays in focus; the transcript opens on demand.
import { Check, ChevronUp, MessageCircleMore } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { DrAmbrose, type AmbroseExpression } from "@/features/case-challenge/components/dr-ambrose";
import { PatientAvatar } from "@/features/case-challenge/components/patient-avatar";
import type { OsceState } from "../engine.js";
import type {
  OsceCard,
  OsceCategory,
  OsceInteractionFormat,
  OsceInteractionMode,
  OsceMode,
  OsceStation,
} from "../schema.js";
import { useOsceTourPage } from "../tour/osce-tour.js";
import { ConversationHistoryButton, ConversationHistorySheet } from "./conversation-history.js";
import { conversationTranscript, useConversationHistory } from "./transcript.js";
import { FreeFormPanel } from "./free-form-panel.js";
import { HintButton, type HintOutcome } from "./hint-button.js";
import { QuestionMenu } from "./question-menu.js";
import {
  FinishButton,
  MeetExaminerBar,
  ProgressChecklist,
  ScratchNotes,
  StationHeader,
  StationRules,
  StationTimer,
} from "./station-chrome.js";

const EXPRESSION_LABEL: Record<string, string> = {
  neutral: "Calm",
  guarded: "Guarded",
  anxious: "Anxious",
  in_pain: "In pain",
  relieved: "Relieved",
  tearful: "Tearful",
  worried: "Worried",
  irritated: "Irritated",
};

/** Animate the patient's mouth briefly while a new reply is "spoken". */
function useSpeakingPulse(line: string, busy: boolean): boolean {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    if (busy || !line) return;
    setSpeaking(true);
    const timer = setTimeout(() => setSpeaking(false), Math.min(4200, 600 + line.length * 38));
    return () => clearTimeout(timer);
  }, [busy, line]);
  return speaking;
}

export function ConsultationRoom({
  game,
  station,
  mode,
  format,
  interactionMode,
  category,
  pendingCardId,
  freeFormPending,
  freeFormDraft,
  freeFormError,
  examinerExpression,
  examinerMessage,
  onCategoryChange,
  onInteractionModeChange,
  onChoose,
  onFreeFormDraftChange,
  onFreeFormSubmit,
  onFreeFormRetry,
  onFreeFormEdit,
  onEnd,
  onHint,
  onActivity,
}: {
  game: OsceState;
  station: OsceStation;
  mode: OsceMode;
  format: OsceInteractionFormat;
  interactionMode: OsceInteractionMode;
  category: OsceCategory;
  pendingCardId: string | null;
  freeFormPending: boolean;
  freeFormDraft: string;
  freeFormError: string | null;
  examinerExpression: AmbroseExpression;
  examinerMessage: string | null;
  onCategoryChange: (category: OsceCategory) => void;
  onInteractionModeChange: (mode: OsceInteractionMode) => void;
  onChoose: (card: OsceCard) => void;
  onFreeFormDraftChange: (value: string) => void;
  onFreeFormSubmit: () => void;
  onFreeFormRetry: () => void;
  onFreeFormEdit: () => void;
  onEnd: () => void;
  /** Request one contextual hint (Practice) or coach tip (Learn). */
  onHint: () => Promise<HintOutcome>;
  onActivity: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const history = useConversationHistory();
  const nextNudge = station.nudges[game.nudgesUsed.length];
  const busy = pendingCardId !== null || freeFormPending;
  useOsceTourPage({
    page: "station",
    stationKind: "conversation",
    stationType: station.type,
    format: interactionMode === "free_form" ? "free_form" : "guided",
    mode,
  });
  const warning =
    game.remainingSeconds <= 30 ? "final" : game.remainingSeconds <= 120 ? "warning" : "default";
  const transcript = conversationTranscript(game);
  const speaking = useSpeakingPulse(game.latestPatientLine, busy);
  const touched = new Set([
    ...game.completedActions.map((action) => action.category),
    ...game.interactions.flatMap((interaction) =>
      interaction.source === "free_form"
        ? interaction.matchedCardIds.map(
            (id) => station.cards.find((card) => card.id === id)?.category ?? "",
          )
        : [],
    ),
  ]);
  const panelTitle =
    station.type === "communication" ? "Talk with your patient" : "Interview the simulated patient";

  const hintButton =
    mode !== "exam" ? (
      <HintButton
        mode={mode}
        used={game.nudgesUsed.length}
        total={station.nudges.length}
        nextCost={mode === "learn" ? 0 : (nextNudge?.pointCost ?? 0)}
        disabled={busy}
        onRequest={() => {
          onActivity();
          return onHint();
        }}
      />
    ) : null;

  const panel = (compact: boolean) => (
    <InteractionPanel
      game={game}
      station={station}
      mode={mode}
      format={format}
      title={panelTitle}
      interactionMode={interactionMode}
      category={category}
      pendingCardId={pendingCardId}
      busy={busy}
      freeFormPending={freeFormPending}
      freeFormDraft={freeFormDraft}
      freeFormError={freeFormError}
      historyCount={transcript.length}
      onOpenHistory={history.show}
      onInteractionModeChange={onInteractionModeChange}
      onCategoryChange={(nextCategory: OsceCategory) => {
        onActivity();
        onCategoryChange(nextCategory);
      }}
      onChoose={(card) => {
        if (compact) setMenuOpen(false);
        onChoose(card);
      }}
      onFreeFormDraftChange={onFreeFormDraftChange}
      onFreeFormSubmit={onFreeFormSubmit}
      onFreeFormRetry={onFreeFormRetry}
      onFreeFormEdit={onFreeFormEdit}
      compact={compact}
    />
  );

  return (
    <main className="osce-shell osce-room mx-auto max-w-7xl pb-24 lg:pb-8">
      <StationHeader
        mode={mode}
        type={station.type}
        title={station.title}
        stage="station"
        format={format}
        tone={warning}
        timer={
          <StationTimer
            seconds={game.remainingSeconds}
            label="Consultation time"
            relaxed={mode === "learn"}
          />
        }
        action={
          <>
            {hintButton}
            <FinishButton
              compact
              label="Finish task"
              onClick={onEnd}
              disabled={busy}
              tourId="station-finish"
            />
          </>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-4">
          <section
            data-osce-tour="station-patient"
            className="clay-card relative overflow-hidden bg-gradient-to-br from-blue-soft via-lavender-soft/60 to-pink-soft p-4 md:p-6"
          >
            <div className="pointer-events-none absolute -bottom-20 left-1/3 size-48 rounded-full bg-mint-soft/80" />
            <div className="relative grid grid-cols-2 items-end gap-3 md:grid-cols-[12rem_minmax(0,1fr)_8.5rem] md:gap-5">
              <div className="col-start-1 row-start-2 md:row-start-1">
                <PatientAvatar
                  patient={station.patient}
                  expression={game.patientExpression}
                  respiratoryRate={18}
                  reaction={speaking ? "ask" : null}
                  className="max-w-32 md:max-w-44"
                />
                <div className="-mt-1 text-center">
                  <p className="text-sm font-black">
                    {station.patient.name} · {station.patient.age}
                  </p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {station.patient.role ?? "Simulated patient"}
                  </p>
                </div>
              </div>

              <div className="col-span-2 col-start-1 row-start-1 self-center md:col-span-1 md:col-start-2">
                <div
                  className="osce-patient-bubble case-speech-bubble min-h-28 rounded-[26px] bg-card p-5 md:min-h-36 md:p-6"
                  aria-live="polite"
                >
                  <p className="text-[10px] font-black uppercase tracking-[0.16em] text-mint">
                    Patient · {EXPRESSION_LABEL[game.patientExpression] ?? "Calm"}
                  </p>
                  {busy ? (
                    <div className="flex min-h-16 flex-col items-center justify-center text-center">
                      <span className="flex gap-1.5" aria-label="Patient is answering">
                        {[0, 1, 2].map((index) => (
                          <span
                            key={index}
                            className="case-typing-dot size-2.5 rounded-full bg-mint"
                            style={{ animationDelay: `${index * 140}ms` }}
                          />
                        ))}
                      </span>
                      <span className="mt-3 text-xs font-bold text-muted-foreground">
                        {station.patient.name} is listening…
                      </span>
                    </div>
                  ) : (
                    <p className="mt-3 whitespace-pre-line text-base font-bold leading-relaxed md:text-lg">
                      “{game.latestPatientLine}”
                    </p>
                  )}
                </div>
              </div>

              <aside className="col-start-2 row-start-2 self-end md:col-start-3 md:row-start-1">
                {examinerMessage && (
                  <div
                    className="osce-examiner-bubble mb-2 rounded-2xl bg-yellow-soft p-3 text-xs font-bold leading-relaxed shadow-sm"
                    aria-live="polite"
                  >
                    {examinerMessage}
                  </div>
                )}
                <DrAmbrose
                  expression={examinerExpression}
                  accessory="clipboard"
                  className="mx-auto w-20 md:w-28"
                />
                <div className="-mt-1 text-center">
                  <p className="text-xs font-black">Dr. Ambrose</p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {mode === "learn" ? "Coach" : "Examiner"}
                  </p>
                </div>
              </aside>
            </div>
          </section>

          <div className="hidden lg:block">{panel(false)}</div>
          <div className="hidden lg:block">
            <MeetExaminerBar vivaSeconds={station.vivaSeconds} onFinish={onEnd} disabled={busy} />
          </div>
        </div>

        <aside className="space-y-4">
          {mode === "learn" ? (
            <LearnChecklist game={game} station={station} />
          ) : (
            <ProgressChecklist
              caption="sections touched"
              items={station.categories.map((entry) => ({
                id: entry.id,
                label: entry.label,
                done: touched.has(entry.id),
              }))}
            />
          )}
          <ScratchNotes storageKey={`medley-osce-notes:${station.id}`} />
          <StationRules
            mode={mode}
            taskSeconds={station.clockSeconds}
            vivaSeconds={station.vivaSeconds}
          />
        </aside>
      </div>

      <button
        type="button"
        data-osce-tour="station-interaction"
        onClick={() => {
          onActivity();
          setMenuOpen(true);
        }}
        className="osce-mobile-launcher clay-button fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-between bg-pink px-5 py-3.5 text-primary-foreground shadow-xl lg:hidden"
      >
        <span className="flex items-center gap-2 text-sm font-black">
          <MessageCircleMore className="size-5" aria-hidden="true" />
          {interactionMode === "guided" ? "Choose what to say or do" : "Type what you would say"}
        </span>
        <ChevronUp className="size-5" aria-hidden="true" />
      </button>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[78dvh] overflow-y-auto rounded-t-[28px] border-0 bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>What will you say or do?</SheetTitle>
            <SheetDescription>Choose what to say or do next.</SheetDescription>
          </SheetHeader>
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-muted" />
          {panel(true)}
          <div className="mt-4 flex justify-end">
            <FinishButton
              label="Finish task · Meet examiner"
              onClick={() => {
                setMenuOpen(false);
                onEnd();
              }}
              disabled={busy}
            />
          </div>
        </SheetContent>
      </Sheet>

      <ConversationHistorySheet
        open={history.open}
        onOpenChange={history.setOpen}
        entries={transcript}
        speakerName={station.patient.name}
      />

      <p className="mt-5 text-center text-xs font-bold text-muted-foreground">
        Educational use only, not medical advice
      </p>
    </main>
  );
}

function InteractionPanel({
  game,
  station,
  mode,
  format,
  title,
  interactionMode,
  category,
  pendingCardId,
  busy,
  freeFormPending,
  freeFormDraft,
  freeFormError,
  historyCount,
  onOpenHistory,
  onInteractionModeChange,
  onCategoryChange,
  onChoose,
  onFreeFormDraftChange,
  onFreeFormSubmit,
  onFreeFormRetry,
  onFreeFormEdit,
  compact = false,
}: {
  game: OsceState;
  station: OsceStation;
  mode: OsceMode;
  format: OsceInteractionFormat;
  title: string;
  interactionMode: OsceInteractionMode;
  category: OsceCategory;
  pendingCardId: string | null;
  busy: boolean;
  freeFormPending: boolean;
  freeFormDraft: string;
  freeFormError: string | null;
  historyCount: number;
  onOpenHistory: () => void;
  onInteractionModeChange: (mode: OsceInteractionMode) => void;
  onCategoryChange: (category: OsceCategory) => void;
  onChoose: (card: OsceCard) => void;
  onFreeFormDraftChange: (value: string) => void;
  onFreeFormSubmit: () => void;
  onFreeFormRetry: () => void;
  onFreeFormEdit: () => void;
  compact?: boolean;
}) {
  return (
    <section
      className={compact ? "" : "clay-card bg-card p-4 md:p-5"}
      aria-label="What will you say or do?"
      data-osce-tour={compact ? undefined : "station-interaction"}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.16em] text-pink">
            <MessageCircleMore className="size-4" aria-hidden="true" /> What will you say or do?
          </p>
          <h2 className="mt-0.5 text-base font-black">{title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {format === "free_form" && (
            <div
              className="inline-flex rounded-full bg-muted p-1 shadow-inner"
              role="group"
              aria-label="Interaction mode"
            >
              {(["free_form", "guided"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  disabled={busy}
                  aria-pressed={interactionMode === item}
                  onClick={() => onInteractionModeChange(item)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-black transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink disabled:opacity-50 ${
                    interactionMode === item
                      ? "bg-foreground text-background shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item === "guided" ? "Guided prompts" : "Type freely"}
                </button>
              ))}
            </div>
          )}
          <span data-osce-tour={compact ? undefined : "station-history"} className="inline-flex">
            <ConversationHistoryButton count={historyCount} onOpen={onOpenHistory} compact />
          </span>
        </div>
      </div>

      {interactionMode === "guided" ? (
        <QuestionMenu
          game={game}
          station={station}
          mode={mode}
          category={category}
          onCategoryChange={onCategoryChange}
          onChoose={onChoose}
          pendingCardId={pendingCardId}
          compact={compact}
          showHeading={false}
        />
      ) : (
        <div className="mt-4">
          <FreeFormPanel
            value={freeFormDraft}
            pending={freeFormPending}
            error={freeFormError}
            onChange={onFreeFormDraftChange}
            onSubmit={onFreeFormSubmit}
            onRetry={onFreeFormRetry}
            onEdit={onFreeFormEdit}
            compact
          />
        </div>
      )}
    </section>
  );
}

function LearnChecklist({ game, station }: { game: OsceState; station: OsceStation }) {
  const penalties = new Set(game.checklistPenalties.map((penalty) => penalty.checklistItemId));
  return (
    <aside className="clay-card h-fit bg-mint-soft p-4">
      <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-800">
        Learn checklist
      </p>
      <h2 className="mt-1 text-sm font-black">Your live structure</h2>
      <p className="mt-1 text-[11px] font-bold text-muted-foreground">
        A crossed item was undermined by poor technique.
      </p>
      <div className="mt-3 max-h-[52dvh] space-y-1.5 overflow-y-auto pr-1">
        {station.checklist.map((item) => {
          const found = Boolean(game.checklistAchievements[item.id]);
          const penalised = penalties.has(item.id);
          return (
            <div
              key={item.id}
              className={`flex items-start gap-2 rounded-2xl p-2 text-[11px] font-bold ${
                found && !penalised
                  ? "bg-card text-foreground shadow-sm"
                  : "bg-background/55 text-muted-foreground"
              }`}
            >
              <span
                className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ${
                  found && !penalised ? "bg-mint text-white" : "bg-muted"
                }`}
                aria-hidden="true"
              >
                {found && !penalised && <Check className="size-3" />}
              </span>
              <span className={penalised ? "line-through" : ""}>{item.label}</span>
              <span className="sr-only">
                {found && !penalised ? "Completed" : penalised ? "Penalised" : "Not completed"}
              </span>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
