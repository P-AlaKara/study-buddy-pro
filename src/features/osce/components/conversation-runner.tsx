// Runs a History Taking or Communication & Counselling attempt end to end:
// door note → consultation (Guided, Free-form or Live voice) → examiner viva →
// rubric debrief. Guided attempts run entirely in the browser; AI formats use
// an owner-scoped server session that holds the authoritative engine state.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { logProblem } from "@/lib/log-problem";
import type { AmbroseExpression } from "@/features/case-challenge/components/dr-ambrose";
import { curveballStageDirection } from "../ai/prompts.js";
import {
  advanceIdleTime,
  advanceReadingCountdown,
  advanceVivaTime,
  answerExaminerQuestion,
  createInitialOsceState,
  endConsultation,
  enterRoom,
  finishViva,
  getRapportBand,
  markStudentActive,
  requestContextualNudge,
  selectOsceCard,
  skipReading,
  type OscePhase,
  type OsceState,
  type VoiceTranscriptTurn,
} from "../engine.js";
import { evaluateConversationAttempt, type StationEvaluation } from "../evaluation.js";
import { conversationHint } from "../hints.js";
import {
  answerOsceAiExaminerFreeText,
  answerOsceAiExaminerQuestion,
  createOsceAiSession,
  endOsceAiConsultation,
  finishOsceAiViva,
  generateOsceAiFeedback,
  recordOsceGuidedAction,
  requestOsceAiNudge,
  resumeOsceAiSession,
  submitOsceFreeFormInteraction,
  type OsceAiNarrative,
} from "../osce-ai.functions.js";
import { recordOsceAttempt } from "../osce-attempts.functions.js";
import { announceReward } from "@/features/gamification/announce";
import {
  createOsceVoiceCall,
  endOsceVoiceCall,
  requestOsceVoiceHint,
  submitOsceVoiceConsultation,
} from "../osce-voice.functions.js";
import { OSCE_RATING_LABELS, saveOsceAttempt } from "../progress.js";
import { clearRun, newAttemptId, readRun, writeRun } from "../run-storage.js";
import type {
  OsceCard,
  OsceCategory,
  OsceInteractionFormat,
  OsceInteractionMode,
  OsceMode,
  OsceStation,
  PatientExpression,
} from "../schema.js";
import { studentErrorMessage } from "../student-error.js";
import { useOsceTourClockPaused } from "../tour/osce-tour.js";
import { useRealtimeVoice } from "../voice/use-realtime-voice.js";
import { VoiceConsultationRoom } from "../voice/voice-consultation-room.js";
import { ConsultationRoom } from "./consultation-room.js";
import type { TranscriptEntry } from "./transcript.js";
import { DoorScreen } from "./door-screen.js";
import { ExaminerViva, type VivaTextAnswer } from "./examiner-viva.js";
import type { HintOutcome } from "./hint-button.js";
import { StationControlsProvider } from "./station-chrome.js";
import { StationDebrief, type AttemptSaveState } from "./station-debrief.js";
import { ConversationReview } from "./station-complete.js";

