import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Check, ChevronRight, Layers, X } from "lucide-react";
import {
  addToDifferential,
  applyAction,
  beginCase,
  cancelCommit,
  commitCase,
  createInitialState,
  getCommitReadiness,
  openCommit,
  rankDifferential,
  removeFromDifferential,
  requestNextHint,
  setDifferentialConfidence,
  tagEvidence,
  type GameState,
} from "../engine.js";
import type { NextCase } from "../case-summary.js";
import type { ActionCategory, CaseAction, MedicalCase } from "../schema.js";
import { useAuth } from "@/features/auth/auth-context";
import type { SavedEncounter } from "../encounter-validity.js";
import { clearEncounter, loadEncounter, saveEncounter } from "../use-case-persistence.js";
import { useEncounterSync } from "../use-encounter-sync.js";
import { CaseDebrief } from "./case-debrief.js";
import { CasePanel } from "./case-panel.js";
import { ClinicalDock } from "./clinical-dock.js";
import { ClinicalWorkspace, HintPanel } from "./clinical-workspace.js";
import { CommitDialog } from "./commit-dialog.js";
import { CaseTour } from "./case-tour.js";
import { hasSeenCaseTour } from "./case-tour-storage.js";
import type { TourControls } from "./case-tour-steps.js";
import { DR_AMBROSE, DrAmbrose } from "./dr-ambrose.js";
import { EncounterTopBar } from "./encounter-top-bar.js";
import { HudTipProvider, HudTipsEnabled } from "./hud-tooltip.js";
import { InteractionHistory } from "./interaction-history.js";
import { DrawerHeader, HudDrawer, LatestResponse, StageCorner, StageTopRow } from "./mobile-hud.js";
import { wardImageForCase } from "./patient-media.js";
import { StabilityPrompt } from "./stability-prompt.js";
import { useCompactEncounter, useStageFraming } from "./use-stage-framing.js";
import { useStabilityAlert } from "./use-stability-alert.js";
import { useVitalsFeed } from "./use-vitals-feed.js";
import { VitalsMonitor } from "./vitals-monitor.js";
import { PatientStatusChips, WardBackdrop } from "./ward-backdrop.js";
import {
  engineMessage,
  typingDelay,
  workspaceToolMeta,
  type AvatarReaction,
  type RightTab,
} from "./case-constants.js";

