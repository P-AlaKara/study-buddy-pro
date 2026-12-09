// Compact (below `lg`) History Taking / Counselling station: Quit and the
// station timer, four tools (Checklist, Notes, History, Tips), the patient
// with their latest reply, and the interaction beneath. The top stays fixed
// while the prompt cards scroll; Finish task and Send sit in the bottom bar.
import { useId } from "react";
import {
  CircleCheck,
  ClipboardCheck,
  History,
  Lightbulb,
  LoaderCircle,
  NotebookPen,
  Send,
} from "lucide-react";
import { DrAmbrose } from "@/features/case-challenge/components/dr-ambrose";
import { PatientAvatar } from "@/features/case-challenge/components/patient-avatar";
import type { OsceCategory } from "../schema.js";
import {
  BarButton,
  LiveStation,
  LiveTopRow,
  patientDetails,
  StationTools,
} from "./compact-chrome.js";
import type { ConsultationRoomProps } from "./consultation-room.js";
import { TranscriptList } from "./conversation-history.js";
import { FreeFormPanel } from "./free-form-panel.js";
import { HintPanel, useHintRequest } from "./hint-button.js";
import { CurveballNotice, QuestionCards, QuestionCategoryTabs } from "./question-menu.js";
import {
  EXPRESSION_LABEL,
  LearnChecklist,
  TipsSheetContent,
  useSpeakingPulse,
} from "./room-parts.js";
import { ProgressChecklist, ScratchNotes, StationTimer } from "./station-chrome.js";
import { STATION_TYPE_META } from "./station-type-meta.js";
import { conversationTranscript } from "./transcript.js";