function seedFromText(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const errorMessage = (error: unknown) => studentErrorMessage(error);

const ALL_COVERED =
  "You've covered the key areas this station looks for. Consider summarising what you've found and closing the consultation.";

function isConsultationEnded(phase: OscePhase | undefined): boolean {
  return phase === "examiner_questions" || phase === "debrief";
}

interface RunExtra {
  sessionId: string | null;
  revision: number;
  interactionMode: OsceInteractionMode;
  voiceGuidedFallback: boolean;
  voiceElapsed: number;
  voiceTranscript: VoiceTranscriptTurn[];
}

/** Join turns spoken before a reload with turns from the new connection. */
function mergeTranscripts(
  prior: VoiceTranscriptTurn[],
  current: VoiceTranscriptTurn[],
): VoiceTranscriptTurn[] {
  const offset = prior.reduce((max, turn) => Math.max(max, turn.turn), 0);
  return [...prior, ...current.map((turn) => ({ ...turn, turn: turn.turn + offset }))];
}

function voiceExpression(
  station: OsceStation,
  text: string,
  fallback: PatientExpression,
): PatientExpression {
  const lower = text.toLowerCase();
  for (const cue of station.voice.expressionCues) {
    if (cue.keywords.some((keyword) => lower.includes(keyword.toLowerCase())))
      return cue.expression;
  }
  return fallback;
}

export function ConversationRunner({
  station,
  mode,
  format,
  captionsDefault = true,
  onRestart,
}: {
  station: OsceStation;
  mode: OsceMode;
  format: OsceInteractionFormat;
  captionsDefault?: boolean;
  onRestart: () => void;
}) {
  const [restored] = useState(() => {
    const run = readRun<OsceState, RunExtra>(station.id);
    return run && run.mode === mode && run.format === format && run.state?.version === 2
      ? run
      : null;
  });
  const [attempt] = useState(() => ({
    clientAttemptId: restored?.clientAttemptId ?? newAttemptId(),
    startedAt: restored?.startedAt ?? new Date().toISOString(),
  }));
  const initialSeed = useMemo(
    () => seedFromText(`${station.id}:${mode}:${attempt.clientAttemptId}`),
    [attempt.clientAttemptId, mode, station.id],
  );
  const [game, setGame] = useState<OsceState>(
    () => restored?.state ?? createInitialOsceState(station, mode, initialSeed, format),
  );
  const [interactionMode, setInteractionMode] = useState<OsceInteractionMode>(
    restored?.extra.interactionMode ?? (format === "free_form" ? "free_form" : "guided"),
  );
  const [voiceGuidedFallback, setVoiceGuidedFallback] = useState(
    restored?.extra.voiceGuidedFallback ?? false,
  );
  const [aiSession, setAiSession] = useState<{ id: string; revision: number } | null>(
    restored?.extra.sessionId
      ? { id: restored.extra.sessionId, revision: restored.extra.revision }
      : null,
  );
  const [entering, setEntering] = useState(false);
  const [serverPending, setServerPending] = useState(false);
  const [freeFormPending, setFreeFormPending] = useState(false);
  const [freeFormDraft, setFreeFormDraft] = useState("");
  const [freeFormError, setFreeFormError] = useState<string | null>(null);
  const [freeFormRequestId, setFreeFormRequestId] = useState<string | null>(null);
  const [aiNarrative, setAiNarrative] = useState<OsceAiNarrative | null>(null);
  const [aiFeedbackStatus, setAiFeedbackStatus] = useState<
    "idle" | "loading" | "complete" | "failed"
  >("idle");
  const [examinerError, setExaminerError] = useState<string | null>(null);
  const [category, setCategory] = useState<OsceCategory>(station.categories[0]?.id ?? "opening");
  const [pendingCardId, setPendingCardId] = useState<string | null>(null);
  const [examinerExpression, setExaminerExpression] = useState<AmbroseExpression>("neutral");
  const [examinerCoachLine, setExaminerCoachLine] = useState<string | null>(null);
  const [nudgeMessage, setNudgeMessage] = useState<string | null>(null);
  const [vivaRemaining, setVivaRemaining] = useState<number>(
    restored?.state.vivaSecondsRemaining ?? station.vivaSeconds,
  );
  const [saveState, setSaveState] = useState<AttemptSaveState>("saving");
  const [serverEvaluation, setServerEvaluation] = useState<StationEvaluation | null>(null);
  // Live voice
  const [captions, setCaptions] = useState(captionsDefault);
  const [voiceElapsed, setVoiceElapsed] = useState(restored?.extra.voiceElapsed ?? 0);
  const [voiceAssessing, setVoiceAssessing] = useState(false);
  const [voiceAssessError, setVoiceAssessError] = useState<string | null>(null);
  const [voiceExpressionState, setVoiceExpressionState] = useState<PatientExpression>(
    station.patient.initialExpression,
  );

  const replyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactionResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nudgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const displayedReactionIdRef = useRef<string | null>(null);
  const resumeCheckedRef = useRef(false);
  const serverEndSyncedRef = useRef(isConsultationEnded(restored?.state.phase));
  const guidedRequestIdsRef = useRef(new Map<string, string>());
  const nudgeRequestIdRef = useRef<string | null>(null);
  const endRequestIdRef = useRef<string | null>(null);
  const examinerRequestIdsRef = useRef(new Map<string, string>());
  const feedbackRequestIdRef = useRef<string | null>(null);
  const vivaFinishRequestIdRef = useRef<string | null>(null);
  const voiceRequestIdRef = useRef<string | null>(null);
  const priorTranscriptRef = useRef<VoiceTranscriptTurn[]>(restored?.extra.voiceTranscript ?? []);
  const voiceTranscriptRef = useRef<VoiceTranscriptTurn[]>(restored?.extra.voiceTranscript ?? []);
  const voiceElapsedRef = useRef(restored?.extra.voiceElapsed ?? 0);
  const curveballSentRef = useRef(false);
  const recordedRef = useRef(false);
  const vivaFinishingRef = useRef(false);
  const voiceHintRequestIdRef = useRef<string | null>(null);
  const quittingRef = useRef(false);
  const navigate = useNavigate();
  // The onboarding tour pauses every clock while it is open over the station.
  const tourPaused = useOsceTourClockPaused();

  const usesVoice = format === "voice" && !voiceGuidedFallback;

  const voice = useRealtimeVoice({
    connect: async (sdp, resume) => {
      if (!aiSession) throw new Error("The consultation session is not ready.");
      return createOsceVoiceCall({
        data: { sessionId: aiSession.id, sdp, resumeTranscript: resume },
      });
    },
    getAtSecond: () => voiceElapsedRef.current,
  });

  // Persist the attempt so a reload resumes it (never after quitting).
  useEffect(() => {
    if (quittingRef.current) return;
    writeRun({
      version: 1,
      stationId: station.id,
      mode,
      format,
      clientAttemptId: attempt.clientAttemptId,
      startedAt: attempt.startedAt,
      state: game,
      extra: {
        sessionId: aiSession?.id ?? null,
        revision: aiSession?.revision ?? 0,
        interactionMode,
        voiceGuidedFallback,
        voiceElapsed,
        voiceTranscript: format === "voice" ? voiceTranscriptRef.current : [],
      } satisfies RunExtra,
    });
  }, [
    aiSession,
    attempt,
    format,
    game,
    interactionMode,
    mode,
    station.id,
    voiceElapsed,
    voiceGuidedFallback,
  ]);

  const startAiSession = useCallback(
    async (state: OsceState, sessionFormat: "free_form" | "voice") => {
      setServerPending(true);
      setFreeFormError(null);
      try {
        const result = await createOsceAiSession({
          data: { stationId: station.id, state, format: sessionFormat },
        });
        serverEndSyncedRef.current = isConsultationEnded(result.state.phase);
        setAiSession({ id: result.sessionId, revision: result.revision });
        setGame(result.state);
        if (sessionFormat === "free_form") setInteractionMode("free_form");
        return true;
      } catch (error) {
        logProblem("OSCE start AI session", error, { stationId: station.id });
        setFreeFormError(`${errorMessage(error)} You can continue with Guided prompts.`);
        setInteractionMode("guided");
        if (sessionFormat === "voice") setVoiceGuidedFallback(true);
        return false;
      } finally {
        setServerPending(false);
      }
    },
    [station.id],
  );

  // Resume the server session after a reload.
  useEffect(() => {
    if (resumeCheckedRef.current || !restored?.extra.sessionId) return;
    resumeCheckedRef.current = true;
    const sessionId = restored.extra.sessionId;
    setServerPending(true);
    resumeOsceAiSession({ data: { sessionId } })
      .then((result) => {
        serverEndSyncedRef.current = isConsultationEnded(result.state.phase);
        setGame(result.state);
        setAiSession({ id: result.sessionId, revision: result.revision });
      })
      .catch((error) => {
        logProblem("OSCE resume AI session", error, { sessionId });
        setAiSession(null);
        setInteractionMode("guided");
        setFreeFormError(errorMessage(error));
      })
      .finally(() => setServerPending(false));
  }, [restored]);

  const requestAiFeedback = useCallback(async () => {
    if (!aiSession) return;
    setAiFeedbackStatus("loading");
    const requestId = feedbackRequestIdRef.current ?? crypto.randomUUID();
    feedbackRequestIdRef.current = requestId;
    try {
      const narrative = await generateOsceAiFeedback({
        data: { sessionId: aiSession.id, clientRequestId: requestId },
      });
      setAiNarrative(narrative);
      setAiFeedbackStatus(narrative ? "complete" : "idle");
      feedbackRequestIdRef.current = null;
    } catch (error) {
      logProblem("OSCE feedback", error, { sessionId: aiSession.id });
      setAiFeedbackStatus("failed");
    }
  }, [aiSession]);

  useEffect(
    () => () => {
      for (const timer of [replyTimerRef, reactionTimerRef, reactionResetTimerRef, nudgeTimerRef]) {
        if (timer.current) clearTimeout(timer.current);
      }
    },
    [],
  );

  // Dr. Ambrose's in-room reactions (unchanged behaviour).
  useEffect(() => {
    if (game.phase !== "room") {
      if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
      if (reactionResetTimerRef.current) clearTimeout(reactionResetTimerRef.current);
      setExaminerCoachLine(null);
      return;
    }
    const reaction = game.examinerReactions.at(-1);
    if (!reaction || displayedReactionIdRef.current === reaction.id) return;
    displayedReactionIdRef.current = reaction.id;
    if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
    if (reactionResetTimerRef.current) clearTimeout(reactionResetTimerRef.current);
    setExaminerExpression("neutral");
    setExaminerCoachLine(null);
    reactionTimerRef.current = setTimeout(() => {
      setExaminerExpression(reaction.expression);
      setExaminerCoachLine(reaction.coachLine);
      reactionResetTimerRef.current = setTimeout(
        () => {
          setExaminerCoachLine(null);
          if (reaction.expression === "serious_pause") {
            setExaminerExpression("writing");
            reactionResetTimerRef.current = setTimeout(
              () => setExaminerExpression("neutral"),
              1100,
            );
          } else {
            setExaminerExpression("neutral");
          }
        },
        reaction.coachLine ? 4200 : 1800,
      );
    }, reaction.delayMs);
  }, [game.examinerReactions, game.phase]);

  // Reading countdown (separate from station time).
  useEffect(() => {
    if (game.phase !== "door" || game.readingSecondsRemaining <= 0 || tourPaused) return;
    const timer = setInterval(() => {
      setGame((current) =>
        current.phase === "door" ? advanceReadingCountdown(current, station, 1) : current,
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [game.phase, game.readingSecondsRemaining, station, tourPaused]);

  // Guided / Free-form clock (simulated time with idle drift).
  useEffect(() => {
    if (
      usesVoice ||
      game.phase !== "room" ||
      pendingCardId ||
      freeFormPending ||
      serverPending ||
      tourPaused
    )
      return;
    const timer = setInterval(() => {
      setGame((current) =>
        current.phase === "room" ? advanceIdleTime(current, station, 1) : current,
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [freeFormPending, game.phase, pendingCardId, serverPending, station, tourPaused, usesVoice]);

  // Live-voice clock: real time, only while connected.
  useEffect(() => {
    if (
      !usesVoice ||
      game.phase !== "room" ||
      voice.status !== "live" ||
      voiceAssessing ||
      tourPaused
    )
      return;
    const timer = setInterval(() => {
      setVoiceElapsed((value) => {
        const next = Math.min(station.clockSeconds, value + 1);
        voiceElapsedRef.current = next;
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [game.phase, station.clockSeconds, tourPaused, usesVoice, voice.status, voiceAssessing]);

  useEffect(() => {
    if (game.curveball.status === "pending") {
      setCategory(station.categories.find((entry) => entry.id === "communicate")?.id ?? category);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.curveball.status]);

  // Sync the end of a timed-out Free-form consultation to the server.
  useEffect(() => {
    if (
      !aiSession ||
      usesVoice ||
      game.phase !== "examiner_questions" ||
      serverEndSyncedRef.current ||
      serverPending
    )
      return;
    serverEndSyncedRef.current = true;
    setServerPending(true);
    const requestId = endRequestIdRef.current ?? crypto.randomUUID();
    endRequestIdRef.current = requestId;
    void endOsceAiConsultation({
      data: {
        sessionId: aiSession.id,
        expectedRevision: aiSession.revision,
        clientRequestId: requestId,
        elapsedSecond: station.clockSeconds - game.remainingSeconds,
      },
    })
      .then((result) => {
        setGame(result.state);
        setAiSession({ id: result.sessionId, revision: result.revision });
      })
      .catch((error) =>
        logProblem("OSCE end consultation sync", error, { sessionId: aiSession.id }),
      )
      .finally(() => setServerPending(false));
  }, [
    aiSession,
    game.phase,
    game.remainingSeconds,
    serverPending,
    station.clockSeconds,
    usesVoice,
  ]);

  async function enterTheRoom() {
    if (entering) return;
    const roomState = enterRoom(
      game.phase === "door" ? game : createInitialOsceState(station, mode, initialSeed, format),
      station,
    );
    if (format === "guided") {
      setGame(roomState);
      return;
    }
    setEntering(true);
    const started = await startAiSession(roomState, format === "voice" ? "voice" : "free_form");
    if (!started) setGame(roomState);
    setEntering(false);
  }

  async function chooseCard(card: OsceCard) {
    if (pendingCardId || freeFormPending || serverPending) return;
    setPendingCardId(card.id);
    const reply = card.replies[getRapportBand(game.rapport)];
    const delay = Math.round(Math.min(1500, Math.max(800, 720 + reply.length * 7)));
    if (aiSession) {
      const requestId = guidedRequestIdsRef.current.get(card.id) ?? crypto.randomUUID();
      guidedRequestIdsRef.current.set(card.id, requestId);
      try {
        const [result] = await Promise.all([
          recordOsceGuidedAction({
            data: {
              sessionId: aiSession.id,
              expectedRevision: aiSession.revision,
              clientRequestId: requestId,
              elapsedSecond: station.clockSeconds - game.remainingSeconds,
              cardId: card.id,
            },
          }),
          new Promise((resolve) => setTimeout(resolve, delay)),
        ]);
        setGame(result.state);
        setAiSession({ id: result.sessionId, revision: result.revision });
        guidedRequestIdsRef.current.delete(card.id);
      } catch (error) {
        logProblem("OSCE guided action", error, { cardId: card.id, sessionId: aiSession.id });
        setNudgeMessage(`That action was not saved. ${errorMessage(error)}`);
      } finally {
        setPendingCardId(null);
      }
      return;
    }
    replyTimerRef.current = setTimeout(() => {
      setGame((current) =>
        current.phase === "room" ? selectOsceCard(current, station, card.id) : current,
      );
      setPendingCardId(null);
      replyTimerRef.current = null;
    }, delay);
  }

  function noteActivity() {
    setGame((current) =>
      current.phase === "room" ? markStudentActive(current, station) : current,
    );
  }

  function changeInteractionMode(nextMode: OsceInteractionMode) {
    if (nextMode === interactionMode || pendingCardId || freeFormPending || serverPending) return;
    noteActivity();
    if (nextMode === "free_form" && !aiSession) {
      void startAiSession(game, "free_form");
      return;
    }
    setInteractionMode(nextMode);
  }

  async function submitFreeForm() {
    const studentInput = freeFormDraft.trim();
    if (!studentInput || !aiSession || freeFormPending || serverPending) return;
    const requestId = freeFormRequestId ?? crypto.randomUUID();
    setFreeFormRequestId(requestId);
    setFreeFormPending(true);
    setFreeFormError(null);
    try {
      const result = await submitOsceFreeFormInteraction({
        data: {
          sessionId: aiSession.id,
          expectedRevision: aiSession.revision,
          clientRequestId: requestId,
          elapsedSecond: station.clockSeconds - game.remainingSeconds,
          studentInput,
        },
      });
      setGame(result.state);
      setAiSession({ id: result.sessionId, revision: result.revision });
      setFreeFormDraft("");
      setFreeFormRequestId(null);
    } catch (error) {
      logProblem("OSCE free-form interaction", error, { sessionId: aiSession.id });
      setFreeFormError(errorMessage(error));
    } finally {
      setFreeFormPending(false);
    }
  }

  /**
   * One contextual hint (Practice) or coach tip (Learn). Guided attempts use
   * the station content directly; AI sessions ask the server, which falls back
   * to the same grounded hint. Nothing is recorded unless a hint is given.
   */
  async function requestHint(): Promise<HintOutcome> {
    const tier = station.nudges[game.nudgesUsed.length];
    if (!tier || game.phase !== "room") {
      return { kind: "none", text: "No hints remaining for this attempt." };
    }
    const cost = mode === "learn" ? 0 : tier.pointCost;
    const given = (state: OsceState) => state.nudgesUsed.at(-1)?.text ?? "";

    if (usesVoice) {
      if (!aiSession) throw new Error("Hints are available once the consultation has started.");
      const spoken = (
        voice.status === "ended"
          ? voiceTranscriptRef.current
          : mergeTranscripts(priorTranscriptRef.current, voice.transcript)
      )
        .filter((turn) => turn.text.trim())
        .slice(-120);
      const requestId = voiceHintRequestIdRef.current ?? crypto.randomUUID();
      voiceHintRequestIdRef.current = requestId;
      const result = await requestOsceVoiceHint({
        data: {
          sessionId: aiSession.id,
          expectedRevision: aiSession.revision,
          clientRequestId: requestId,
          elapsedSecond: voiceElapsedRef.current,
          transcript: spoken,
        },
      });
      voiceHintRequestIdRef.current = null;
      setGame(result.state);
      setAiSession({ id: result.sessionId, revision: result.revision });
      return { kind: "hint", focus: null, text: given(result.state), cost };
    }

    const grounded = conversationHint(game, station);
    if (!aiSession) {
      if (!grounded) return { kind: "none", text: ALL_COVERED };
      setGame((current) => {
        if (current.phase !== "room" || current.nudgesUsed.length !== game.nudgesUsed.length) {
          return current;
        }
        return requestContextualNudge(current, station, grounded.text, {
          cardId: grounded.cardId,
        });
      });
      return { kind: "hint", focus: grounded.focus, text: grounded.text, cost };
    }

    if (!grounded && station.checklist.every((item) => game.checklistAchievements[item.id])) {
      return { kind: "none", text: ALL_COVERED };
    }
    setServerPending(true);
    const requestId = nudgeRequestIdRef.current ?? crypto.randomUUID();
    nudgeRequestIdRef.current = requestId;
    try {
      const result = await requestOsceAiNudge({
        data: {
          sessionId: aiSession.id,
          expectedRevision: aiSession.revision,
          clientRequestId: requestId,
          elapsedSecond: station.clockSeconds - game.remainingSeconds,
        },
      });
      nudgeRequestIdRef.current = null;
      setGame(result.state);
      setAiSession({ id: result.sessionId, revision: result.revision });
      return { kind: "hint", focus: grounded?.focus ?? null, text: given(result.state), cost };
    } catch (error) {
      logProblem("OSCE hint", error, { sessionId: aiSession.id });
      throw error;
    } finally {
      setServerPending(false);
    }
  }

  /** Quit Station (confirmed): discard this attempt and go back to station selection. */
  const quitStation = useCallback(() => {
    quittingRef.current = true;
    for (const timer of [replyTimerRef, reactionTimerRef, reactionResetTimerRef, nudgeTimerRef]) {
      if (timer.current) clearTimeout(timer.current);
    }
    voice.end();
    if (aiSession && format === "voice") {
      void endOsceVoiceCall({ data: { sessionId: aiSession.id } }).catch((error) =>
        logProblem("OSCE quit voice hang-up", error, { sessionId: aiSession.id }),
      );
    }
    clearRun(station.id);
    void navigate({ to: "/osce" });
  }, [aiSession, format, navigate, station.id, voice]);
  const stationControls = useMemo(() => ({ onQuit: quitStation }), [quitStation]);

  async function finishConsultation() {
    if (!aiSession) {
      setGame((current) =>
        current.phase === "room" ? endConsultation(current, station) : current,
      );
      return;
    }
    setServerPending(true);
    const requestId = endRequestIdRef.current ?? crypto.randomUUID();
    endRequestIdRef.current = requestId;
    try {
      const result = await endOsceAiConsultation({
        data: {
          sessionId: aiSession.id,
          expectedRevision: aiSession.revision,
          clientRequestId: requestId,
          elapsedSecond: station.clockSeconds - game.remainingSeconds,
        },
      });
      setGame(result.state);
      setAiSession({ id: result.sessionId, revision: result.revision });
      serverEndSyncedRef.current = true;
    } catch (error) {
      logProblem("OSCE end consultation", error, { sessionId: aiSession.id });
      setNudgeMessage(`The consultation could not end. ${errorMessage(error)}`);
    } finally {
      setServerPending(false);
    }
  }

  // ---- Live voice --------------------------------------------------------

  const submitVoice = useCallback(
    async (endIt: boolean) => {
      if (!aiSession) return false;
      setVoiceAssessing(true);
      setVoiceAssessError(null);
      const requestId = voiceRequestIdRef.current ?? crypto.randomUUID();
      voiceRequestIdRef.current = requestId;
      try {
        const result = await submitOsceVoiceConsultation({
          data: {
            sessionId: aiSession.id,
            expectedRevision: aiSession.revision,
            clientRequestId: requestId,
            elapsedSecond: voiceElapsedRef.current,
            transcript: voiceTranscriptRef.current,
            endConsultation: endIt,
          },
        });
        voiceRequestIdRef.current = null;
        serverEndSyncedRef.current = isConsultationEnded(result.state.phase);
        setGame(result.state);
        setAiSession({ id: result.sessionId, revision: result.revision });
        return true;
      } catch (error) {
        logProblem("OSCE voice assessment", error, { sessionId: aiSession.id });
        setVoiceAssessError(`Your consultation couldn't be assessed yet. ${errorMessage(error)}`);
        return false;
      } finally {
        setVoiceAssessing(false);
      }
    },
    [aiSession],
  );

  const endVoiceConsultation = useCallback(() => {
    if (voiceAssessing) return;
    if (voice.status !== "ended") {
      voiceTranscriptRef.current = mergeTranscripts(priorTranscriptRef.current, voice.end());
    }
    void submitVoice(true);
  }, [submitVoice, voice, voiceAssessing]);

  const switchVoiceToGuided = useCallback(async () => {
    if (voice.status !== "ended" && voice.status !== "idle") {
      voiceTranscriptRef.current = mergeTranscripts(priorTranscriptRef.current, voice.end());
    }
    if (!aiSession) {
      setVoiceGuidedFallback(true);
      setInteractionMode("guided");
      return;
    }
    if (voiceTranscriptRef.current.length) {
      const ok = await submitVoice(false);
      if (!ok) return;
    }
    setVoiceGuidedFallback(true);
    setInteractionMode("guided");
  }, [aiSession, submitVoice, voice]);

  // Time's up in a voice consultation.
  useEffect(() => {
    if (
      usesVoice &&
      game.phase === "room" &&
      voiceElapsed >= station.clockSeconds &&
      !voiceAssessing &&
      !voiceAssessError
    ) {
      endVoiceConsultation();
    }
  }, [
    endVoiceConsultation,
    game.phase,
    station.clockSeconds,
    usesVoice,
    voiceAssessError,
    voiceAssessing,
    voiceElapsed,
  ]);

  // The timed curveball: a stage direction asks the patient to raise it.
  useEffect(() => {
    if (!usesVoice || curveballSentRef.current || voice.status !== "live") return;
    if (voiceElapsed >= (station.curveball.triggerAtPercentClock / 100) * station.clockSeconds) {
      curveballSentRef.current = voice.sendStageDirection(curveballStageDirection(station));
    }
  }, [station, usesVoice, voice, voiceElapsed]);

  // Patient expression driven by what the patient actually says.
  useEffect(() => {
    if (!usesVoice) return;
    const lastPatient =
      voice.caption?.speaker === "patient"
        ? voice.caption.text
        : voice.transcript.filter((turn) => turn.speaker === "patient").at(-1)?.text;
    if (lastPatient)
      setVoiceExpressionState((current) =>
        voiceExpression(station, lastPatient.slice(-160), current),
      );
  }, [station, usesVoice, voice.caption, voice.transcript]);

  useEffect(() => {
    if (voice.status === "live") {
      voiceTranscriptRef.current = mergeTranscripts(priorTranscriptRef.current, voice.transcript);
    }
  }, [voice.status, voice.transcript]);

  // ---- Viva --------------------------------------------------------------

  useEffect(() => {
    if (game.phase === "examiner_questions") {
      setVivaRemaining((current) =>
        Math.min(current, game.vivaSecondsRemaining ?? station.vivaSeconds),
      );
    }
  }, [game.phase, game.vivaSecondsRemaining, station.vivaSeconds]);

  const finishVivaNow = useCallback(
    async (reason: "student" | "time") => {
      if (vivaFinishingRef.current) return;
      if (!aiSession) {
        setGame((current) => {
          if (current.phase !== "examiner_questions") return current;
          const timed =
            reason === "time"
              ? advanceVivaTime(
                  current,
                  station,
                  current.vivaSecondsRemaining ?? station.vivaSeconds,
                )
              : current;
          return timed.phase === "examiner_questions" ? finishViva(timed, station) : timed;
        });
        return;
      }
      vivaFinishingRef.current = true;
      setServerPending(true);
      const requestId = vivaFinishRequestIdRef.current ?? crypto.randomUUID();
      vivaFinishRequestIdRef.current = requestId;
      try {
        const result = await finishOsceAiViva({
          data: {
            sessionId: aiSession.id,
            expectedRevision: aiSession.revision,
            clientRequestId: requestId,
            elapsedSecond: station.clockSeconds - game.remainingSeconds,
            reason,
          },
        });
        setGame(result.state);
        setAiSession({ id: result.sessionId, revision: result.revision });
      } catch (error) {
        logProblem("OSCE finish viva", error, { sessionId: aiSession.id });
        setExaminerError(errorMessage(error));
      } finally {
        vivaFinishingRef.current = false;
        setServerPending(false);
      }
    },
    [aiSession, game.remainingSeconds, station],
  );

  useEffect(() => {
    if (game.phase !== "examiner_questions" || mode === "learn" || serverPending || tourPaused)
      return;
    const timer = setInterval(() => setVivaRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [game.phase, mode, serverPending, tourPaused]);

  useEffect(() => {
    if (game.phase === "examiner_questions" && mode !== "learn" && vivaRemaining <= 0) {
      void finishVivaNow("time");
    }
  }, [finishVivaNow, game.phase, mode, vivaRemaining]);

  async function submitExaminerOptions(questionId: string, selectedIds: string[]) {
    if (!aiSession) {
      setGame((current) => {
        const withClock = { ...current, vivaSecondsRemaining: vivaRemaining };
        return answerExaminerQuestion(withClock, station, questionId, selectedIds);
      });
      return;
    }
    setServerPending(true);
    setExaminerError(null);
    const requestId = examinerRequestIdsRef.current.get(questionId) ?? crypto.randomUUID();
    examinerRequestIdsRef.current.set(questionId, requestId);
    try {
      const result = await answerOsceAiExaminerQuestion({
        data: {
          sessionId: aiSession.id,
          expectedRevision: aiSession.revision,
          clientRequestId: requestId,
          elapsedSecond: station.clockSeconds - game.remainingSeconds,
          questionId,
          selectedOptionIds: selectedIds,
        },
      });
      setGame(result.state);
      setAiSession({ id: result.sessionId, revision: result.revision });
      examinerRequestIdsRef.current.delete(questionId);
    } catch (error) {
      logProblem("OSCE examiner question", error, { sessionId: aiSession.id });
      setExaminerError(errorMessage(error));
    } finally {
      setServerPending(false);
    }
  }

  async function submitExaminerText(answer: VivaTextAnswer): Promise<string | null> {
    if (!aiSession) return null;
    setServerPending(true);
    setExaminerError(null);
    const key = `${answer.questionId}:${answer.followUpPrompt ? "follow" : "first"}`;
    const requestId = examinerRequestIdsRef.current.get(key) ?? crypto.randomUUID();
    examinerRequestIdsRef.current.set(key, requestId);
    try {
      const result = await answerOsceAiExaminerFreeText({
        data: {
          sessionId: aiSession.id,
          expectedRevision: aiSession.revision,
          clientRequestId: requestId,
          elapsedSecond: station.clockSeconds - game.remainingSeconds,
          ...answer,
        },
      });
      examinerRequestIdsRef.current.delete(key);
      if (result.status === "follow_up") return result.followUp;
      setGame(result.state);
      setAiSession({ id: result.sessionId, revision: result.revision });
      return null;
    } catch (error) {
      logProblem("OSCE examiner free text", error, { sessionId: aiSession.id });
      setExaminerError(errorMessage(error));
      return null;
    } finally {
      setServerPending(false);
    }
  }

  // ---- Completion --------------------------------------------------------

  const ratingLabel = game.finalResult ? OSCE_RATING_LABELS[game.finalResult.rating] : null;
  const localEvaluation = useMemo(
    () =>
      game.status === "complete" ? evaluateConversationAttempt(game, station, ratingLabel) : null,
    [game, ratingLabel, station],
  );

  useEffect(() => {
    if (game.status !== "complete" || !localEvaluation || recordedRef.current) return;
    recordedRef.current = true;
    saveOsceAttempt(localEvaluation);
    setSaveState("saving");
    recordOsceAttempt({
      data: {
        clientAttemptId: attempt.clientAttemptId,
        stationId: station.id,
        mode,
        format,
        aiSessionId: aiSession?.id ?? null,
        startedAt: attempt.startedAt,
        state: game,
      },
    })
      .then((result) => {
        setServerEvaluation(result.evaluation);
        setSaveState("saved");
        announceReward(result.reward);
      })
      .catch((error) => {
        logProblem("OSCE record attempt", error, { stationId: station.id });
        setSaveState("local_only");
      });
  }, [aiSession, attempt, format, game, localEvaluation, mode, station.id]);

  useEffect(() => {
    if (game.status !== "complete" || aiFeedbackStatus !== "idle" || !aiSession) return;
    if (!game.interactions.some((item) => item.source === "free_form" || item.source === "voice"))
      return;
    void requestAiFeedback();
  }, [aiFeedbackStatus, aiSession, game.interactions, game.status, requestAiFeedback]);

  function retry() {
    voice.end();
    clearRun(station.id);
    onRestart();
  }

  // ---- Render ------------------------------------------------------------

  if (game.phase === "door") {
    return (
      <StationControlsProvider value={stationControls}>
        <DoorScreen
          note={{
            type: station.type,
            title: station.title,
            setting: station.setting,
            candidateInstructions: station.candidateInstructions,
            stationTask: station.stationTask,
            restrictions: station.restrictions,
            taskSeconds: station.clockSeconds,
            vivaSeconds: station.vivaSeconds,
          }}
          mode={mode}
          format={format}
          readingSecondsRemaining={game.readingSecondsRemaining}
          entering={entering}
          onSkipReading={() => setGame((current) => skipReading(current, station))}
          onEnter={() => void enterTheRoom()}
        />
      </StationControlsProvider>
    );
  }

  if (game.phase === "room" && usesVoice) {
    const spoken =
      voice.status === "ended"
        ? voiceTranscriptRef.current
        : mergeTranscripts(priorTranscriptRef.current, voice.transcript);
    const history: TranscriptEntry[] = spoken.map((turn) => ({
      id: `voice:${turn.turn}`,
      kind: "exchange",
      ...(turn.speaker === "student"
        ? { studentText: turn.text, sourceLabel: "Spoken" }
        : { responseText: turn.text }),
    }));
    return (
      <StationControlsProvider value={stationControls}>
        <VoiceConsultationRoom
          station={station}
          mode={mode}
          voice={voice}
          remainingSeconds={station.clockSeconds - voiceElapsed}
          expression={voiceExpressionState}
          captions={captions}
          onCaptionsChange={setCaptions}
          history={history}
          assessing={voiceAssessing || serverPending}
          assessError={voiceAssessError}
          onBegin={() => {
            if (aiSession) void voice.start(priorTranscriptRef.current);
            else setVoiceGuidedFallback(true);
          }}
          onEnd={endVoiceConsultation}
          onRetryAssessment={() => void submitVoice(true)}
          onSwitchToGuided={() => void switchVoiceToGuided()}
          hintsUsed={game.nudgesUsed.length}
          onHint={requestHint}
        />
      </StationControlsProvider>
    );
  }

  if (game.phase === "room") {
    return (
      <StationControlsProvider value={stationControls}>
        <ConsultationRoom
          game={game}
          station={station}
          mode={mode}
          format={format === "voice" ? "guided" : format}
          interactionMode={interactionMode}
          category={category}
          pendingCardId={pendingCardId}
          freeFormPending={freeFormPending || serverPending}
          freeFormDraft={freeFormDraft}
          freeFormError={freeFormError}
          examinerExpression={nudgeMessage ? "thinking" : examinerExpression}
          examinerMessage={nudgeMessage ?? examinerCoachLine}
          onCategoryChange={setCategory}
          onInteractionModeChange={changeInteractionMode}
          onChoose={(card) => void chooseCard(card)}
          onFreeFormDraftChange={setFreeFormDraft}
          onFreeFormSubmit={() => void submitFreeForm()}
          onFreeFormRetry={() => void submitFreeForm()}
          onFreeFormEdit={() => {
            setFreeFormError(null);
            setFreeFormRequestId(null);
          }}
          onEnd={() => void finishConsultation()}
          onHint={requestHint}
          onActivity={noteActivity}
        />
      </StationControlsProvider>
    );
  }

  if (game.phase === "examiner_questions") {
    return (
      <StationControlsProvider value={stationControls}>
        <ExaminerViva
          stationTitle={station.title}
          stationType={station.type}
          mode={mode}
          format={format}
          questions={station.examinerQuestions}
          answers={game.examinerAnswers}
          answerStyle={aiSession && format !== "guided" ? "text" : "options"}
          vivaSecondsRemaining={vivaRemaining}
          pending={serverPending}
          error={examinerError}
          onAnswerOptions={(questionId, ids) => void submitExaminerOptions(questionId, ids)}
          onAnswerText={submitExaminerText}
          onFinishEarly={() => void finishVivaNow("student")}
        />
      </StationControlsProvider>
    );
  }

  const evaluation = serverEvaluation ?? localEvaluation;
  if (!evaluation) return null;
  return (
    <StationDebrief
      evaluation={evaluation}
      stationType={station.type}
      saveState={saveState}
      aiPending={aiFeedbackStatus === "loading"}
      narrative={aiNarrative?.ratingReason ?? null}
      domainComments={aiNarrative?.domainComments ?? {}}
      onRetry={retry}
    >
      <ConversationReview game={game} station={station} aiNarrative={aiNarrative} />
    </StationDebrief>
  );
}
