import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  CircleDot,
  Cloud,
  CloudOff,
  Compass,
  ListTree,
  LogOut,
  PanelLeftOpen,
  RotateCcw,
  Undo2,
} from "lucide-react";
import { BrandMark } from "@/components/brand-logo";
import { useIsMobile } from "@/hooks/use-mobile";
import "../../../anatomy-lab.css";
import "../pathways.css";
import { getStructure } from "../../../catalog/catalog";
import { useAnatomyData } from "../../../data/use-anatomy-data";
import type { Atlas } from "../../../engine/anatomy";
import type { LabelSpec, LoadStatus, ViewerHandle, ViewInsets } from "../../../engine/viewer-types";
import {
  contextParts,
  createWorkspaceReducer,
  INITIAL_WORKSPACE,
  inventoryParts,
  resolveRender,
  scenePartSet,
  spatialSupport,
  type WorkspaceAction,
  type WorkspaceState,
} from "../../../state/workspace";
import { InfoPanel } from "../../../ui/info-panel";
import type { ExplorerActions } from "../../../ui/types";
import { ModeDock, OrientationCube, SceneStatus, ViewToolbar } from "../../../ui/viewport-controls";
import { nextModule } from "../../content/catalogue";
import { getDiagram } from "../../diagrams";
import { isWithinView, nearestView } from "../../engine/camera";
import {
  attemptReducer,
  completedBy,
  initialAttempt,
  type AttemptAction,
  type AttemptState,
} from "../../engine/lifecycle";
import { ANSWER_SENSITIVE } from "../../engine/types";
import { emptyResponse, type Response } from "../../engine/validate";
import { recordDraft, recordPosition, recordStep } from "../../progress/actions";
import {
  isStepComplete,
  resumeTarget,
  stageOfStep,
  stageStatus,
  STATUS_LABEL,
  type Status,
} from "../../progress/model";
import type { SaveState } from "../../progress/store";
import { useProgress } from "../../progress/use-progress";
import {
  cameraParts,
  configureScene,
  displayName,
  guidedLabelSpecs,
  lessonScene,
  markerSpecs,
  matchesStructure,
  pickedStructure,
  sideParts,
} from "../../scene-config";
import {
  currentAttempt,
  currentQuestion,
  requiredStructures,
  viewPolicy,
  type WorkspaceMode,
} from "../../session";
import {
  STAGE_META,
  STAGES,
  type ModuleDef,
  type PathwayDef,
  type StageKey,
  type StepDef,
  type Visual,
} from "../../schema";
import { visualKey } from "../../anchor-needs";
import { identifyMarkers } from "../activities/activity-views";
import { DiagramView } from "./diagram-view";
import { LessonPanel } from "./lesson-panel";
import { Outline } from "./outline";
import { TestRecap } from "./recap";
import { AppErrorBoundary } from "@/components/errors/error-boundary";
import { viewerCrash } from "@/features/anatomy-lab/engine/viewer-crash";

const loadViewer = () => import("../../../engine/scene");
const AnatomyViewer = lazy(loadViewer);

const nowIso = () => new Date().toISOString();
type Nav = { stage: StageKey; stepId: string };

/**
 * The step visual currently on screen (camera stop / revealed layer / the step's own visual) and
 * its view key (for view-aware label anchors, see anchor-needs.ts).
 */
function currentVisual(
  step: StepDef,
  attempt: AttemptState,
  viewIndex: number,
): { visual: Visual; key: string } {
  const a = step.activity;
  if (a.template === "guided_camera_step") {
    const s = a.stops[viewIndex] ?? a.stops[0]!;
    return { visual: { kind: "scene", scene: s.scene }, key: visualKey(step.id, s.id) };
  }
  if (a.template === "guided_reveal" && attempt.revealed > 0) {
    const l = a.layers[Math.min(viewIndex, attempt.revealed - 1)];
    if (l) return { visual: l.visual, key: visualKey(step.id, l.id) };
  }
  return { visual: step.visual, key: visualKey(step.id) };
}

const STATUS_ICON: Record<Status, typeof Circle> = {
  "not-started": Circle,
  "in-progress": CircleDot,
  completed: CheckCircle2,
};

export interface GuidedWorkspaceProps {
  pathway: PathwayDef;
  module: ModuleDef;
  initialStage?: StageKey;
  initialStep?: string;
  /** Leave the workspace (after Save & Exit). */
  onExit: (to: "module" | "pathway") => void;
  /** Open another module of the pathway. */
  onOpenModule?: (moduleId: string) => void;
}

