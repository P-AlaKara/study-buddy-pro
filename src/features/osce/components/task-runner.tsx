// Runs a Data Interpretation, Clinical Reasoning or Handover attempt:
// door note → timed task sections → examiner viva → rubric debrief.
// Guided attempts are scored deterministically in the browser (and verified
// on the server); Free-form written answers are marked by the server against
// the rubric while the viva runs.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { logProblem } from "@/lib/log-problem";
import { recordOsceAttempt } from "../osce-attempts.functions.js";
import { announceReward } from "@/features/gamification/announce";
import {
  evaluateOsceTaskAnswers,
  gradeOsceTaskViva,
  startOsceTaskSession,
} from "../osce-task.functions.js";
import { taskHint } from "../hints.js";
import { saveOsceAttempt } from "../progress.js";
import { clearRun, newAttemptId, readRun, writeRun } from "../run-storage.js";
import type { StationEvaluation } from "../evaluation.js";
import type { OsceMode } from "../schema.js";
import {
  advanceTaskReading,
  advanceTaskTime,
  answerTaskItem,
  answerTaskViva,
  answerTaskVivaText,
  applyTaskAiEvaluation,
  createTaskState,
  evaluateTaskAttempt,
  finishTask,
  finishTaskViva,
  markEvaluationRequested,
  MAX_TASK_HINTS,
  openTaskSection,
  saveSectionText,
  skipTaskReading,
  startTask,
  takeTaskHint,
  type TaskFormat,
  type TaskState,
} from "../task-engine.js";
import type { OsceTaskStation } from "../task-schema.js";
import { studentErrorMessage } from "../student-error.js";
import { useOsceTourClockPaused } from "../tour/osce-tour.js";
import { DoorScreen } from "./door-screen.js";
import { ExaminerViva, type VivaTextAnswer } from "./examiner-viva.js";
import type { HintOutcome } from "./hint-button.js";
import { StationControlsProvider } from "./station-chrome.js";
import { StationDebrief, type AttemptSaveState } from "./station-debrief.js";
import { TaskStationRoom } from "./task-station-room.js";

interface TaskRunExtra {
  sessionId: string | null;
}

const errorMessage = (error: unknown) => studentErrorMessage(error);

