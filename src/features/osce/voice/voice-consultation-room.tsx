// Live-voice consultation: the patient sits opposite the student, and the
// screen shows only who is speaking and a brief live caption. The full
// transcript lives behind the Conversation history button.
import {
  Captions,
  CaptionsOff,
  FileText,
  History,
  Lightbulb,
  ListChecks,
  LoaderCircle,
  Mic,
  MicOff,
  NotebookPen,
  PhoneOff,
  RefreshCw,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import { PatientAvatar } from "@/features/case-challenge/components/patient-avatar";
import { Slider } from "@/components/ui/slider";
import { useCompactLayout } from "@/hooks/use-compact-layout";
import type { OsceMode, OsceStation, PatientExpression } from "../schema.js";
import {
  BarButton,
  LiveStation,
  LiveTopRow,
  patientDetails,
  StationTools,
} from "../components/compact-chrome.js";
import {
  ConversationHistoryButton,
  ConversationHistorySheet,
  TranscriptList,
} from "../components/conversation-history.js";
import { useConversationHistory, type TranscriptEntry } from "../components/transcript.js";
import {
  HintButton,
  HintPanel,
  useHintRequest,
  type HintOutcome,
} from "../components/hint-button.js";
import { TipsSheetContent } from "../components/room-parts.js";
import {
  FinishButton,
  ScratchNotes,
  StationHeader,
  StationRules,
  StationTimer,
} from "../components/station-chrome.js";
import { useOsceTourPage } from "../tour/osce-tour.js";
import type { RealtimeVoice } from "./use-realtime-voice.js";

const WAVE_BARS = 28;

function stateCopy(voice: RealtimeVoice, patientFirstName: string, started: boolean) {
  if (voice.status === "connecting")
    return { headline: `Connecting you with ${patientFirstName}…`, chip: "Connecting" };
  if (voice.status === "reconnecting") return { headline: "Reconnecting…", chip: "Reconnecting" };
  if (voice.status === "interrupted") return { headline: "Connection interrupted", chip: "Paused" };
  if (voice.status === "error") return { headline: "Voice is unavailable", chip: "Unavailable" };
  if (voice.status !== "live")
    return { headline: "Ready for a one-on-one consultation", chip: "Ready to connect" };
  if (voice.micMuted) return { headline: "Your microphone is muted", chip: "Listening" };
  switch (voice.activity) {
    case "student_speaking":
      return { headline: `${patientFirstName} is listening…`, chip: "Listening" };
    case "processing":
      return { headline: `${patientFirstName} is thinking…`, chip: "Thinking" };
    case "patient_speaking":
      return { headline: `${patientFirstName} is speaking`, chip: "Speaking" };
    default:
      return {
        headline: started ? "Your turn — speak naturally" : "Greet your patient to begin",
        chip: "Listening",
      };
  }
}

type VoiceRoomProps = {
  station: OsceStation;
  mode: OsceMode;
  voice: RealtimeVoice;
  remainingSeconds: number;
  expression: PatientExpression;
  captions: boolean;
  onCaptionsChange: (value: boolean) => void;
  history: TranscriptEntry[];
  assessing: boolean;
  assessError: string | null;
  onBegin: () => void;
  onEnd: () => void;
  onRetryAssessment: () => void;
  onSwitchToGuided: () => void;
  hintsUsed: number;
  onHint: () => Promise<HintOutcome>;
};

export function VoiceConsultationRoom({
  station,
  mode,
  voice,
  remainingSeconds,
  expression,
  captions,
  onCaptionsChange,
  history,
  assessing,
  assessError,
  onBegin,
  onEnd,
  onRetryAssessment,
  onSwitchToGuided,
  hintsUsed,
  onHint,
}: VoiceRoomProps) {
  const sheet = useConversationHistory();
  useOsceTourPage({
    page: "station",
    stationKind: "conversation",
    stationType: station.type,
    format: "voice",
    mode,
  });
  const nextNudge = station.nudges[hintsUsed];
  const firstName =
    station.patient.name.replace(/^(Mr|Mrs|Ms|Dr)\s+/, "").split(" ")[0] ?? "The patient";
  const started = voice.transcript.length > 0;
  const copy = stateCopy(voice, firstName, started);
  const live = voice.status === "live";
  const patientSpeaking = live && voice.activity === "patient_speaking";
  const studentSpeaking = live && voice.activity === "student_speaking" && !voice.micMuted;
  const waveLevel = patientSpeaking
    ? voice.levels.patient
    : studentSpeaking
      ? voice.levels.mic
      : 0.04;
  const paused = voice.status === "interrupted" || voice.status === "reconnecting";
  const warning =
    remainingSeconds <= 30 ? "final" : remainingSeconds <= 120 ? "warning" : "default";
  const compact = useCompactLayout();

  if (compact) {
    return (
      <CompactVoiceRoom
        station={station}
        mode={mode}
        voice={voice}
        remainingSeconds={remainingSeconds}
        expression={expression}
        captions={captions}
        onCaptionsChange={onCaptionsChange}
        history={history}
        assessing={assessing}
        assessError={assessError}
        onBegin={onBegin}
        onEnd={onEnd}
        onRetryAssessment={onRetryAssessment}
        onSwitchToGuided={onSwitchToGuided}
        hintsUsed={hintsUsed}
        onHint={onHint}
      />
    );
  }

  return (
    <main className="osce-shell osce-room osce-voice mx-auto max-w-7xl pb-8">
      <StationHeader
        mode={mode}
        type={station.type}
        title={station.title}
        stage="station"
        format="voice"
        tone={warning}
        timer={
          <StationTimer seconds={remainingSeconds} label="Consultation time" relaxed={paused} />
        }
        action={
          <>
            {mode !== "exam" && (
              <HintButton
                mode={mode}
                used={hintsUsed}
                total={station.nudges.length}
                nextCost={mode === "learn" ? 0 : (nextNudge?.pointCost ?? 0)}
                disabled={assessing}
                onRequest={onHint}
              />
            )}
            <FinishButton
              compact
              label="End consultation"
              onClick={onEnd}
              disabled={assessing}
              tourId="station-finish"
            />
          </>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-4">
          <section
            className="clay-card relative overflow-hidden bg-gradient-to-br from-blue-soft via-lavender-soft to-pink-soft p-4 md:p-6"
            aria-label="One-on-one consultation"
          >
            <div className="pointer-events-none absolute -bottom-24 left-1/3 size-56 rounded-full bg-mint-soft/70" />
            <div className="relative grid items-center gap-4 md:grid-cols-[15rem_minmax(0,1fr)_10rem]">
              <figure
                data-osce-tour="station-patient"
                className="rounded-[26px] bg-card/80 p-3 text-center shadow-sm"
              >
                <div className={`osce-voice-patient ${studentSpeaking ? "is-listening" : ""}`}>
                  <PatientAvatar
                    patient={station.patient}
                    expression={expression}
                    respiratoryRate={16}
                    reaction={patientSpeaking ? "ask" : null}
                    className="max-w-44"
                  />
                </div>
                <figcaption className="mt-1">
                  <p className="text-sm font-black">
                    {station.patient.name}, {station.patient.age}
                  </p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {station.patient.role ?? "Simulated patient"}
                  </p>
                  <span
                    className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-black ${live ? "bg-mint-soft text-emerald-800" : paused ? "bg-yellow-soft text-amber-900" : "bg-muted text-muted-foreground"}`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${live ? "bg-mint" : paused ? "bg-yellow" : "bg-muted-foreground"}`}
                      aria-hidden="true"
                    />
                    {copy.chip}
                  </span>
                </figcaption>
              </figure>

              <div className="flex min-w-0 flex-col items-center text-center">
                <span className="rounded-full bg-card/85 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-pink shadow-sm">
                  One-on-one consultation
                </span>
                <div
                  className={`osce-voice-wave mt-5 ${patientSpeaking ? "is-patient" : studentSpeaking ? "is-student" : ""}`}
                  style={{ ["--wave-level" as string]: waveLevel.toFixed(3) }}
                  aria-hidden="true"
                >
                  {Array.from({ length: WAVE_BARS }, (_, index) => (
                    <span key={index} style={{ ["--i" as string]: index }} />
                  ))}
                </div>
                <p className="mt-4 text-lg font-black md:text-xl" aria-live="polite">
                  {copy.headline}
                </p>
                <div className="mt-3 min-h-14 w-full max-w-xl">
                  {captions && voice.caption && live ? (
                    <p
                      className={`mx-auto line-clamp-3 rounded-2xl px-4 py-2.5 text-sm font-bold leading-relaxed shadow-sm ${voice.caption.speaker === "patient" ? "bg-card" : "bg-pink-soft/90"}`}
                      aria-live="polite"
                    >
                      <span className="sr-only">
                        {voice.caption.speaker === "patient" ? `${firstName}: ` : "You: "}
                      </span>
                      {voice.caption.text.length > 220
                        ? `…${voice.caption.text.slice(-220)}`
                        : voice.caption.text}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mx-auto flex w-36 flex-col items-center text-center md:w-full">
                <div
                  className={`osce-voice-you grid aspect-square w-28 place-items-center rounded-[28px] bg-lavender-soft shadow-inner ${studentSpeaking ? "is-speaking" : ""}`}
                  style={{ ["--mic-level" as string]: voice.levels.mic.toFixed(3) }}
                >
                  <span className="text-2xl font-black tracking-wider text-violet-800">YOU</span>
                  {voice.micMuted ? (
                    <MicOff className="size-5 text-rose-700" aria-hidden="true" />
                  ) : (
                    <Mic className="size-5 text-violet-800" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-2 text-xs font-black">You</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Student clinician
                </p>
                <span
                  className={`mt-1.5 rounded-full px-2.5 py-1 text-[10px] font-black ${voice.micMuted ? "bg-pink-soft text-rose-800" : live ? "bg-mint-soft text-emerald-800" : "bg-muted text-muted-foreground"}`}
                >
                  {voice.micMuted
                    ? "Microphone muted"
                    : live
                      ? "Microphone on"
                      : "Microphone ready"}
                </span>
              </div>
            </div>
          </section>

          <section
            data-osce-tour="station-voice-controls"
            className="clay-card bg-card p-4 md:p-5"
            aria-labelledby="voice-controls-title"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-pink">
                  Live patient consultation
                </p>
                <h2 id="voice-controls-title" className="text-base font-black">
                  Your conversation
                </h2>
              </div>
              <span data-osce-tour="station-history" className="inline-flex">
                <ConversationHistoryButton
                  count={voice.transcript.length}
                  onOpen={sheet.show}
                  compact
                />
              </span>
            </div>

            {(voice.status === "idle" || voice.status === "error") && (
              <div className="mt-4 rounded-[20px] bg-pink-soft/60 p-4">
                {voice.error ? (
                  <p
                    className="flex items-start gap-2 text-sm font-bold text-rose-900"
                    role="alert"
                  >
                    <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {voice.error}
                  </p>
                ) : (
                  <p className="text-sm font-bold">
                    The clock starts when the patient is connected. Greet {firstName} as you would
                    in clinic.
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onBegin}
                    className="clay-button inline-flex items-center gap-2 bg-pink px-5 py-2.5 text-sm font-black text-primary-foreground"
                  >
                    <Mic className="size-4" aria-hidden="true" />{" "}
                    {voice.status === "error" ? "Try again" : "Begin consultation"}
                  </button>
                  <button
                    type="button"
                    onClick={onSwitchToGuided}
                    className="clay-button inline-flex items-center gap-2 bg-card px-4 py-2.5 text-xs font-black"
                  >
                    <ListChecks className="size-4" aria-hidden="true" /> Switch to Guided
                  </button>
                </div>
              </div>
            )}

            {voice.status === "connecting" && (
              <p
                className="mt-4 flex items-center gap-2 rounded-[20px] bg-muted p-4 text-sm font-bold"
                role="status"
              >
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Connecting — the
                clock is paused.
              </p>
            )}

            {paused && (
              <div className="mt-4 rounded-[20px] bg-yellow-soft p-4" role="alert">
                <p className="flex items-center gap-2 text-sm font-black">
                  <WifiOff className="size-4" aria-hidden="true" />
                  {voice.status === "reconnecting"
                    ? "Reconnecting to the patient…"
                    : "The connection was interrupted."}
                </p>
                <p className="mt-1 text-xs font-bold text-muted-foreground">
                  The station clock is paused.{" "}
                  {voice.error ?? "Nothing is said for you while you're disconnected."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void voice.reconnect()}
                    disabled={voice.status === "reconnecting"}
                    className="clay-button inline-flex items-center gap-2 bg-card px-4 py-2 text-xs font-black disabled:opacity-60"
                  >
                    <RefreshCw className="size-4" aria-hidden="true" /> Reconnect
                  </button>
                  <button
                    type="button"
                    onClick={onSwitchToGuided}
                    className="clay-button inline-flex items-center gap-2 bg-foreground px-4 py-2 text-xs font-black text-background"
                  >
                    <ListChecks className="size-4" aria-hidden="true" /> Continue in Guided
                  </button>
                </div>
              </div>
            )}

            {live && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={voice.micMuted}
                  onClick={() => voice.setMicMuted(!voice.micMuted)}
                  className={`clay-button inline-flex items-center gap-2 px-4 py-2.5 text-xs font-black ${voice.micMuted ? "bg-pink text-primary-foreground" : "bg-card"}`}
                >
                  {voice.micMuted ? (
                    <MicOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Mic className="size-4" aria-hidden="true" />
                  )}
                  {voice.micMuted ? "Unmute" : "Mute"}
                </button>
                <div className="flex items-center gap-2 rounded-full bg-muted px-3 py-1.5">
                  <button
                    type="button"
                    aria-pressed={voice.patientMuted}
                    aria-label={voice.patientMuted ? "Unmute patient" : "Mute patient"}
                    onClick={() => voice.setPatientMuted(!voice.patientMuted)}
                    className="rounded-full p-1 hover:bg-card"
                  >
                    {voice.patientMuted ? (
                      <VolumeX className="size-4" aria-hidden="true" />
                    ) : (
                      <Volume2 className="size-4" aria-hidden="true" />
                    )}
                  </button>
                  <Slider
                    value={[Math.round(voice.volume * 100)]}
                    onValueChange={([value]) => voice.setVolume((value ?? 90) / 100)}
                    max={100}
                    step={5}
                    className="w-24"
                    aria-label="Patient volume"
                  />
                </div>
                <button
                  type="button"
                  aria-pressed={captions}
                  onClick={() => onCaptionsChange(!captions)}
                  className="clay-button inline-flex items-center gap-2 bg-card px-4 py-2.5 text-xs font-black"
                >
                  {captions ? (
                    <Captions className="size-4" aria-hidden="true" />
                  ) : (
                    <CaptionsOff className="size-4" aria-hidden="true" />
                  )}
                  Captions {captions ? "on" : "off"}
                </button>
                <button
                  type="button"
                  onClick={onEnd}
                  className="clay-button ml-auto inline-flex items-center gap-2 bg-foreground px-4 py-2.5 text-xs font-black text-background"
                >
                  <PhoneOff className="size-4" aria-hidden="true" /> End consultation
                </button>
              </div>
            )}

            {assessing && (
              <p
                className="mt-4 flex items-center gap-2 rounded-[20px] bg-lavender-soft p-4 text-sm font-bold"
                role="status"
              >
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Dr. Ambrose is
                reviewing your consultation…
              </p>
            )}
            {assessError && !assessing && (
              <div className="mt-4 rounded-[20px] bg-pink-soft p-4" role="alert">
                <p className="text-sm font-bold text-rose-900">{assessError}</p>
                <button
                  type="button"
                  onClick={onRetryAssessment}
                  className="clay-button mt-2 inline-flex items-center gap-2 bg-card px-4 py-2 text-xs font-black"
                >
                  <RefreshCw className="size-4" aria-hidden="true" /> Try again
                </button>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="clay-card bg-card p-4">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-pink">
              Your station
            </p>
            <p className="mt-1 text-sm font-black">{station.stationTask}</p>
            <ul className="mt-2 space-y-1 text-xs font-semibold text-muted-foreground">
              {station.restrictions.map((restriction) => (
                <li key={restriction}>• {restriction}</li>
              ))}
            </ul>
          </section>
          <ScratchNotes storageKey={`jua-osce-notes:${station.id}`} />
          <StationRules
            mode={mode}
            taskSeconds={station.clockSeconds}
            vivaSeconds={station.vivaSeconds}
          />
        </aside>
      </div>

      <ConversationHistorySheet
        open={sheet.open}
        onOpenChange={sheet.setOpen}
        entries={history}
        speakerName={station.patient.name}
        responderLabel={firstName}
      />
    </main>
  );
}

/**
 * Below `lg`: Quit + consultation timer and four tools (Task, Notes, History,
 * Tips) fixed at the top; the patient, the live waveform and the voice
 * controls scroll beneath; End consultation and the main voice action
 * (Begin / Mute / Reconnect) sit in the bottom bar.
 */
function CompactVoiceRoom({
  station,
  mode,
  voice,
  remainingSeconds,
  expression,
  captions,
  onCaptionsChange,
  history,
  assessing,
  assessError,
  onBegin,
  onEnd,
  onRetryAssessment,
  onSwitchToGuided,
  hintsUsed,
  onHint,
}: VoiceRoomProps) {
  const hint = useHintRequest(hintsUsed, onHint);
  const nextNudge = station.nudges[hintsUsed];
  const firstName =
    station.patient.name.replace(/^(Mr|Mrs|Ms|Dr)\s+/, "").split(" ")[0] ?? "The patient";
  const started = voice.transcript.length > 0;
  const copy = stateCopy(voice, firstName, started);
  const live = voice.status === "live";
  const patientSpeaking = live && voice.activity === "patient_speaking";
  const studentSpeaking = live && voice.activity === "student_speaking" && !voice.micMuted;
  const waveLevel = patientSpeaking
    ? voice.levels.patient
    : studentSpeaking
      ? voice.levels.mic
      : 0.04;
  const paused = voice.status === "interrupted" || voice.status === "reconnecting";
  const ready = voice.status === "idle" || voice.status === "error";

  const top = (
    <>
      <LiveTopRow
        timer={
          <StationTimer seconds={remainingSeconds} label="Consultation time" relaxed={paused} />
        }
      />
      <StationTools
        tools={[
          {
            id: "task",
            label: "Task",
            icon: FileText,
            title: "Your station",
            content: () => (
              <div className="mt-4 rounded-[22px] bg-blue-soft p-4">
                <p className="text-sm font-black leading-relaxed">{station.stationTask}</p>
                <ul className="mt-2 space-y-1.5 text-sm font-semibold text-foreground/75">
                  {station.restrictions.map((restriction) => (
                    <li key={restriction} className="flex gap-2">
                      <span
                        className="mt-2 size-1.5 shrink-0 rounded-full bg-pink"
                        aria-hidden="true"
                      />
                      {restriction}
                    </li>
                  ))}
                </ul>
              </div>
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
            badge: voice.transcript.length,
            tourId: "station-history",
            content: () => (
              <TranscriptList
                open
                entries={history}
                responderLabel={firstName}
                className="mt-4 space-y-3"
              />
            ),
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
                format="voice"
                taskSeconds={station.clockSeconds}
                vivaSeconds={station.vivaSeconds}
                close={close}
                hint={
                  mode !== "exam" ? (
                    <HintPanel
                      mode={mode}
                      used={hintsUsed}
                      total={station.nudges.length}
                      nextCost={mode === "learn" ? 0 : (nextNudge?.pointCost ?? 0)}
                      disabled={assessing}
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
    </>
  );

  const bar = (
    <>
      <BarButton onClick={onEnd} disabled={assessing} data-osce-tour="station-finish">
        <PhoneOff className="size-4" aria-hidden="true" /> End consultation
      </BarButton>
      {ready && (
        <BarButton
          tone="dark"
          onClick={onBegin}
          aria-label={voice.status === "error" ? "Try again" : "Begin consultation"}
        >
          <Mic className="size-4" aria-hidden="true" />
          {voice.status === "error" ? "Try again" : "Begin"}
        </BarButton>
      )}
      {voice.status === "connecting" && (
        <BarButton tone="soft" disabled>
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Connecting
        </BarButton>
      )}
      {paused && (
        <BarButton
          tone="soft"
          onClick={() => void voice.reconnect()}
          disabled={voice.status === "reconnecting"}
        >
          <RefreshCw className="size-4" aria-hidden="true" /> Reconnect
        </BarButton>
      )}
      {live && (
        <BarButton
          tone={voice.micMuted ? "pink" : "soft"}
          aria-pressed={voice.micMuted}
          onClick={() => voice.setMicMuted(!voice.micMuted)}
        >
          {voice.micMuted ? (
            <MicOff className="size-4" aria-hidden="true" />
          ) : (
            <Mic className="size-4" aria-hidden="true" />
          )}
          {voice.micMuted ? "Unmute" : "Mute"}
        </BarButton>
      )}
    </>
  );

  return (
    <LiveStation label={station.title} top={top} bar={bar} className="osce-room osce-voice">
      <div className="space-y-3">
        <section
          className="clay-card relative overflow-hidden bg-gradient-to-br from-blue-soft via-lavender-soft to-pink-soft p-4"
          aria-label="One-on-one consultation"
        >
          <div className="pointer-events-none absolute -bottom-20 left-1/3 size-44 rounded-full bg-mint-soft/70" />
          <div className="relative flex items-center gap-3">
            <figure
              data-osce-tour="station-patient"
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[22px] bg-card/80 p-2.5 shadow-sm"
            >
              <div
                className={`osce-voice-patient w-16 shrink-0 min-[400px]:w-20 ${studentSpeaking ? "is-listening" : ""}`}
              >
                <PatientAvatar
                  patient={station.patient}
                  expression={expression}
                  respiratoryRate={16}
                  reaction={patientSpeaking ? "ask" : null}
                />
              </div>
              <figcaption className="min-w-0">
                <p className="truncate text-[10px] font-black uppercase tracking-[0.14em] text-emerald-700">
                  {station.patient.role ?? "Simulated patient"}
                </p>
                <p className="truncate text-sm font-black">{station.patient.name}</p>
                <p className="text-xs font-bold text-muted-foreground">
                  {patientDetails(station.patient)}
                </p>
                <span
                  className={`mt-1.5 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-black ${live ? "bg-mint-soft text-emerald-800" : paused ? "bg-yellow-soft text-amber-900" : "bg-muted text-muted-foreground"}`}
                >
                  <span
                    className={`size-1.5 rounded-full ${live ? "bg-mint" : paused ? "bg-yellow" : "bg-muted-foreground"}`}
                    aria-hidden="true"
                  />
                  {copy.chip}
                </span>
              </figcaption>
            </figure>
            <div
              className={`osce-voice-you grid aspect-square w-14 shrink-0 place-items-center rounded-[22px] bg-lavender-soft shadow-inner min-[400px]:w-16 ${studentSpeaking ? "is-speaking" : ""}`}
              style={{ ["--mic-level" as string]: voice.levels.mic.toFixed(3) }}
              aria-label={
                voice.micMuted
                  ? "You: microphone muted"
                  : live
                    ? "You: microphone on"
                    : "You: microphone ready"
              }
              role="img"
            >
              <span className="text-sm font-black tracking-wider text-violet-800">YOU</span>
              {voice.micMuted ? (
                <MicOff className="size-4 text-rose-700" aria-hidden="true" />
              ) : (
                <Mic className="size-4 text-violet-800" aria-hidden="true" />
              )}
            </div>
          </div>
          <div className="relative mt-4 flex flex-col items-center text-center">
            <span className="rounded-full bg-card/85 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-pink shadow-sm">
              One-on-one consultation
            </span>
            <div
              className={`osce-voice-wave mt-4 ${patientSpeaking ? "is-patient" : studentSpeaking ? "is-student" : ""}`}
              style={{ ["--wave-level" as string]: waveLevel.toFixed(3) }}
              aria-hidden="true"
            >
              {Array.from({ length: WAVE_BARS }, (_, index) => (
                <span key={index} style={{ ["--i" as string]: index }} />
              ))}
            </div>
            <p className="mt-3 text-base font-black" aria-live="polite">
              {copy.headline}
            </p>
            {captions && voice.caption && live ? (
              <p
                className={`mt-2 line-clamp-3 w-full rounded-2xl px-4 py-2.5 text-sm font-bold leading-relaxed shadow-sm ${voice.caption.speaker === "patient" ? "bg-card" : "bg-pink-soft/90"}`}
                aria-live="polite"
              >
                <span className="sr-only">
                  {voice.caption.speaker === "patient" ? `${firstName}: ` : "You: "}
                </span>
                {voice.caption.text.length > 220
                  ? `…${voice.caption.text.slice(-220)}`
                  : voice.caption.text}
              </p>
            ) : null}
          </div>
        </section>

        <section
          data-osce-tour="station-voice-controls"
          className="clay-card space-y-3 bg-card p-4"
          aria-label="Voice controls"
        >
          {ready && (
            <div className="rounded-[20px] bg-pink-soft/60 p-4">
              {voice.error ? (
                <p className="flex items-start gap-2 text-sm font-bold text-rose-900" role="alert">
                  <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {voice.error}
                </p>
              ) : (
                <p className="text-sm font-bold">
                  {`The clock starts when the patient is connected. Greet ${firstName} as you would in clinic.`}
                </p>
              )}
              <button
                type="button"
                onClick={onSwitchToGuided}
                className="clay-button mt-3 inline-flex min-h-11 items-center gap-2 bg-card px-4 text-sm font-black"
              >
                <ListChecks className="size-4" aria-hidden="true" /> Switch to Guided
              </button>
            </div>
          )}

          {voice.status === "connecting" && (
            <p
              className="flex items-center gap-2 rounded-[20px] bg-muted p-4 text-sm font-bold"
              role="status"
            >
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Connecting — the
              clock is paused.
            </p>
          )}

          {paused && (
            <div className="rounded-[20px] bg-yellow-soft p-4" role="alert">
              <p className="flex items-center gap-2 text-sm font-black">
                <WifiOff className="size-4" aria-hidden="true" />
                {voice.status === "reconnecting"
                  ? "Reconnecting to the patient…"
                  : "The connection was interrupted."}
              </p>
              <p className="mt-1 text-xs font-bold text-muted-foreground">
                {`The station clock is paused. ${voice.error ?? "Nothing is said for you while you're disconnected."}`}
              </p>
              <button
                type="button"
                onClick={onSwitchToGuided}
                className="clay-button mt-3 inline-flex min-h-11 items-center gap-2 bg-foreground px-4 text-sm font-black text-background"
              >
                <ListChecks className="size-4" aria-hidden="true" /> Continue in Guided
              </button>
            </div>
          )}

          {live && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex min-h-11 flex-1 items-center gap-2 rounded-full bg-muted px-3">
                <button
                  type="button"
                  aria-pressed={voice.patientMuted}
                  aria-label={voice.patientMuted ? "Unmute patient" : "Mute patient"}
                  onClick={() => voice.setPatientMuted(!voice.patientMuted)}
                  className="grid size-9 place-items-center rounded-full hover:bg-card"
                >
                  {voice.patientMuted ? (
                    <VolumeX className="size-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="size-4" aria-hidden="true" />
                  )}
                </button>
                <Slider
                  value={[Math.round(voice.volume * 100)]}
                  onValueChange={([value]) => voice.setVolume((value ?? 90) / 100)}
                  max={100}
                  step={5}
                  className="flex-1"
                  aria-label="Patient volume"
                />
              </div>
              <button
                type="button"
                aria-pressed={captions}
                onClick={() => onCaptionsChange(!captions)}
                className="clay-button inline-flex min-h-11 items-center gap-2 bg-card px-4 text-xs font-black"
              >
                {captions ? (
                  <Captions className="size-4" aria-hidden="true" />
                ) : (
                  <CaptionsOff className="size-4" aria-hidden="true" />
                )}
                {`Captions ${captions ? "on" : "off"}`}
              </button>
            </div>
          )}

          {assessing && (
            <p
              className="flex items-center gap-2 rounded-[20px] bg-lavender-soft p-4 text-sm font-bold"
              role="status"
            >
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Dr. Ambrose is
              reviewing your consultation…
            </p>
          )}
          {assessError && !assessing && (
            <div className="rounded-[20px] bg-pink-soft p-4" role="alert">
              <p className="text-sm font-bold text-rose-900">{assessError}</p>
              <button
                type="button"
                onClick={onRetryAssessment}
                className="clay-button mt-2 inline-flex min-h-11 items-center gap-2 bg-card px-4 text-sm font-black"
              >
                <RefreshCw className="size-4" aria-hidden="true" /> Try again
              </button>
            </div>
          )}
        </section>
      </div>
    </LiveStation>
  );
}