export function GuidedWorkspace({
  pathway,
  module: m,
  initialStage,
  initialStep,
  onExit,
  onOpenModule,
}: GuidedWorkspaceProps) {
  const isMobile = useIsMobile();
  const data = useAnatomyData();
  const { catalog, atlas } = data;
  const { doc, status, store, loaded } = useProgress();
  const mp = doc.pathways[pathway.id]?.modules[m.id];

  // ---------------------------------------------------------------- navigation
  const [nav, setNav] = useState<Nav | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [recapOpen, setRecapOpen] = useState(false);
  const [returnTo, setReturnTo] = useState<Nav | null>(null);
  useEffect(() => {
    if (nav) return;
    const valid = initialStep && stageOfStep(m, initialStep);
    if (valid) {
      setNav({ stage: valid, stepId: initialStep });
      return;
    }
    if (!loaded) return;
    const stage =
      initialStage && m.stages.some((s) => s.key === initialStage) ? initialStage : undefined;
    setNav(resumeTarget(m, mp, stage));
    if (initialStep)
      setNotice(
        "That step is no longer part of this module, so you're at the nearest step instead.",
      );
  }, [nav, loaded, initialStep, initialStage, m, mp]);

  const stage = nav?.stage ?? "discover";
  const stageDef = m.stages.find((s) => s.key === stage)!;
  const stepIndex = Math.max(
    0,
    stageDef.steps.findIndex((s) => s.id === nav?.stepId),
  );
  const step = stageDef.steps[stepIndex]!;

  // ---------------------------------------------------------------- activity state (session only)
  const ctx = useMemo(
    () => (catalog ? { matchesStructure: matchesStructure(catalog, m.side), side: m.side } : null),
    [catalog, m.side],
  );
  const [attempts, setAttempts] = useState<Record<string, AttemptState>>({});
  const attemptsRef = useRef(attempts);
  const getAttempt = useCallback(
    (s: StepDef): AttemptState => {
      const existing = attemptsRef.current[s.id];
      if (existing) return existing;
      const fresh = initialAttempt(s.activity);
      // Restore a saved practice draft (never for Test Yourself).
      const draft = mp?.draft;
      const stageKey = stageOfStep(m, s.id);
      if (draft?.stepId === s.id && stageKey !== "test") {
        const r = draft.response as Response | null;
        const empty = emptyResponse(s.activity);
        if (r && empty && r.kind === empty.kind) return { ...fresh, response: r };
      }
      return fresh;
    },
    [m, mp?.draft],
  );
  const attempt = getAttempt(step);
  const [viewIndexes, setViewIndexes] = useState<Record<string, number>>({});
  const viewIndex =
    viewIndexes[step.id] ??
    (step.activity.template === "guided_reveal" ? Math.max(0, attempt.revealed - 1) : 0);
  const setViewIndex = (i: number) => setViewIndexes((v) => ({ ...v, [step.id]: i }));
  const [markersOn, setMarkersOn] = useState(false);
  const [announce, setAnnounce] = useState("");

  const act = useCallback(
    (a: AttemptAction, target: StepDef = step) => {
      if (!ctx) return;
      const prev = attemptsRef.current[target.id] ?? getAttempt(target);
      const next = attemptReducer(target.activity, ctx)(prev, a);
      if (next === prev) return;
      attemptsRef.current = { ...attemptsRef.current, [target.id]: next };
      setAttempts(attemptsRef.current);
      if (completedBy(prev, next)) {
        store.update(pathway.id, recordStep(m, target.id, nowIso()));
        setAnnounce(`${target.title}: completed.`);
      } else if (a.type === "check") {
        const qa = currentAttempt(target.activity, next);
        if (qa.result) setAnnounce(qa.result.correct ? "Correct." : "Not quite yet.");
      }
    },
    [ctx, step, getAttempt, store, pathway.id, m],
  );

  // ---------------------------------------------------------------- workspace + renderer
  const reducer = useRef<((s: WorkspaceState, a: WorkspaceAction) => WorkspaceState) | null>(null);
  if (catalog && !reducer.current) reducer.current = createWorkspaceReducer(catalog);
  const [ws, dispatch] = useReducer(
    (s: WorkspaceState, a: WorkspaceAction) => (reducer.current ? reducer.current(s, a) : s),
    INITIAL_WORKSPACE,
  );
  const wsRef = useRef(ws);
  wsRef.current = ws;
  const viewer = useRef<ViewerHandle | null>(null);
  const [viewerReady, setViewerReady] = useState(false);
  const [viewerKey, setViewerKey] = useState(0);
  const [viewerError, setViewerError] = useState<{
    kind: "webgl" | "context";
    message: string;
  } | null>(null);
  const [load, setLoad] = useState<LoadStatus>({ pending: 0, required: 0, failed: false });
  const [mode, setMode] = useState<WorkspaceMode>("guided");
  const exploreSnap = useRef<{
    state: WorkspaceState;
    camera: ReturnType<ViewerHandle["getCamera"]> | null;
  } | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(
    () => typeof window === "undefined" || window.innerWidth >= 1180,
  );
  const [sheet, setSheet] = useState<"peek" | "full" | "outline">("peek");
  const [size, setSize] = useState({ w: 1280, h: 800 });
  const [exitState, setExitState] = useState<null | "saving" | SaveState>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const orientationRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    const resize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    resize();
    window.addEventListener("resize", resize);
    return () => {
      mq.removeEventListener("change", update);
      window.removeEventListener("resize", resize);
    };
  }, []);

  // The module's structures load once; steps only reconfigure them.
  const scene = useMemo(() => (catalog ? lessonScene(catalog, m) : null), [catalog, m]);
  useEffect(() => {
    if (scene && ws.scene?.id !== scene.id) dispatch({ type: "loadScene", scene });
  }, [scene, ws.scene?.id]);

  const { visual, key: viewKey } = currentVisual(step, attempt, viewIndex);
  const sceneCfg = visual.kind === "scene" ? visual.scene : null;
  const q = currentQuestion(step.activity, attempt);
  const qa = currentAttempt(step.activity, attempt);
  const policy = viewPolicy({ stage, def: step.activity, attempt, scene: sceneCfg, mode });
  const resolved = policy.resolved;

  // Missing geometry / WebGL → explicit unavailable state (never a silent completion). Steps whose
  // 3D view is only illustrative (a question that can be answered from the text) stay available.
  const needsModel =
    requiredStructures(step).length > 0 ||
    step.activity.template === "orientation_challenge" ||
    step.activity.template === "guided_camera_step" ||
    (step.activity.template === "guided_reveal" &&
      step.activity.layers.some((l) => l.visual.kind === "scene"));
  const unavailable = useMemo(() => {
    if (!catalog) return null;
    if (needsModel && viewerError)
      return { message: `The 3D view isn't available: ${viewerError.message}` };
    if (needsModel && load.failed)
      return {
        message: "Part of the 3D model failed to download.",
        retry: () => viewer.current?.retry(),
      };
    const missing = requiredStructures(step).filter(
      (id) => sideParts(catalog, id, m.side).length === 0,
    );
    if (missing.length)
      return {
        message: `This activity needs ${missing.map((id) => displayName(catalog, id)).join(", ")}, which could not be loaded in 3D on this device.`,
      };
    return null;
  }, [catalog, needsModel, step, viewerError, load.failed, m.side]);

  // Visual configuration for the current step (no reload; just visibility/opacity/highlight).
  const pickedId = qa.response?.kind === "structure" ? qa.response.id : null;
  const assembleIds =
    q.template === "assemble_scene" && qa.response?.kind === "set" ? qa.response.ids : null;
  const assembleKey = assembleIds?.join() ?? "";
  // Keyed on the view itself (step, camera stop or reveal layer), not on the view index: a reveal
  // step's own visual and its first layer share index 0, so an index key would never apply the
  // first revealed layer.
  const configKey = visual.kind === "scene" ? viewKey : `${step.id}:d`;
  useEffect(() => {
    if (!catalog || !sceneCfg || mode !== "guided" || !ws.scene) return;
    const highlights: Record<string, 1 | 2> = {};
    if (q.template === "identify_3d") {
      if (pickedId) highlights[pickedId] = 2;
      if (qa.phase === "correct" || qa.solutionShown) highlights[q.target] = 1;
    }
    dispatch({
      type: "configure",
      config: configureScene(catalog, m, sceneCfg, {
        ...(assembleIds ? { show: assembleIds } : {}),
        highlights,
      }),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on what changes the picture
  }, [catalog, configKey, mode, ws.scene?.id, pickedId, qa.phase, qa.solutionShown, assembleKey]);

  // Camera: frame the step's stop when the visual changes (not on every answer change).
  const armedAt = useRef(0);
  useEffect(() => {
    if (!catalog || !sceneCfg || !viewerReady || mode !== "guided" || !ws.scene) return;
    const parts = cameraParts(catalog, m, sceneCfg);
    // Frame the authored focus as a whole: the new step's visibility has not reached the viewer
    // yet (it is dispatched in the same commit), and the anchor generator frames the same way.
    viewer.current?.frame(parts, sceneCfg.camera.view, {
      margin: sceneCfg.camera.margin ?? 1,
      includeHidden: true,
    });
    armedAt.current = performance.now() + (reducedMotion ? 150 : 750);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the visual changes
  }, [catalog, configKey, viewerReady, ws.scene?.id]);

  // Camera tour: a stop counts as visited once it is on screen in guided mode.
  useEffect(() => {
    if (step.activity.template !== "guided_camera_step" || mode !== "guided" || unavailable) return;
    const stop = step.activity.stops[viewIndex];
    if (stop && !attempt.visited.includes(stop.id)) act({ type: "visit", stopId: stop.id });
  }, [step, viewIndex, mode, unavailable, attempt.visited, act]);

  // Orientation challenges: validated from the live camera, only in guided mode.
  useEffect(() => {
    const v = viewer.current;
    if (
      !policy.cameraCounts ||
      !viewerReady ||
      !v ||
      q.template !== "orientation_challenge" ||
      unavailable
    )
      return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const target = q.target;
    const tol = q.toleranceDeg;
    const unsub = v.subscribeCamera((quat) => {
      const near = nearestView(quat);
      if (orientationRef.current)
        orientationRef.current.textContent = `${near.view.replace("-", " ")} (about ${Math.round(near.angle)}° off)`;
      clearTimeout(timer);
      if (performance.now() < armedAt.current) return;
      if (isWithinView(quat, target, tol))
        timer = setTimeout(() => act({ type: "orientation", ok: true }), 450);
    });
    return () => {
      unsub();
      clearTimeout(timer);
    };
  }, [policy.cameraCounts, viewerReady, q, unavailable, act]);

  // Resume position: saved on stable location changes, not on every click.
  useEffect(() => {
    if (!nav || !loaded) return;
    const t = setTimeout(
      () => store.update(pathway.id, recordPosition(m, nav.stage, nav.stepId, nowIso())),
      900,
    );
    return () => clearTimeout(t);
  }, [nav, loaded, store, pathway.id, m]);

  // Minimal draft for multi-item practice activities.
  useEffect(() => {
    if (stage === "test" || attempt.complete || !nav) return;
    const r = attempt.response;
    if (!r || !["map", "order", "set"].includes(r.kind)) return;
    if (JSON.stringify(r) === JSON.stringify(emptyResponse(step.activity))) return;
    const t = setTimeout(
      () => store.update(pathway.id, recordDraft(m, step.id, r, nowIso())),
      1500,
    );
    return () => clearTimeout(t);
  }, [attempt.response, attempt.complete, stage, step, nav, store, pathway.id, m]);

  // Focus the step heading when the step changes (screen readers hear where they are).
  useEffect(() => {
    if (!nav) return;
    setMarkersOn(false);
    setAnnounce(
      `${STAGE_META[nav.stage].label}, step ${stepIndex + 1} of ${stageDef.steps.length}: ${step.neutralTitle && nav.stage === "test" ? step.neutralTitle : step.title}`,
    );
    headingRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav?.stepId, recapOpen]);

  // Dev-only handle for automated QA (stripped from production builds).
  if (import.meta.env.DEV)
    (window as unknown as Record<string, unknown>)["__gw"] = {
      stage,
      step,
      attempt,
      completed: isStepComplete(mp, step.id),
      markers:
        step.activity.template === "identify_3d" ? identifyMarkers(step.activity, step.id) : [],
      markersOf: (q: Parameters<typeof identifyMarkers>[0]) => identifyMarkers(q, step.id),
      nameOf: (id: string) => (catalog ? displayName(catalog, id) : id),
      regionNumber: (diagramId: string, regionId: string) =>
        (getDiagram(diagramId)
          ?.shapes.filter((x) => x.role === "region")
          .findIndex((x) => x.id === regionId) ?? -2) + 1,
      act,
      mode,
      policy,
      go: (stage: StageKey, stepId: string) => setNav({ stage, stepId }),
      view: setViewIndex,
    };

  // ---------------------------------------------------------------- render inputs
  const render = useMemo(() => (catalog ? resolveRender(catalog, ws) : null), [catalog, ws]);
  const required = useMemo(() => [...scenePartSet(ws)], [ws.scene, ws.extraParts]); // eslint-disable-line react-hooks/exhaustive-deps
  const spatial = useMemo(
    () => (catalog && render ? spatialSupport(catalog, render.visible) : null),
    [catalog, render],
  );
  const inventory = useMemo(
    () =>
      catalog && render
        ? inventoryParts(catalog, { ...ws, mode: "assembled" }, render.visible)
        : [],
    [catalog, render], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const labels = useMemo<LabelSpec[]>(() => {
    if (!catalog || !ws.scene) return [];
    const out: LabelSpec[] = [];
    const nameLabel = (id: string, tone: "selected" | "related", key: string) => {
      const parts = contextParts(catalog, ws, id);
      if (parts.length) out.push({ key, text: getStructure(catalog, id)?.name ?? id, parts, tone });
    };
    if (mode === "explore") {
      if (ws.labels && ws.selectedId) nameLabel(ws.selectedId, "selected", "sel");
      if (ws.labels && ws.relatedId) nameLabel(ws.relatedId, "related", "rel");
      return out;
    }
    if (sceneCfg && policy.guidedLabels)
      out.push(...guidedLabelSpecs(catalog, m, sceneCfg, viewKey));
    if (q.template === "identify_3d" && resolved) {
      if (qa.phase === "correct" || qa.solutionShown) nameLabel(q.target, "selected", "target");
      if (
        pickedId &&
        qa.phase !== "correct" &&
        !(ctx?.matchesStructure(pickedId, q.target) ?? false)
      )
        nameLabel(pickedId, "related", "picked");
    } else if (policy.selectionNames && ws.selectedId) nameLabel(ws.selectedId, "selected", "sel");
    if (q.template === "label_anchors" && q.surface.kind === "scene") {
      const specs = markerSpecs(
        catalog,
        m,
        q.anchors.map((x) => x.ref),
        viewKey,
      );
      const value = qa.response?.kind === "map" ? qa.response.value : {};
      out.push(
        ...specs.map((s, i) => {
          if (!resolved) return s;
          const a = q.anchors[i]!;
          const shown = qa.solutionShown ? q.answer[a.id] : value[a.id];
          const text = q.labels.find((l) => l.id === shown)?.text;
          return text ? { ...s, tone: "guided" as const, text: `${i + 1} · ${text}` } : s;
        }),
      );
    }
    if (q.template === "identify_3d" && markersOn && !resolved)
      out.push(...markerSpecs(catalog, m, identifyMarkers(q, step.id), viewKey));
    return out;
  }, [
    catalog,
    ws,
    mode,
    sceneCfg,
    policy.guidedLabels,
    policy.selectionNames,
    q,
    qa,
    resolved,
    pickedId,
    ctx,
    markersOn,
    step.id,
    viewKey,
    m,
  ]);
  const nameOf = useCallback(
    (i: number) =>
      catalog
        ? (catalog.structures.get(catalog.partStructure[i]!)?.name ?? catalog.parts[i]!.name)
        : "",
    [catalog],
  );
  const inventoryRank = useCallback(
    (p: Atlas["parts"][number]) =>
      ["skeletal", "muscular", "arterial", "venous", "nervous"].indexOf(p.system),
    [],
  );

  // ---------------------------------------------------------------- picks
  const onPick = useCallback(
    (i: number | null) => {
      if (i === null || !catalog) return;
      const sid = pickedStructure(catalog, i);
      if (!sid) return;
      switch (policy.picks) {
        case "explore":
          dispatch({ type: "select", id: sid, pushHistory: true });
          if (isMobile) setSheet("peek");
          return;
        case "activity":
          act({ type: "respond", response: { kind: "structure", id: sid } });
          return;
        case "select":
          dispatch({ type: "select", id: sid });
          return;
        default:
          return;
      }
    },
    [catalog, policy.picks, act, isMobile],
  );

  // ---------------------------------------------------------------- explore mode
  const enterExplore = () => {
    if (!policy.explore.allowed) return;
    exploreSnap.current = { state: wsRef.current, camera: viewer.current?.getCamera() ?? null };
    setMode("explore");
    dispatch({ type: "setLabels", on: true });
    setAnnounce("Explore mode. Your lesson is paused; Return to lesson restores it.");
  };
  const exitExplore = useCallback(() => {
    const snap = exploreSnap.current;
    if (snap) {
      dispatch({ type: "restore", state: snap.state });
      if (snap.camera) viewer.current?.setCamera(snap.camera);
    }
    exploreSnap.current = null;
    setMode("guided");
    setAnnounce("Back to the lesson.");
  }, []);
  const exploreActions = useMemo<ExplorerActions>(() => {
    const focus = (ids: string[]) => {
      if (!catalog) return;
      const parts = ids.flatMap((id) => contextParts(catalog, wsRef.current, id));
      if (parts.length) viewer.current?.focus(parts);
    };
    const noop = () => {};
    return {
      dispatch,
      openRegion: noop,
      openSystem: noop,
      openStructureScene: noop,
      setSide: noop,
      backToMap: noop,
      choose(id, opts) {
        dispatch({ type: "select", id, pushHistory: opts?.pushHistory ?? false });
        if (opts?.focus) focus([id]);
      },
      follow(id) {
        const prev = wsRef.current.selectedId;
        dispatch({ type: "select", id, pushHistory: true });
        setTimeout(() => focus(prev ? [prev, id] : [id]), 0);
      },
      showRelationship(id) {
        dispatch({ type: "showRelationship", id });
      },
      focusSelected() {
        if (wsRef.current.selectedId) focus([wsRef.current.selectedId]);
      },
      showInContext() {
        dispatch({ type: "setMode", mode: "assembled" });
      },
    };
  }, [catalog]);

  // ---------------------------------------------------------------- navigation actions
  const goTo = useCallback(
    (to: Nav, opts: { keepReturn?: boolean } = {}) => {
      if (mode === "explore") exitExplore();
      setRecapOpen(false);
      setNotice(null);
      if (!opts.keepReturn) setReturnTo(null);
      setNav(to);
      if (isMobile) setSheet("peek");
    },
    [mode, exitExplore, isMobile],
  );
  const flat = useMemo(
    () => m.stages.flatMap((s) => s.steps.map((x) => ({ stage: s.key, stepId: x.id }))),
    [m],
  );
  const flatIndex = flat.findIndex((x) => x.stepId === step.id);
  const prev = flatIndex > 0 ? flat[flatIndex - 1]! : null;
  const isLastTest = stage === "test" && stepIndex === stageDef.steps.length - 1;
  const nextNav = flatIndex < flat.length - 1 ? flat[flatIndex + 1]! : null;
  const completed = isStepComplete(mp, step.id);
  const goNext = () => {
    if (isLastTest) {
      setRecapOpen(true);
      return;
    }
    if (nextNav) goTo(nextNav);
  };
  const nextLabel = isLastTest
    ? "Finish and see recap"
    : nextNav && nextNav.stage !== stage
      ? `Continue to ${STAGE_META[nextNav.stage].label}`
      : completed
        ? "Continue"
        : "Next";
  const skip =
    !completed && step.required && !isLastTest
      ? () => {
          act({ type: "skip" });
          goNext();
        }
      : null;
  const review = (stepId: string) => {
    const s = stageOfStep(m, stepId);
    if (!s) return;
    setReturnTo({ stage, stepId: step.id });
    goTo({ stage: s, stepId }, { keepReturn: true });
  };
  const next = nextModule(pathway.id, m.id);

  const saveAndExit = async (to: "module" | "pathway") => {
    if (nav) store.update(pathway.id, recordPosition(m, nav.stage, nav.stepId, nowIso()));
    setExitState("saving");
    const result = await store.flush();
    if (result.kind === "error") {
      setExitState(result);
      return;
    }
    setExitState(null);
    onExit(to);
  };

  // ---------------------------------------------------------------- layout
  const narrow = !isMobile && size.w < 1180;
  const lessonWidth = narrow ? 380 : 420;
  const insets = useMemo<ViewInsets>(() => {
    if (isMobile)
      return {
        left: 8,
        right: 8,
        top: 64,
        bottom: Math.round(size.h * (sheet === "full" ? 0.8 : 0.44)),
      };
    return { left: outlineOpen ? 332 : 76, right: lessonWidth + 32 + 56, top: 88, bottom: 24 };
  }, [isMobile, size.h, sheet, outlineOpen, lessonWidth]);
  const diagram =
    visual.kind === "diagram" && mode === "guided" ? getDiagram(visual.diagramId) : undefined;
  const regionSelected = qa.response?.kind === "region" ? qa.response.id : null;
  const regionTarget = q.template === "identify_image_region" ? q.target : null;
  const anchorMarkers =
    q.template === "label_anchors" && q.surface.kind === "diagram"
      ? q.anchors.map((a, i) => {
          const value = qa.response?.kind === "map" ? qa.response.value : {};
          const shown = qa.solutionShown ? q.answer[a.id] : value[a.id];
          return {
            anchorId: a.ref,
            n: i + 1,
            ...(resolved
              ? {
                  text: q.labels.find((l) => l.id === shown)?.text,
                  state: value[a.id] === q.answer[a.id] ? ("right" as const) : ("wrong" as const),
                }
              : {}),
          };
        })
      : [];
  const stageStatusOf = (k: StageKey) => stageStatus(m, mp, k);
  const saveLabel = saveText(status, !!loaded);
  const crumbs = (
    <nav className="al-crumbs" aria-label="Breadcrumb">
      <ol>
        <li>
          <Link to="/labs/anatomy">Anatomy Lab</Link>
        </li>
        <li className="gw-crumb-mid">
          <Link to="/labs/anatomy/pathways/$pathwayId" params={{ pathwayId: pathway.id }}>
            {pathway.title}
          </Link>
        </li>
        <li aria-current="page">{m.title}</li>
      </ol>
    </nav>
  );

  const lesson =
    nav && catalog ? (
      recapOpen ? (
        <div className="gw-lesson-inner">
          <div className="gw-lesson-scroll">
            <TestRecap
              module={m}
              attempts={attempts}
              onRetryMissed={(ids) => {
                for (const id of ids) {
                  const s = stageDef.steps.find((x) => x.id === id);
                  if (s) act({ type: "reset" }, s);
                }
                goTo({ stage: "test", stepId: ids[0]! });
              }}
              onReview={(s, id) => {
                setReturnTo(null);
                goTo({ stage: s, stepId: id });
              }}
              onRedo={() => {
                for (const s of stageDef.steps) act({ type: "reset" }, s);
                goTo({ stage: "test", stepId: stageDef.steps[0]!.id });
              }}
              onBackToPathway={() => void saveAndExit("pathway")}
              {...(next && onOpenModule
                ? { nextModuleTitle: next.title, onNextModule: () => onOpenModule(next.id) }
                : {})}
            />
          </div>
        </div>
      ) : (
        <LessonPanel
          module={m}
          stage={stage}
          step={step}
          index={stepIndex}
          count={stageDef.steps.length}
          attempt={attempt}
          act={act}
          policy={policy}
          ctx={{
            catalog,
            module: m,
            retrieval: policy.retrieval,
            locked: !!unavailable,
            stepId: step.id,
          }}
          completed={completed}
          unavailable={unavailable}
          markersOn={markersOn}
          setMarkersOn={setMarkersOn}
          viewIndex={viewIndex}
          setViewIndex={setViewIndex}
          orientationRef={orientationRef}
          onPrev={prev ? () => goTo(prev) : null}
          onNext={goNext}
          nextLabel={nextLabel}
          onSkip={skip}
          onReview={review}
          headingRef={headingRef}
          returnBanner={
            <>
              {notice && (
                <p className="gw-callout" role="status">
                  {notice}
                </p>
              )}
              {viewerError && !needsModel && visual.kind === "scene" && (
                <p className="gw-callout" role="status">
                  The 3D view isn't available on this device. You can still answer this question
                  from the explanation; the model was only an illustration.
                </p>
              )}
              {returnTo && (
                <div className="gw-callout gw-return">
                  <BookOpen size={15} aria-hidden />
                  <span>Reviewing a lesson.</span>
                  <button type="button" className="al-link-btn" onClick={() => goTo(returnTo)}>
                    <Undo2 size={14} /> Back to {STAGE_META[returnTo.stage].label}
                  </button>
                </div>
              )}
            </>
          }
        />
      )
    ) : (
      <p className="al-empty" role="status">
        {data.error || "Preparing the lesson…"}
      </p>
    );

  const exploreButton = (
    <button
      type="button"
      className="al-action gw-explore-btn"
      aria-pressed={mode === "explore"}
      disabled={mode === "guided" && (!policy.explore.allowed || !!viewerError)}
      title={mode === "guided" && !policy.explore.allowed ? policy.explore.reason : undefined}
      onClick={() => (mode === "explore" ? exitExplore() : enterExplore())}
    >
      {mode === "explore" ? <Undo2 size={15} /> : <Compass size={15} />}
      <span>{mode === "explore" ? "Return to lesson" : "Explore"}</span>
    </button>
  );

  return (
    <div
      className="anatomy-lab gw"
      data-mobile={isMobile}
      data-mode={mode}
      style={
        {
          "--al-inset-left": `${insets.left}px`,
          "--al-inset-right": `${insets.right}px`,
          "--gw-lesson-w": `${lessonWidth}px`,
          "--gw-top": `${insets.top}px`,
          "--gw-bottom": `${insets.bottom}px`,
        } as CSSProperties
      }
    >
      {catalog && atlas && render && !viewerError && ws.scene && (
        <AppErrorBoundary
          scope="Anatomy pathways: 3D viewer"
          fallback={() => null}
          onError={(error) => setViewerError(viewerCrash(error))}
        >
          <Suspense fallback={null}>
            <AnatomyViewer
              key={viewerKey}
              ref={(h) => {
                viewer.current = h;
                if (import.meta.env.DEV)
                  (window as unknown as Record<string, unknown>)["__anatomyViewer"] = h;
                if (h && !viewerReady) setViewerReady(true);
              }}
              parts={catalog.parts}
              chunks={atlas.chunks}
              required={required}
              render={render}
              mode={ws.mode}
              explode={ws.explode}
              spatialGroups={spatial?.supported ? spatial.groups : null}
              inventory={inventory}
              inventoryRank={inventoryRank}
              labels={labels}
              hoverLabels={policy.hoverNames && !isMobile}
              autoRotate={false}
              insets={insets}
              reducedMotion={reducedMotion}
              nameOf={nameOf}
              onPick={onPick}
              onLoad={setLoad}
              onError={(kind, message) => setViewerError({ kind, message })}
            />
          </Suspense>
        </AppErrorBoundary>
      )}
      <div className="al-vignette" aria-hidden />
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {/* ------------------------------------------------------------ header */}
      <header className="gw-header">
        <div className="al-brand gw-brand">
          <Link to="/" className="al-logo" aria-label="Jua home">
            <BrandMark className="al-logo-mark" />
          </Link>
          <div className="gw-titles">{crumbs}</div>
        </div>
        <nav className="gw-stages" aria-label="Stages">
          {STAGES.map((k) => {
            const st = stageStatusOf(k);
            const Icon = STATUS_ICON[st];
            return (
              <button
                key={k}
                type="button"
                className="gw-stage-tab"
                data-stage={k}
                aria-current={k === stage ? "step" : undefined}
                onClick={() => goTo(resumeTarget(m, mp, k))}
              >
                <Icon size={14} aria-hidden />
                <span>{STAGE_META[k].label}</span>
                <span className="sr-only">({STATUS_LABEL[st]})</span>
              </button>
            );
          })}
        </nav>
        <div className="gw-actions">
          <span className="gw-save" role="status" data-kind={status.kind}>
            {status.kind === "error" ? (
              <CloudOff size={15} aria-hidden />
            ) : (
              <Cloud size={15} aria-hidden />
            )}
            <span className="gw-save-text">{saveLabel}</span>
            {status.kind === "error" && (
              <button type="button" className="al-link-btn" onClick={() => void store.flush()}>
                <RotateCcw size={13} /> Retry
              </button>
            )}
          </span>
          {!isMobile && exploreButton}
          <button
            type="button"
            className="al-action"
            onClick={() => void saveAndExit("module")}
            disabled={exitState === "saving"}
          >
            <LogOut size={15} />
            <span className="gw-hide-sm">{exitState === "saving" ? "Saving…" : "Save & Exit"}</span>
          </button>
        </div>
      </header>

      {exitState && exitState !== "saving" && exitState.kind === "error" && (
        <div className="al-status error gw-exit-alert" role="alert">
          <span>{exitState.message}</span>
          <button type="button" className="al-action" onClick={() => void saveAndExit("module")}>
            <RotateCcw size={14} /> Retry
          </button>
          <button type="button" className="al-action" onClick={() => onExit("module")}>
            Exit anyway
          </button>
        </div>
      )}

      {/* ------------------------------------------------------------ outline */}
      {!isMobile &&
        nav &&
        (outlineOpen ? (
          <aside className="gw-outline al-panel" aria-label="Lesson outline">
            <Outline
              module={m}
              stage={stage}
              stepId={nav.stepId}
              progress={mp}
              attempts={attempts}
              onGo={(s, id) => goTo({ stage: s, stepId: id })}
              onRecap={() => setRecapOpen(true)}
              recapOpen={recapOpen}
              onCollapse={() => setOutlineOpen(false)}
            />
          </aside>
        ) : (
          <button
            type="button"
            className="al-rail al-panel gw-rail"
            onClick={() => setOutlineOpen(true)}
            aria-label="Open lesson outline"
          >
            <PanelLeftOpen size={18} />
          </button>
        ))}

      {/* ------------------------------------------------------------ centre: diagram or status */}
      {diagram && (
        <div className="gw-diagram-stage">
          <DiagramView
            diagram={diagram}
            showLabels={
              visual.kind === "diagram" && visual.labels && (!policy.retrieval || resolved)
            }
            highlight={[
              ...(visual.kind === "diagram" ? (visual.highlight ?? []) : []),
              ...(resolved && visual.kind === "diagram" ? (visual.revealAfter ?? []) : []),
            ]}
            selectable={q.template === "identify_image_region" && !unavailable}
            selected={regionSelected}
            correctRegion={
              regionTarget && (qa.phase === "correct" || qa.solutionShown) ? regionTarget : null
            }
            wrongRegion={
              regionTarget && resolved && regionSelected !== regionTarget ? regionSelected : null
            }
            onSelect={(id) => {
              if (q.template !== "identify_image_region" || resolved || qa.phase === "correct")
                return;
              act({ type: "respond", response: { kind: "region", id } });
            }}
            markers={anchorMarkers}
          />
        </div>
      )}
      {visual.kind === "scene" &&
        mode === "guided" &&
        ANSWER_SENSITIVE.has(q.template) &&
        !resolved && (
          <p className="gw-stage-hint" aria-hidden>
            Names are hidden for this activity
          </p>
        )}

      {/* ------------------------------------------------------------ viewport chrome */}
      {ws.scene && !viewerError && (visual.kind === "scene" || mode === "explore") && (
        <>
          <div className="al-viewcol gw-viewcol">
            <OrientationCube viewer={viewer} ready={viewerReady} />
            {mode === "explore" && catalog && (
              <ViewToolbar
                catalog={catalog}
                state={ws}
                actions={exploreActions}
                viewer={viewer}
                autoRotate={false}
                setAutoRotate={() => {}}
                mobile={isMobile}
              />
            )}
          </div>
          {mode === "explore" && catalog && (
            <ModeDock
              catalog={catalog}
              state={ws}
              actions={exploreActions}
              spatialReason={spatial && !spatial.supported ? spatial.reason : null}
              mobile={isMobile}
              compact
              onOpenExplore={() => {}}
            />
          )}
          <SceneStatus
            loading={load.pending > 0 && !load.failed}
            failed={load.failed}
            label={m.title}
            onRetry={() => viewer.current?.retry()}
            onCancel={() => void saveAndExit("module")}
          />
        </>
      )}
      {mode === "explore" && (
        <div className="gw-explore-banner al-panel" role="status">
          <Compass size={16} aria-hidden />
          <span>
            <strong>Exploring.</strong> Nothing here counts towards the lesson.
          </span>
          <button type="button" className="al-action primary" onClick={exitExplore}>
            <Undo2 size={15} /> Return to lesson
          </button>
        </div>
      )}
      {viewerError && visual.kind === "scene" && (
        <div className="al-status error webgl gw-webgl" role="alert">
          <strong>{viewerError.kind === "webgl" ? "3D view unavailable" : "3D view paused"}</strong>
          <span>{viewerError.message}</span>
          <span>
            Steps that use schematics still work. 3D steps stay open in your outline until they can
            be completed.
          </span>
          {viewerError.kind === "context" && (
            <button
              type="button"
              className="al-action"
              onClick={() => {
                setViewerError(null);
                setViewerReady(false);
                setViewerKey((k) => k + 1);
              }}
            >
              <RotateCcw size={14} /> Restart the 3D view
            </button>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------ lesson panel */}
      {!isMobile ? (
        <aside className="gw-lesson al-panel" aria-label="Lesson">
          {mode === "explore" && catalog && ws.selectedId ? (
            <InfoPanel
              catalog={catalog}
              state={ws}
              actions={exploreActions}
              onCollapse={() => dispatch({ type: "select", id: null })}
              mobile={false}
            />
          ) : mode === "explore" ? (
            <div className="gw-lesson-inner">
              <div className="gw-lesson-scroll">
                <p className="al-eyebrow">Explore</p>
                <h2 className="gw-step-title">Investigate freely</h2>
                <p className="gw-body">
                  Rotate, zoom, select structures to read about them, isolate or hide them, change
                  opacity or separate them. Your lesson, camera and answers are kept exactly as they
                  were.
                </p>
              </div>
            </div>
          ) : (
            lesson
          )}
        </aside>
      ) : (
        <>
          {sheet === "outline" && (
            <button
              type="button"
              className="al-scrim"
              aria-label="Close outline"
              onClick={() => setSheet("peek")}
            />
          )}
          <aside
            className="gw-sheet al-panel"
            data-size={sheet}
            aria-label={sheet === "outline" ? "Lesson outline" : "Lesson"}
          >
            <div className="gw-sheet-bar">
              <button
                type="button"
                className="gw-sheet-grip"
                aria-label={sheet === "full" ? "Collapse lesson panel" : "Expand lesson panel"}
                onClick={() => setSheet((s) => (s === "full" ? "peek" : "full"))}
              >
                <span className="al-sheet-grip" aria-hidden />
              </button>
              <button
                type="button"
                className="al-action"
                aria-pressed={sheet === "outline"}
                onClick={() => setSheet((s) => (s === "outline" ? "peek" : "outline"))}
              >
                <ListTree size={15} /> Outline
              </button>
              {exploreButton}
            </div>
            {sheet === "outline" && nav ? (
              <Outline
                module={m}
                stage={stage}
                stepId={nav.stepId}
                progress={mp}
                attempts={attempts}
                onGo={(s, id) => goTo({ stage: s, stepId: id })}
                onRecap={() => {
                  setRecapOpen(true);
                  setSheet("peek");
                }}
                recapOpen={recapOpen}
              />
            ) : mode === "explore" && catalog && ws.selectedId ? (
              <InfoPanel
                catalog={catalog}
                state={ws}
                actions={exploreActions}
                onCollapse={() => dispatch({ type: "select", id: null })}
                mobile
              />
            ) : (
              lesson
            )}
          </aside>
        </>
      )}
    </div>
  );
}

function saveText(s: SaveState, loaded: boolean): string {
  if (!loaded) return "Loading progress…";
  switch (s.kind) {
    case "saved":
      return "Saved to your account";
    case "saving":
      return "Saving…";
    case "pending":
      return "Saved on this device · syncing";
    case "device":
      return "Saved on this device";
    case "error":
      return "Not saved to your account";
    default:
      return "Progress saves as you go";
  }
}

export default GuidedWorkspace;