export function TaskRunner({
  station,
  mode,
  format,
  onRestart,
}: {
  station: OsceTaskStation;
  mode: OsceMode;
  format: TaskFormat;
  onRestart: () => void;
}) {
  const [restored] = useState(() => {
    const run = readRun<TaskState, TaskRunExtra>(station.id);
    return run && run.mode === mode && run.state?.kind === "task" ? run : null;
  });
  const [attempt] = useState(() => ({
    clientAttemptId: restored?.clientAttemptId ?? newAttemptId(),
    startedAt: restored?.startedAt ?? new Date().toISOString(),
  }));
  const [state, setState] = useState<TaskState>(
    () =>
      restored?.state ??
      createTaskState(station, mode, format, Math.floor(Math.random() * 2 ** 31)),
  );
  const [sessionId, setSessionId] = useState<string | null>(restored?.extra.sessionId ?? null);
  const [entering, setEntering] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [vivaError, setVivaError] = useState<string | null>(null);
  const [evaluationStatus, setEvaluationStatus] = useState<"idle" | "loading" | "done" | "failed">(
    restored?.state.aiEvaluation ? "done" : "idle",
  );
  const [saveState, setSaveState] = useState<AttemptSaveState>("saving");
  const [serverEvaluation, setServerEvaluation] = useState<StationEvaluation | null>(null);
  const draftsRef = useRef<Record<string, string>>({});
  const recordedRef = useRef(false);
  const quittingRef = useRef(false);
  const navigate = useNavigate();
  // The onboarding tour pauses every clock while it is open over the station.
  const tourPaused = useOsceTourClockPaused();

  useEffect(() => {
    if (quittingRef.current) return;
    writeRun({
      version: 1,
      stationId: station.id,
      mode,
      format: state.format,
      clientAttemptId: attempt.clientAttemptId,
      startedAt: attempt.startedAt,
      state,
      extra: { sessionId } satisfies TaskRunExtra,
    });
  }, [attempt, mode, sessionId, state, station.id]);

  // Reading countdown, then one ticker for the task and viva clocks.
  useEffect(() => {
    if (tourPaused) return undefined;
    if (state.phase === "door" && state.readingSecondsRemaining > 0) {
      const timer = setInterval(
        () => setState((current) => advanceTaskReading(current, station, 1)),
        1000,
      );
      return () => clearInterval(timer);
    }
    if (state.phase === "task" || (state.phase === "viva" && !pending)) {
      const timer = setInterval(
        () => setState((current) => advanceTaskTime(current, station, 1)),
        1000,
      );
      return () => clearInterval(timer);
    }
    return undefined;
  }, [pending, state.phase, state.readingSecondsRemaining, station, tourPaused]);

  const answersForMarking = useCallback(() => {
    const answers: Record<string, string> = {};
    for (const section of station.sections) {
      const text = draftsRef.current[section.id] ?? state.freeText[section.id]?.text ?? "";
      if (text.trim()) answers[section.id] = text;
    }
    return answers;
  }, [state.freeText, station.sections]);

  const runEvaluation = useCallback(async () => {
    if (!sessionId) {
      setEvaluationStatus("failed");
      return;
    }
    setEvaluationStatus("loading");
    try {
      const evaluation = await evaluateOsceTaskAnswers({
        data: { sessionId, answers: answersForMarking() },
      });
      setState((current) => applyTaskAiEvaluation(current, station, evaluation));
      setEvaluationStatus("done");
    } catch (error) {
      logProblem("OSCE task evaluation", error, { stationId: station.id });
      setEvaluationStatus("failed");
    }
  }, [answersForMarking, sessionId, station]);

  // Mark written answers as soon as the task ends (it runs during the viva).
  useEffect(() => {
    if (state.format !== "free_form" || state.phase === "door" || state.phase === "task") return;
    if (state.aiEvaluation || evaluationStatus !== "idle") return;
    setState((current) => markEvaluationRequested(current));
    void runEvaluation();
  }, [evaluationStatus, runEvaluation, state.aiEvaluation, state.format, state.phase]);

  async function enter() {
    if (state.format === "guided") {
      setState((current) => startTask(current, station));
      return;
    }
    setEntering(true);
    try {
      const result = await startOsceTaskSession({ data: { stationId: station.id, mode } });
      setSessionId(result.sessionId);
      setState((current) => startTask(current, station));
    } catch (error) {
      logProblem("OSCE task session", error, { stationId: station.id });
      setNotice(`${errorMessage(error)} This attempt uses Guided structured choices instead.`);
      setState((current) =>
        startTask(createTaskState(station, mode, "guided", current.sessionSeed), station),
      );
    } finally {
      setEntering(false);
    }
  }

  const handleFinish = useCallback(
    (drafts: Record<string, string>) => {
      draftsRef.current = drafts;
      setState((current) => {
        let next = current;
        if (next.format === "free_form") {
          for (const [id, text] of Object.entries(drafts)) {
            if ((next.freeText[id]?.text ?? "") !== text)
              next = saveSectionText(next, station, id, text);
          }
        }
        return next.phase === "task" ? finishTask(next, station) : next;
      });
    },
    [station],
  );

  const handleSaveText = useCallback(
    (sectionId: string, text: string) =>
      setState((current) =>
        current.phase === "task" ? saveSectionText(current, station, sectionId, text) : current,
      ),
    [station],
  );

  const handleDrafts = useCallback((drafts: Record<string, string>) => {
    draftsRef.current = drafts;
  }, []);

  async function answerVivaText(answer: VivaTextAnswer): Promise<string | null> {
    if (!sessionId) return null;
    setPending(true);
    setVivaError(null);
    try {
      const result = await gradeOsceTaskViva({ data: { sessionId, ...answer } });
      if (result.status === "follow_up") return result.followUp;
      setState((current) => answerTaskVivaText(current, station, result.grade));
      return null;
    } catch (error) {
      logProblem("OSCE task viva", error, { stationId: station.id });
      setVivaError(errorMessage(error));
      return null;
    } finally {
      setPending(false);
    }
  }

  const localEvaluation = useMemo(
    () => (state.phase === "debrief" ? evaluateTaskAttempt(state, station) : null),
    [state, station],
  );
  const awaitingAi = state.format === "free_form" && !state.aiEvaluation;

  useEffect(() => {
    if (state.phase !== "debrief" || !localEvaluation || recordedRef.current || awaitingAi) return;
    recordedRef.current = true;
    saveOsceAttempt(localEvaluation);
    setSaveState("saving");
    recordOsceAttempt({
      data: {
        clientAttemptId: attempt.clientAttemptId,
        stationId: station.id,
        mode,
        format: state.format,
        aiSessionId: state.format === "free_form" ? sessionId : null,
        startedAt: attempt.startedAt,
        state,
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
  }, [attempt, awaitingAi, localEvaluation, mode, sessionId, state, station.id]);

  function retry() {
    clearRun(station.id);
    onRestart();
  }

  /** One contextual Practice hint; nothing is recorded unless a hint is given. */
  async function requestHint(drafts: Record<string, string>): Promise<HintOutcome> {
    const hint = taskHint(state, station, drafts);
    if (!hint) {
      return {
        kind: "none",
        text:
          state.hintsUsed.length >= MAX_TASK_HINTS
            ? "No hints remaining for this attempt."
            : "You've made a start on every section that has a hint left. Review your answers before you finish.",
      };
    }
    setState((current) => {
      try {
        return takeTaskHint(current, station, hint.sectionId);
      } catch {
        return current; // the task ended in the meantime
      }
    });
    const elsewhere = hint.sectionId !== state.activeSectionId;
    return {
      kind: "hint",
      focus: hint.focus,
      text: hint.text,
      cost: station.hintCost,
      ...(elsewhere
        ? {
            action: {
              label: `Go to ${hint.focus}`,
              run: () =>
                setState((current) =>
                  current.phase === "task"
                    ? openTaskSection(current, station, hint.sectionId)
                    : current,
                ),
            },
          }
        : {}),
    };
  }

  /** Quit Station (confirmed): discard this attempt and go back to station selection. */
  function quitStation() {
    quittingRef.current = true;
    clearRun(station.id);
    void navigate({ to: "/osce" });
  }
  const stationControls = { onQuit: quitStation };

  if (state.phase === "door") {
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
            taskSeconds: station.taskSeconds,
            vivaSeconds: station.vivaSeconds,
          }}
          mode={mode}
          format={state.format}
          readingSecondsRemaining={state.readingSecondsRemaining}
          entering={entering}
          onSkipReading={() => setState((current) => skipTaskReading(current, station))}
          onEnter={() => void enter()}
        />
      </StationControlsProvider>
    );
  }

  if (state.phase === "task") {
    return (
      <StationControlsProvider value={stationControls}>
        {notice && (
          <div
            className="mx-auto mb-3 max-w-7xl rounded-2xl bg-yellow-soft px-4 py-3 text-sm font-bold"
            role="status"
          >
            {notice}
          </div>
        )}
        <TaskStationRoom
          station={station}
          state={state}
          mode={mode}
          onOpenSection={(id) => setState((current) => openTaskSection(current, station, id))}
          onAnswer={(itemId, ids) =>
            setState((current) => answerTaskItem(current, station, itemId, ids))
          }
          onSaveText={handleSaveText}
          onDraftsChange={handleDrafts}
          onHint={requestHint}
          onFinish={handleFinish}
        />
      </StationControlsProvider>
    );
  }

  if (state.phase === "viva") {
    return (
      <StationControlsProvider value={stationControls}>
        <ExaminerViva
          stationTitle={station.title}
          stationType={station.type}
          mode={mode}
          format={state.format}
          questions={station.examinerQuestions}
          answers={state.examinerAnswers}
          answerStyle={state.format === "free_form" && sessionId ? "text" : "options"}
          vivaSecondsRemaining={state.vivaSecondsRemaining}
          pending={pending}
          error={vivaError}
          onAnswerOptions={(questionId, ids) =>
            setState((current) => answerTaskViva(current, station, questionId, ids))
          }
          onAnswerText={answerVivaText}
          onFinishEarly={() => setState((current) => finishTaskViva(current, station))}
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
      saveState={awaitingAi ? "awaiting_marking" : saveState}
      aiPending={awaitingAi && evaluationStatus === "loading"}
      aiFailed={awaitingAi && evaluationStatus === "failed"}
      onRetryAi={() => void runEvaluation()}
      onRetry={retry}
    />
  );
}