export function CompactConsultationRoom({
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
}: ConsultationRoomProps) {
  const formId = useId();
  const busy = pendingCardId !== null || freeFormPending;
  const transcript = conversationTranscript(game);
  const speaking = useSpeakingPulse(game.latestPatientLine, busy);
  const nextNudge = station.nudges[game.nudgesUsed.length];
  const hint = useHintRequest(game.nudgesUsed.length, () => {
    onActivity();
    return onHint();
  });
  const typing = interactionMode === "free_form";
  const curveballPending = game.curveball.status === "pending";
  const TypeIcon = STATION_TYPE_META[station.type].icon;
  const panelTitle =
    station.type === "communication" ? "Talk with your patient" : "Interview the simulated patient";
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

  const top = (
    <>
      <LiveTopRow
        timer={
          <StationTimer
            seconds={game.remainingSeconds}
            label="Consultation time"
            relaxed={mode === "learn"}
          />
        }
      />
      <StationTools
        tools={[
          {
            id: "checklist",
            label: "Checklist",
            icon: ClipboardCheck,
            title: mode === "learn" ? "Your live structure" : "Progress checklist",
            description:
              mode === "learn" ? "A crossed item was undermined by poor technique." : undefined,
            content: () =>
              mode === "learn" ? (
                <LearnChecklist game={game} station={station} bare />
              ) : (
                <ProgressChecklist
                  bare
                  caption="sections touched"
                  items={station.categories.map((entry) => ({
                    id: entry.id,
                    label: entry.label,
                    done: touched.has(entry.id),
                  }))}
                />
              ),
          },
          {
            id: "notes",
            label: "Notes",
            icon: NotebookPen,
            title: "Scratch notes",
            content: () => <ScratchNotes storageKey={`jua-osce-notes:${station.id}`} bare />,
          },
          {
            id: "history",
            label: "History",
            icon: History,
            title: "Conversation history",
            description: `Your consultation with ${station.patient.name}.`,
            badge: transcript.length,
            tourId: "station-history",
            content: () => <TranscriptList open entries={transcript} className="mt-4 space-y-3" />,
          },
          {
            id: "tips",
            label: "Tips",
            icon: Lightbulb,
            title: "Tips",
            tourId: mode === "exam" ? undefined : "station-hint",
            content: (close) => (
              <TipsSheetContent
                mode={mode}
                format={format}
                taskSeconds={station.clockSeconds}
                vivaSeconds={station.vivaSeconds}
                close={close}
                hint={
                  mode !== "exam" ? (
                    <HintPanel
                      mode={mode}
                      used={game.nudgesUsed.length}
                      total={station.nudges.length}
                      nextCost={mode === "learn" ? 0 : (nextNudge?.pointCost ?? 0)}
                      disabled={busy}
                      hint={hint}
                      onActionDone={close}
                    />
                  ) : null
                }
              />
            ),
          },
        ]}
      />

      <section data-osce-tour="station-patient" className="osce-live-patient">
        <div className="osce-live-patient-head">
          <div className="osce-live-avatar">
            <PatientAvatar
              patient={station.patient}
              expression={game.patientExpression}
              respiratoryRate={18}
              reaction={speaking ? "ask" : null}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-700">
              {station.patient.role ?? "Simulated patient"}
            </p>
            <p className="truncate font-display text-base font-black leading-tight">
              {station.patient.name}
            </p>
            <p className="text-xs font-bold text-muted-foreground">
              {patientDetails(station.patient)}
            </p>
            <p className="osce-live-station-chip">
              <TypeIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{station.title}</span>
            </p>
          </div>
        </div>
        <div className="osce-live-bubble" aria-live="polite">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-mint">
            {`Patient · ${EXPRESSION_LABEL[game.patientExpression] ?? "Calm"}`}
          </p>
          {busy ? (
            <p className="mt-1.5 flex items-center gap-2 text-xs font-bold text-muted-foreground">
              <span className="flex gap-1" aria-label="Patient is answering">
                {[0, 1, 2].map((index) => (
                  <span
                    key={index}
                    className="case-typing-dot size-2 rounded-full bg-mint"
                    style={{ animationDelay: `${index * 140}ms` }}
                  />
                ))}
              </span>
              {station.patient.name} is listening…
            </p>
          ) : (
            <p className="mt-1 whitespace-pre-line text-sm font-bold leading-relaxed">
              {`“${game.latestPatientLine}”`}
            </p>
          )}
        </div>
        {examinerMessage && (
          <div className="osce-live-examiner" aria-live="polite">
            <DrAmbrose
              expression={examinerExpression}
              accessory="clipboard"
              className="w-10 shrink-0"
            />
            <p className="min-w-0 text-xs font-bold leading-relaxed">
              <span className="block text-[10px] font-black uppercase tracking-[0.14em] text-amber-800">
                {`Dr. Ambrose · ${mode === "learn" ? "Coach" : "Examiner"}`}
              </span>
              {examinerMessage}
            </p>
          </div>
        )}
      </section>

      <div className="osce-live-panel-head">
        <h2 className="osce-live-panel-title">{panelTitle}</h2>
        {format === "free_form" && (
          <div className="osce-segmented" role="group" aria-label="Interaction mode">
            {(["free_form", "guided"] as const).map((item) => (
              <button
                key={item}
                type="button"
                disabled={busy}
                aria-pressed={interactionMode === item}
                onClick={() => onInteractionModeChange(item)}
              >
                {item === "guided" ? "Guided prompts" : "Type freely"}
              </button>
            ))}
          </div>
        )}
        {!typing &&
          (curveballPending ? (
            <CurveballNotice />
          ) : (
            <QuestionCategoryTabs
              station={station}
              category={category}
              onCategoryChange={(nextCategory: OsceCategory) => {
                onActivity();
                onCategoryChange(nextCategory);
              }}
              className="osce-chip-row"
            />
          ))}
      </div>
    </>
  );

  const bar = (
    <>
      <BarButton onClick={onEnd} disabled={busy} data-osce-tour="station-finish">
        <CircleCheck className="size-[1.1rem]" aria-hidden="true" /> Finish task
      </BarButton>
      {typing && (
        <BarButton
          type="submit"
          form={formId}
          disabled={freeFormPending || !freeFormDraft.trim() || Boolean(freeFormError)}
        >
          {freeFormPending ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Listening…
            </>
          ) : (
            <>
              <Send className="size-4" aria-hidden="true" /> Send
            </>
          )}
        </BarButton>
      )}
    </>
  );

  return (
    <LiveStation
      label={station.title}
      top={top}
      bar={bar}
      className={`osce-room ${typing ? "osce-live-typing" : ""}`}
    >
      <div data-osce-tour="station-interaction" className="osce-live-interaction">
        {typing ? (
          <FreeFormPanel
            liveFormId={formId}
            value={freeFormDraft}
            pending={freeFormPending}
            error={freeFormError}
            onChange={onFreeFormDraftChange}
            onSubmit={onFreeFormSubmit}
            onRetry={onFreeFormRetry}
            onEdit={onFreeFormEdit}
          />
        ) : (
          <QuestionCards
            game={game}
            station={station}
            mode={mode}
            category={category}
            onChoose={onChoose}
            pendingCardId={pendingCardId}
            compact
          />
        )}
      </div>
    </LiveStation>
  );
}