export function CaseChallengeScreen({
  caseDefinition,
  nextCase = null,
  syncToAccount = false,
}: {
  caseDefinition: MedicalCase;
  /** The case after this one, for the debrief's "Next case" link. */
  nextCase?: NextCase | null;
  /**
   * Save progress to the signed-in student's account (student play). Studio
   * playtests leave this off and keep a browser-only copy.
   */
  syncToAccount?: boolean;
}) {
  const { profile, isCoach, isLoading: authLoading } = useAuth();
  // Student plays wait for the account so the right per-student copy is restored.
  const ownerReady = !syncToAccount || !authLoading;
  const owner = syncToAccount && !isCoach ? profile?.id : undefined;
  const [game, setGame] = useState<GameState>(() => createInitialState(caseDefinition));
  const [actionCategory, setActionCategory] = useState<ActionCategory>("ask");
  const [activeTool, setActiveTool] = useState<RightTab>("chart");
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [unreadFindings, setUnreadFindings] = useState(0);
  const [findingNotice, setFindingNotice] = useState(false);
  const [typingActionId, setTypingActionId] = useState<string | null>(null);
  const [avatarReaction, setAvatarReaction] = useState<AvatarReaction>(null);
  const [error, setError] = useState("");
  const [commitOpen, setCommitOpen] = useState(false);
  const [commitDiagnosis, setCommitDiagnosis] = useState("");
  const [commitTreatments, setCommitTreatments] = useState<string[]>([]);
  const [draggedDiagnosis, setDraggedDiagnosis] = useState<string | null>(null);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  // Phone / tablet HUD: the case-tools drawer, the "more" menu, the latest
  // response card (hidden once dismissed, until the next action) and how much
  // of the timeline the student has seen in the history drawer.
  const [toolsOpen, setToolsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [responseDismissedAt, setResponseDismissedAt] = useState<number | null>(null);
  const [historySeen, setHistorySeen] = useState(0);
  const [tourOpen, setTourOpen] = useState(false);

  // Below lg the encounter is the phone / tablet HUD: drawers, a bottom
  // sheet and the vitals strip, with the patient framed in the free stage.
  const compact = useCompactEncounter();
  const rootRef = useRef<HTMLDivElement>(null);
  const wardImage = useMemo(() => wardImageForCase(caseDefinition), [caseDefinition]);
  const framing = useStageFraming(compact, rootRef, wardImage);

  // The patient's arrival vitals seed the BP / temperature trend lines.
  const arrivalVitals = useMemo(() => createInitialState(caseDefinition).vitals, [caseDefinition]);
  const vitalsFeed = useVitalsFeed(game, arrivalVitals);
  // Stable / concerning / critical, in the case's context; drives the monitor,
  // the "Patient unstable" chip and the stabilisation prompt.
  const stability = useStabilityAlert(game, caseDefinition);

  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousEvidenceCount = useRef(0);
  // Null until the encounter for the current case has been resolved (restored
  // from storage or freshly created); gates autosave so a fresh initial state
  // never overwrites saved progress before we've read it.
  const hydratedCaseRef = useRef<string | null>(null);
  const [hydratedCaseId, setHydratedCaseId] = useState<string | null>(null);

  function resetEphemeralUi() {
    setActionCategory("ask");
    setActiveTool("chart");
    setWorkspaceOpen(false);
    setUnreadFindings(0);
    setFindingNotice(false);
    setTypingActionId(null);
    setAvatarReaction(null);
    setError("");
    setCommitOpen(false);
    setHistoryOpen(false);
    setCoachOpen(false);
    setTrayOpen(false);
    setToolsOpen(false);
    setMenuOpen(false);
    setResponseDismissedAt(null);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    if (reactionTimer.current) clearTimeout(reactionTimer.current);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }

  // Resolve the encounter for the active case: restore saved progress (full
  // timeline + notes) if present, otherwise start fresh. Runs on mount and on
  // case change, so it is the single source of truth for (re)initialisation —
  // no competing reset effect to race with the restore.
  useEffect(() => {
    if (!ownerReady) return;
    const saved = loadEncounter(caseDefinition.id, caseDefinition, owner);
    const firstMount = hydratedCaseRef.current === null;
    if (saved) {
      // A reload mid-commit would otherwise leave the encounter frozen with the
      // dialog closed; reopen investigation instead.
      const restored =
        saved.game.phase === "commit" ? cancelCommit(saved.game, caseDefinition) : saved.game;
      setGame(restored);
      setClinicalNotes(saved.notes);
      setHistorySeen(restored.timeline.length);
      previousEvidenceCount.current = restored.discoveredEvidence.length;
    } else if (!firstMount) {
      setGame(createInitialState(caseDefinition));
      setClinicalNotes("");
      setHistorySeen(0);
      previousEvidenceCount.current = 0;
    }
    resetEphemeralUi();
    hydratedCaseRef.current = caseDefinition.id;
    setHydratedCaseId(caseDefinition.id);
  }, [caseDefinition, owner, ownerReady]);

  // Another device got further with this case: continue from its copy.
  function adoptEncounter(saved: SavedEncounter) {
    const restored =
      saved.game.phase === "commit" ? cancelCommit(saved.game, caseDefinition) : saved.game;
    setGame(restored);
    setClinicalNotes(saved.notes);
    setHistorySeen(restored.timeline.length);
    previousEvidenceCount.current = restored.discoveredEvidence.length;
    resetEphemeralUi();
  }

  useEncounterSync({
    enabled: !!owner,
    caseDefinition,
    hydratedCaseId,
    game,
    notes: clinicalNotes,
    onAdopt: adoptEncounter,
  });

  // First visit to any case: offer the tour once the ward has faded in. Seen
  // or skipped, it is only ever reopened from the top bar's Tour button.
  useEffect(() => {
    if (hasSeenCaseTour()) return;
    const timer = setTimeout(() => openTour(), 700);
    return () => clearTimeout(timer);
  }, []);

  // Autosave the live encounter once hydration for this case has settled.
  useEffect(() => {
    if (hydratedCaseRef.current !== caseDefinition.id) return;
    saveEncounter(caseDefinition.id, game, clinicalNotes, owner);
  }, [caseDefinition.id, game, clinicalNotes, owner]);

  useEffect(
    () => () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      if (reactionTimer.current) clearTimeout(reactionTimer.current);
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    },
    [],
  );

  // Everything in the history drawer counts as seen while it is open.
  useEffect(() => {
    if (historyOpen) setHistorySeen(game.timeline.length);
  }, [historyOpen, game.timeline.length]);

  // Surface a "finding added" toast + unread badge when new evidence is revealed.
  useEffect(() => {
    if (game.caseId !== caseDefinition.id) return;
    const currentCount = game.discoveredEvidence.length;
    const newlyAdded = currentCount - previousEvidenceCount.current;
    previousEvidenceCount.current = currentCount;
    if (newlyAdded <= 0) return;

    setFindingNotice(true);
    if (!(workspaceOpen && activeTool === "chart")) {
      setUnreadFindings((count) => count + newlyAdded);
    }
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setFindingNotice(false), 4200);
  }, [caseDefinition.id, game.caseId, game.discoveredEvidence.length, activeTool, workspaceOpen]);

  const actions = useMemo(
    () => caseDefinition.actions.filter((action) => action.category === actionCategory),
    [actionCategory, caseDefinition.actions],
  );
  const actionById = useMemo(
    () => new Map(caseDefinition.actions.map((action) => [action.id, action])),
    [caseDefinition.actions],
  );
  const completedIds = useMemo(
    () => new Set(game.completedActions.map((action) => action.actionId)),
    [game.completedActions],
  );
  const nextHint = caseDefinition.hints[game.hintsUsed.length];
  const commitReadiness = getCommitReadiness(game, caseDefinition);
  const latestAction = game.completedActions.at(-1);
  // The response card covers each new action until it is dismissed.
  const showResponse =
    game.phase === "investigate" &&
    (Boolean(typingActionId) ||
      (latestAction !== undefined && responseDismissedAt !== game.completedActions.length));
  const latestFinding =
    latestAction !== undefined &&
    game.discoveredEvidence.some((evidence) => evidence.actionId === latestAction.actionId);
  // The history button's dot: deterioration or warnings the student has not
  // opened the history to read (action results show in the response card).
  const unseenHistory =
    !historyOpen &&
    game.timeline
      .slice(historySeen)
      .some((event) => event.type === "deterioration" || event.type === "warning");

  function safelyUpdate(updater: (current: GameState) => GameState) {
    setGame((current) => {
      try {
        const next = updater(current);
        setError("");
        return next;
      } catch (updateError) {
        setError(engineMessage(updateError));
        return current;
      }
    });
  }

  function startCase() {
    safelyUpdate((current) => beginCase(current, caseDefinition));
  }

  function finishAction(actionId: string) {
    const action = actionById.get(actionId);
    safelyUpdate((current) => applyAction(current, caseDefinition, actionId));
    setTypingActionId(null);
    if (action) {
      setAvatarReaction(action.category);
      if (reactionTimer.current) clearTimeout(reactionTimer.current);
      reactionTimer.current = setTimeout(() => setAvatarReaction(null), 1100);
    }
  }

  function chooseAction(action: CaseAction) {
    if (typingActionId || game.phase !== "investigate") return;
    // Phones / tablets: the sheet covers the response card, so it slides away
    // to show the reply. Keyboard focus goes back to the category's button.
    if (compact) {
      const root = rootRef.current;
      const focusInTray = root?.querySelector(".case-dock-tray")?.contains(document.activeElement);
      setTrayOpen(false);
      if (focusInTray) {
        root
          ?.querySelector<HTMLElement>(`.case-dock-category[data-category="${action.category}"]`)
          ?.focus({ preventScroll: true });
      }
    }
    if (action.result.type === "patient_reply") {
      setTypingActionId(action.id);
      setAvatarReaction("ask");
      typingTimer.current = setTimeout(
        () => finishAction(action.id),
        typingDelay(action.result.content),
      );
      return;
    }
    finishAction(action.id);
  }

  function showCommit() {
    const leading = [...game.differential].sort((a, b) => a.rank - b.rank)[0]?.diagnosisId;
    setCommitDiagnosis(leading ?? caseDefinition.differential[0]?.id ?? "");
    setCommitTreatments(
      game.completedActions
        .filter((entry) => actionById.get(entry.actionId)?.category === "treat")
        .map((entry) => entry.actionId),
    );
    safelyUpdate((current) => openCommit(current, caseDefinition));
    setCommitOpen(true);
  }

  function closeCommit() {
    setCommitOpen(false);
    safelyUpdate((current) =>
      current.phase === "commit" ? cancelCommit(current, caseDefinition) : current,
    );
  }

  function submitCommit() {
    if (!commitDiagnosis) return;
    safelyUpdate((current) =>
      commitCase(current, caseDefinition, {
        diagnosisId: commitDiagnosis,
        treatmentIds: commitTreatments,
      }),
    );
    setCommitOpen(false);
  }

  function addDiagnosis(diagnosisId: string) {
    if (!diagnosisId) return;
    safelyUpdate((current) => addToDifferential(current, caseDefinition, diagnosisId));
  }

  function moveDiagnosis(diagnosisId: string, direction: -1 | 1) {
    const ranked = [...game.differential].sort((a, b) => a.rank - b.rank);
    const index = ranked.findIndex((entry) => entry.diagnosisId === diagnosisId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ranked.length) return;
    [ranked[index], ranked[target]] = [ranked[target]!, ranked[index]!];
    safelyUpdate((current) =>
      rankDifferential(
        current,
        caseDefinition,
        ranked.map((entry) => entry.diagnosisId),
      ),
    );
  }

  function dropDiagnosis(targetId: string) {
    if (!draggedDiagnosis || draggedDiagnosis === targetId) return;
    const ids = [...game.differential]
      .sort((a, b) => a.rank - b.rank)
      .map((entry) => entry.diagnosisId);
    const from = ids.indexOf(draggedDiagnosis);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(to, 0, ids.splice(from, 1)[0]!);
    safelyUpdate((current) => rankDifferential(current, caseDefinition, ids));
    setDraggedDiagnosis(null);
  }

  function openWorkspace(tool: RightTab = activeTool) {
    setActiveTool(tool);
    setWorkspaceOpen(true);
    if (tool === "chart") setUnreadFindings(0);
    // Phones / tablets: the tool opens inside the case-tools drawer.
    if (compact) {
      setHistoryOpen(false);
      setTrayOpen(false);
      setCoachOpen(false);
      setMenuOpen(false);
      setToolsOpen(true);
    }
  }

  /** Back from a tool: to the tools list in the drawer, or to the ward on desktop. */
  function closeWorkspace() {
    setWorkspaceOpen(false);
  }

  /** Phones / tablets: the left drawer, opening on the tools list. */
  function openTools() {
    setHistoryOpen(false);
    setTrayOpen(false);
    setCoachOpen(false);
    setMenuOpen(false);
    setWorkspaceOpen(false);
    setToolsOpen(true);
  }

  function closeTools() {
    setToolsOpen(false);
  }

  /** Phones / tablets: the right drawer; the response card has been read there. */
  function openHistory() {
    setToolsOpen(false);
    setTrayOpen(false);
    setCoachOpen(false);
    setMenuOpen(false);
    setResponseDismissedAt(game.completedActions.length);
    setHistoryOpen(true);
  }

  /** Clear the stage so the tour describes the HUD as a first-timer sees it. */
  function openTour() {
    setTrayOpen(false);
    setCoachOpen(false);
    setHistoryOpen(false);
    setToolsOpen(false);
    setMenuOpen(false);
    setWorkspaceOpen(false);
    setTourOpen(true);
  }

  function closeTour() {
    setTourOpen(false);
    // Hand focus back to the control that replays it.
    requestAnimationFrame(() => {
      const trigger = [...document.querySelectorAll<HTMLElement>('[data-tour="tour-button"]')].find(
        (element) => element.getClientRects().length > 0,
      );
      trigger?.focus({ preventScroll: true });
    });
  }

  const tourControls: TourControls = {
    startCase: () => {
      if (game.phase === "hook") startCase();
    },
    openTray: (category) => {
      setActionCategory(category);
      setTrayOpen(true);
    },
    closeTray: () => setTrayOpen(false),
    // Phones / tablets keep the patient details and tools in the drawer.
    openTools: () => {
      if (!compact) return;
      setWorkspaceOpen(false);
      setToolsOpen(true);
    },
    closeTools: () => setToolsOpen(false),
  };

  /**
   * The stabilisation prompt's shortcut: show the Treat options, clearing any
   * sheet that would cover them. It only opens the list; choosing (or not) is
   * the student's call.
   */
  function viewTreatments() {
    setToolsOpen(false);
    setWorkspaceOpen(false);
    setHistoryOpen(false);
    setCoachOpen(false);
    setActionCategory("treat");
    setTrayOpen(true);
    requestAnimationFrame(() => {
      const tray = [...document.querySelectorAll<HTMLElement>('[data-tour="tray"]')].find(
        (element) => element.getClientRects().length > 0,
      );
      tray?.focus({ preventScroll: true });
    });
  }

  function askForHint() {
    safelyUpdate((current) => requestNextHint(current, caseDefinition));
  }

  /** Tap a dock category to open its tray; tap it again to put the ward back. */
  function selectCategory(category: ActionCategory) {
    // Phones / tablets: the dock stays usable beside a drawer; acting closes it.
    setToolsOpen(false);
    setHistoryOpen(false);
    setMenuOpen(false);
    if (compact) setCoachOpen(false);
    if (trayOpen && actionCategory === category) {
      setTrayOpen(false);
      return;
    }
    setActionCategory(category);
    setTrayOpen(true);
  }

  const workspacePanel = (
    <ClinicalWorkspace
      game={game}
      caseDefinition={caseDefinition}
      tool={activeTool}
      notes={clinicalNotes}
      draggedDiagnosis={draggedDiagnosis}
      onClose={closeWorkspace}
      backLabel={compact ? "Back to case tools" : undefined}
      onDismiss={compact ? closeTools : undefined}
      onNotes={setClinicalNotes}
      onDragStart={setDraggedDiagnosis}
      onDrop={dropDiagnosis}
      onAdd={addDiagnosis}
      onMove={moveDiagnosis}
      onRemove={(diagnosisId) =>
        safelyUpdate((current) => removeFromDifferential(current, caseDefinition, diagnosisId))
      }
      onConfidence={(diagnosisId, confidence) =>
        safelyUpdate((current) =>
          setDifferentialConfidence(current, caseDefinition, diagnosisId, confidence),
        )
      }
      onTag={(diagnosisId, evidenceId, relationship) =>
        safelyUpdate((current) =>
          tagEvidence(current, caseDefinition, diagnosisId, evidenceId, relationship),
        )
      }
    />
  );

  if (game.phase === "debrief") {
    return (
      <CaseDebrief
        game={game}
        caseDefinition={caseDefinition}
        nextCase={nextCase}
        onRetry={() => {
          clearEncounter(caseDefinition.id, owner);
          setGame(createInitialState(caseDefinition));
          setClinicalNotes("");
          previousEvidenceCount.current = 0;
          resetEphemeralUi();
        }}
      />
    );
  }

  const casePanel = (variant: "panel" | "drawer", className: string, announceVitals: boolean) => (
    <CasePanel
      caseDefinition={caseDefinition}
      game={game}
      onOpenWorkspace={(tool) => openWorkspace(tool)}
      unreadFindings={unreadFindings}
      vitalsFeed={vitalsFeed}
      stability={stability}
      onViewTreatments={viewTreatments}
      announceVitals={announceVitals}
      variant={variant}
      className={className}
    />
  );

  const typingAction = typingActionId ? actionById.get(typingActionId) : undefined;

  const hintPanel = (
    <HintPanel
      game={game}
      nextHint={nextHint}
      onHint={askForHint}
      critical={stability.level === "critical"}
    />
  );

  return (
    <HudTipsEnabled.Provider value={compact}>
      <HudTipProvider delayDuration={350} skipDelayDuration={250}>
        <div ref={rootRef} className="case-cockpit case-immersive">
          {/* The ward itself — a static render; everything below floats over it */}
          <WardBackdrop image={wardImage} framing={framing} />

          <div
            className="case-immersive-ui"
            data-history={historyExpanded ? "expanded" : "normal"}
            data-tray={trayOpen ? "open" : "closed"}
          >
            <div className="case-ui-top" data-hud="top">
              <EncounterTopBar
                caseDefinition={caseDefinition}
                game={game}
                menuOpen={menuOpen}
                onMenuOpenChange={setMenuOpen}
                onOpenTour={openTour}
              />
            </div>

            {/* Case identity, vitals monitor + tools (desktop) */}
            <aside className="case-ui-left">
              {casePanel("panel", "min-h-0 overflow-y-auto", true)}
            </aside>

            {/* Over the patient: status and errors; below lg also the stage
                controls (tools, clock, history; hint, commit) and the
                latest response */}
            <div className="case-ui-center" data-hud="stage">
              <StageTopRow
                toolsOpen={toolsOpen}
                historyOpen={historyOpen}
                unreadFindings={unreadFindings}
                unseenHistory={unseenHistory}
                onOpenTools={openTools}
                onOpenHistory={openHistory}
              />
              <PatientStatusChips
                game={game}
                typing={Boolean(typingActionId)}
                level={stability.level}
                cue={stability.cue}
              />
              {error && (
                <div
                  role="alert"
                  className="case-float-panel flex items-center gap-2 px-4 py-3 text-sm font-bold text-[var(--case-critical)]"
                >
                  <AlertTriangle className="size-4 shrink-0" /> {error}
                  <button
                    type="button"
                    onClick={() => setError("")}
                    className="ml-auto"
                    aria-label="Dismiss"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              )}
              {stability.guidance && (
                <div className="case-stage-prompt">
                  <StabilityPrompt
                    guidance={stability.guidance}
                    onViewTreatments={viewTreatments}
                    onHide={stability.hideGuidance}
                  />
                </div>
              )}
              {showResponse && (
                <LatestResponse
                  caseDefinition={caseDefinition}
                  game={game}
                  actionById={actionById}
                  typingAction={typingAction}
                  findingAdded={latestFinding}
                  announce={compact && !historyOpen}
                  onOpenHistory={openHistory}
                  onOpenChart={() => openWorkspace("chart")}
                  onDismiss={() => setResponseDismissedAt(game.completedActions.length)}
                />
              )}
              <StageCorner
                coachOpen={compact && coachOpen}
                onToggleCoach={() => setCoachOpen((open) => !open)}
                hintPanel={hintPanel}
                canCommit={game.phase === "investigate"}
                commitReady={commitReadiness.ready}
                onCommit={showCommit}
              />
            </div>

            {/* Complete history (desktop) */}
            <aside className="case-ui-right">
              <InteractionHistory
                caseDefinition={caseDefinition}
                game={game}
                actionById={actionById}
                typingAction={typingAction}
                onStart={startCase}
                expanded={historyExpanded}
                onToggleExpand={() => setHistoryExpanded((open) => !open)}
                className="min-h-0 flex-1"
              />
            </aside>

            {/* Phones / tablets: the bedside monitor as a strip above the dock */}
            <div className="case-ui-vitals">
              <VitalsMonitor
                game={game}
                feed={vitalsFeed}
                stability={stability}
                announce
                layout="strip"
              />
            </div>

            {/* Clinical actions */}
            <div className="case-ui-bottom" data-hud="bottom">
              <ClinicalDock
                caseDefinition={caseDefinition}
                game={game}
                actions={actions}
                category={actionCategory}
                trayOpen={trayOpen}
                completedIds={completedIds}
                busy={Boolean(typingActionId)}
                onSelectCategory={selectCategory}
                onCloseTray={() => setTrayOpen(false)}
                onChoose={chooseAction}
                onStart={startCase}
              />
            </div>

            <div className="case-ui-commit">
              <button
                type="button"
                data-tour="commit"
                onClick={showCommit}
                disabled={game.phase !== "investigate"}
                className={`case-primary-button px-6 py-3.5 text-base ${commitReadiness.ready ? "case-commit-ready" : ""}`}
              >
                <span className="grid size-6 place-items-center rounded-full bg-white/20">
                  <Check className="size-4" />
                </span>
                Commit diagnosis
              </button>
            </div>
          </div>

          {/* Stability changes, read once each (the monitor's own region reads
              individual vitals). The alternating space makes a repeated message
              count as new. */}
          <p className="sr-only" aria-live="assertive">
            {stability.announcement.urgent
              ? `${stability.announcement.text}${stability.announcement.id % 2 ? "\u00a0" : ""}`
              : ""}
          </p>
          <p className="sr-only" aria-live="polite">
            {stability.announcement.urgent
              ? ""
              : `${stability.announcement.text}${stability.announcement.id % 2 ? "\u00a0" : ""}`}
          </p>

          {/* Desktop toast; phones / tablets show "Added to chart" on the response card. */}
          {findingNotice && !compact && (
            <div className="case-finding-notice" role="status" aria-live="polite">
              <span className="grid size-8 place-items-center rounded-full bg-[var(--case-mint-soft)] text-[var(--case-mint-ink)]">
                <Check className="size-4" />
              </span>
              <span className="text-sm font-black text-slate-800">Finding added to chart</span>
              <button type="button" onClick={() => openWorkspace("chart")}>
                View chart <ChevronRight className="size-4" />
              </button>
            </div>
          )}

          {/* Dr. Ambrose coach — the single home for hints. Desktop: the bottom-
              left corner; phones / tablets: the stage corner (StageCorner). */}
          <div className="case-coach-anchor">
            {coachOpen && !compact && (
              <div className="case-coach-popover mb-2 !static w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl">
                {hintPanel}
              </div>
            )}
            <button
              type="button"
              onClick={() => setCoachOpen((open) => !open)}
              aria-expanded={coachOpen}
              aria-label={`Request a hint from ${DR_AMBROSE.name}`}
              data-tour="hint"
              className="hidden items-center gap-2 rounded-full border border-[var(--case-yellow)] lg:flex bg-[var(--case-yellow-soft)] py-1 pl-1 pr-2 shadow-lg transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--case-yellow)] sm:pr-3"
            >
              <DrAmbrose expression="thinking" variant="logo" className="w-10 shrink-0" />
              <span className="hidden text-xs font-black text-[var(--case-yellow-ink)] sm:inline">
                Request a hint
              </span>
            </button>
          </div>

          {compact && (
            <>
              {/* Case tools: the tools list, or one tool, sliding within the drawer */}
              <HudDrawer
                id="case-tools-drawer"
                side="left"
                open={toolsOpen}
                label={workspaceOpen ? workspaceToolMeta[activeTool].label : "Case tools"}
                onClose={closeTools}
                className="case-drawer-tools"
              >
                <div className="case-drawer-views" data-view={workspaceOpen ? "tool" : "list"}>
                  <div className="case-drawer-view" inert={workspaceOpen}>
                    <DrawerHeader
                      icon={<Layers className="size-5" />}
                      title="Case tools"
                      subtitle={`${caseDefinition.patient.name}, ${caseDefinition.patient.age} · ${caseDefinition.patient.sex}`}
                      closeLabel="Close case tools"
                      closeTip="Close case tools and return to the patient"
                      onClose={closeTools}
                    />
                    <div className="case-drawer-scroll px-3 pb-4">
                      {casePanel("drawer", "", false)}
                    </div>
                  </div>
                  <div className="case-drawer-view case-drawer-tool" inert={!workspaceOpen}>
                    {workspacePanel}
                  </div>
                </div>
              </HudDrawer>

              {/* Interaction history: opens on the latest entry */}
              <HudDrawer
                id="case-history-drawer"
                side="right"
                open={historyOpen}
                label="Interaction history"
                onClose={() => setHistoryOpen(false)}
                className="case-drawer-history"
              >
                <InteractionHistory
                  caseDefinition={caseDefinition}
                  game={game}
                  actionById={actionById}
                  typingAction={typingAction}
                  onStart={startCase}
                  onClose={() => setHistoryOpen(false)}
                  active={historyOpen}
                  className="h-full"
                />
              </HudDrawer>
            </>
          )}

          {/* Clinical workspace (desktop): one tool at a time, from the right */}
          {!compact && (
            <MobileSheet
              open={workspaceOpen}
              label={workspaceToolMeta[activeTool].label}
              onClose={closeWorkspace}
              withCloseRow={false}
            >
              {workspacePanel}
            </MobileSheet>
          )}

          <CommitDialog
            open={commitOpen}
            caseDefinition={caseDefinition}
            diagnosisId={commitDiagnosis}
            treatmentIds={commitTreatments}
            readiness={commitReadiness}
            onDiagnosis={setCommitDiagnosis}
            onToggleTreatment={(id) =>
              setCommitTreatments((current) =>
                current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
              )
            }
            onClose={closeCommit}
            onSubmit={submitCommit}
          />

          <CaseTour
            open={tourOpen}
            context={{ phase: game.phase }}
            controls={tourControls}
            onClose={closeTour}
          />
        </div>
      </HudTipProvider>
    </HudTipsEnabled.Provider>
  );
}

/** Accessible sheet for the desktop clinical workspace (a side panel from the right). */
function MobileSheet({
  open,
  label,
  onClose,
  withCloseRow = true,
  children,
}: {
  open: boolean;
  label: string;
  onClose: () => void;
  /** Panels that render their own header/back button opt out of this row. */
  withCloseRow?: boolean;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  // Callers pass a fresh `onClose` every render. Read it through a ref so the
  // effect below runs only when the sheet opens; otherwise every keystroke in a
  // child input (e.g. clinical notes) re-runs it and steals focus.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const focusFrame = requestAnimationFrame(() => {
      dialogRef.current
        ?.querySelector<HTMLElement>("button, [href], textarea, input, select")
        ?.focus();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(focusFrame);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="case-workspace-mobile">
      <button
        type="button"
        className="case-workspace-scrim"
        onClick={onClose}
        aria-label={`Close ${label.toLowerCase()}`}
      />
      <div
        ref={dialogRef}
        className="case-workspace-drawer flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        {withCloseRow && (
          <div className="flex justify-end px-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--case-accent)]"
              aria-label={`Close ${label.toLowerCase()}`}
            >
              <X className="size-4" />
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
