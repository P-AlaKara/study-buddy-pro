import {
  lazy,
  Suspense,
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Compass,
  Ellipsis,
  Info,
  LogOut,
  Map as MapIcon,
  PanelLeftOpen,
  PanelRightOpen,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { BrandMark, BrandWordmark } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { useCompactLayout } from "@/hooks/use-compact-layout";
import type { Atlas, SystemId } from "./engine/anatomy";
import type { LabelSpec, LoadStatus, ViewerHandle, ViewInsets } from "./engine/viewer-types";
import { getStructure, resolveSameSide } from "./catalog/catalog";
import { buildSearchIndex, type SearchIndex } from "./catalog/search";
import { isLateralRegion, type SideFilter } from "./catalog/regions";
import { CONTENT_RECORDS } from "./content/records";
import { useAnatomyData } from "./data/use-anatomy-data";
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
} from "./state/workspace";
import {
  regionScene,
  sceneCrumbs,
  sceneForStructure,
  structureScene,
  systemScene,
} from "./state/scenes";
import { BodyMap } from "./ui/body-map";
import {
  LabMenu,
  LabMenuItem,
  LabHints,
  LabTip,
  revealingActions,
  LabTipsScope,
  stepSize,
  useSheetDrag,
} from "./ui/compact-chrome";
import { InfoPanel } from "./ui/info-panel";
import { LeftPanel, type LeftTab } from "./ui/left-panel";
import type { ExplorerActions } from "./ui/types";
import { ModeDock, OrientationCube, SceneStatus, ViewToolbar } from "./ui/viewport-controls";
import { AnatomyCredits } from "./credits";
import { AnatomyTour } from "./tour";
import { hasSeenTour } from "./tour-storage";
import "./anatomy-lab.css";
import { AppErrorBoundary } from "@/components/errors/error-boundary";
import { viewerCrash } from "@/features/anatomy-lab/engine/viewer-crash";

// The Three.js engine (and the `three` bundle) only loads when the first scene opens; the body map
// landing needs no geometry at all.
const loadViewer = () => import("./engine/scene");
const AnatomyViewer = lazy(loadViewer);

type CameraIntent = { focus?: string[]; frame?: boolean; context?: boolean };

const INFO_SIZES = ["peek", "full"] as const;

export function AnatomyLab() {
  // Phones and tablets (below `lg`): a top bar, sheets and a short tool rail, with press-and-hold
  // names for every icon.
  const compact = useCompactLayout();
  return (
    <LabTipsScope enabled={compact}>
      <AnatomyLabWorkspace isMobile={compact} />
    </LabTipsScope>
  );
}

function AnatomyLabWorkspace({ isMobile }: { isMobile: boolean }) {
  const navigate = useNavigate();
  const searchRef = useRef<HTMLInputElement>(null);
  const viewer = useRef<ViewerHandle | null>(null);
  const data = useAnatomyData();
  const { atlas, catalog } = data;
  const manifestError = data.error;
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [viewerError, setViewerError] = useState<{
    kind: "webgl" | "context";
    message: string;
  } | null>(null);
  const [viewerKey, setViewerKey] = useState(0);
  const [viewerReady, setViewerReady] = useState(false);
  // The renderer mounts with the first scene and then stays mounted (hidden under the body map),
  // so opening panels or returning to the map never tears down loaded geometry.
  const [viewerWanted, setViewerWanted] = useState(false);
  const [load, setLoad] = useState<LoadStatus>({ pending: 0, required: 0, failed: false });
  const [credits, setCredits] = useState(false);
  const [tour, setTour] = useState(false);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<LeftTab>("regions");
  const [leftOpen, setLeftOpen] = useState(
    () => typeof window === "undefined" || window.innerWidth >= 1100,
  );
  const [infoOpen, setInfoOpen] = useState(true);
  const [sheet, setSheet] = useState<null | "explore" | "info">(null);
  const [infoSize, setInfoSize] = useState<(typeof INFO_SIZES)[number]>("peek");
  const infoSheet = useRef<HTMLElement>(null);
  const exploreSheet = useRef<HTMLElement>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [size, setSize] = useState({ w: 1280, h: 800 });

  // Reducer bound to the catalogue once it exists (pure transitions — see state/workspace.ts).
  const reducer = useRef<((s: WorkspaceState, a: WorkspaceAction) => WorkspaceState) | null>(null);
  const [state, dispatch] = useReducer(
    (s: WorkspaceState, a: WorkspaceAction) => (reducer.current ? reducer.current(s, a) : s),
    INITIAL_WORKSPACE,
  );
  const intent = useRef<CameraIntent | null>(null);

  // ------------------------------------------------------------------ data
  // Bound as soon as the catalogue exists, so no early dispatch is dropped.
  if (catalog && !reducer.current) reducer.current = createWorkspaceReducer(catalog);
  useEffect(() => {
    if (!catalog) return;
    setIndex(
      buildSearchIndex(
        catalog,
        CONTENT_RECORDS.map((r) => ({
          id: r.id,
          name: r.name,
          aliases: r.aliases,
        })),
      ),
    );
    // Warm the renderer bundle in the background so the first scene opens quickly.
    void loadViewer();
    if (!hasSeenTour()) {
      const t = window.setTimeout(() => setTour(true), 600);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [catalog]);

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

  // ------------------------------------------------------------------ derived render state
  const render = useMemo(() => (catalog ? resolveRender(catalog, state) : null), [catalog, state]);
  const spatial = useMemo(
    () => (catalog && render ? spatialSupport(catalog, render.visible) : null),
    [catalog, render],
  );
  const inventory = useMemo(
    () =>
      catalog && render
        ? inventoryParts(catalog, { ...state, mode: "assembled" }, render.visible)
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recomputed from the render result
    [catalog, render],
  );
  const required = useMemo(
    () => [...scenePartSet(state)],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the scene and its additions matter
    [state.scene, state.extraParts],
  );
  // Until the viewer acknowledges a new set of required parts, treat the scene as loading so the
  // status never flickers to "ready" with nothing on screen.
  useEffect(() => {
    if (required.length) setLoad((l) => ({ ...l, pending: Math.max(1, l.pending), failed: false }));
  }, [required]);
  const labels = useMemo<LabelSpec[]>(() => {
    if (!catalog || !state.labels) return [];
    const out: LabelSpec[] = [];
    if (state.selectedId) {
      const parts = contextParts(catalog, state, state.selectedId);
      if (parts.length)
        out.push({
          key: "sel",
          text: getStructure(catalog, state.selectedId)!.name,
          parts,
          tone: "selected",
        });
    }
    if (state.relatedId) {
      const parts = contextParts(catalog, state, state.relatedId);
      if (parts.length)
        out.push({
          key: "rel",
          text: getStructure(catalog, state.relatedId)!.name,
          parts,
          tone: "related",
        });
    }
    return out;
  }, [catalog, state]);
  const nameOf = useCallback(
    (i: number) =>
      catalog
        ? (catalog.structures.get(catalog.partStructure[i]!)?.name ?? catalog.parts[i]!.name)
        : "",
    [catalog],
  );
  const inventoryRank = useCallback(
    (p: Atlas["parts"][number]) =>
      [
        "skeletal",
        "connective",
        "muscular",
        "arterial",
        "venous",
        "nervous",
        "cardiac",
        "respiratory",
        "digestive",
        "urinary",
        "reproductive",
        "endocrine",
        "lymphatic",
        "sensory",
        "integumentary",
      ].indexOf(p.system),
    [],
  );

  // ------------------------------------------------------------------ layout
  const selected = state.selectedId;
  const infoVisible = !!selected && (isMobile ? sheet === "info" : infoOpen);
  // Phones held sideways: sheets become side panels so the model keeps the full height.
  const sideSheets = isMobile && size.w > size.h && size.h < 560;
  const insets = useMemo<ViewInsets>(() => {
    if (sideSheets)
      return {
        left: 8,
        // With the info panel open, the tools column moves to its left edge.
        right: infoVisible ? Math.round(Math.min(360, size.w * 0.46)) + 76 : 64,
        top: 60,
        bottom: 68,
      };
    if (isMobile)
      return {
        left: 8,
        right: 8,
        top: 68,
        // The info sheet's peek height (a full sheet covers the model anyway); otherwise the
        // dock and the selected-structure pill.
        bottom: infoVisible ? Math.round(size.h * 0.44) : selected ? 136 : 84,
      };
    return {
      left: leftOpen ? 340 : 72,
      right: (infoVisible ? 380 : 16) + 72,
      top: 80,
      bottom: 128,
    };
  }, [isMobile, sideSheets, size.h, size.w, selected, leftOpen, infoVisible]);

  // ------------------------------------------------------------------ camera intents
  useEffect(() => {
    const v = viewer.current;
    const i = intent.current;
    if (!v || !i || !catalog || !viewerReady) return;
    intent.current = null;
    const focusParts = (i.focus ?? []).flatMap((id) => contextParts(catalog, state, id));
    if (i.frame && state.scene) {
      v.frame(focusParts.length ? focusParts : state.scene.parts, state.scene.view);
    } else if (focusParts.length)
      v.focus(focusParts, i.context && render ? { context: [...render.visible] } : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `render` is derived from `state`
  }, [state, catalog, viewerReady]);

  useEffect(() => {
    if (state.scene) setViewerWanted(true);
  }, [state.scene]);

  // Below 1200 px only one side panel is open at a time, so the model keeps a usable stage.
  const narrow = !isMobile && size.w < 1200;
  useEffect(() => {
    if (narrow && leftOpen && infoOpen && selected) setLeftOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when width changes
  }, [narrow]);

  // A newly selected structure re-opens a collapsed information panel.
  useEffect(() => {
    if (selected) {
      setInfoOpen(true);
      if (narrow) setLeftOpen(false);
      if (isMobile) setSheet((s) => (s === "explore" ? s : "info"));
    } else if (isMobile) setSheet((s) => (s === "info" ? null : s));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- react to selection changes only
  }, [selected, isMobile]);

  // ------------------------------------------------------------------ actions
  const actions = useMemo<ExplorerActions>(() => {
    const openScene = (scene: ReturnType<typeof regionScene> | null, focus?: string[]) => {
      if (!scene) return;
      dispatch({ type: "loadScene", scene, keepSelection: true });
      intent.current = { frame: true, ...(focus ? { focus } : {}) };
      setTab((t) => (t === "regions" || t === "systems" ? t : "regions"));
    };
    return {
      dispatch,
      openRegion(regionId, side) {
        if (!catalog) return;
        const current = state.scene?.side;
        const s: SideFilter =
          side ??
          (current && current !== "both"
            ? current
            : isLateralRegion(catalog.regions, regionId)
              ? "right"
              : "both");
        const scene = regionScene(catalog, regionId, s);
        const node = catalog.regions.nodes.get(regionId);
        openScene(scene);
        if (node?.contentId) dispatch({ type: "select", id: node.contentId });
        if (isMobile) setSheet(null);
      },
      openSystem(systemId: SystemId) {
        if (!catalog) return;
        openScene(systemScene(catalog, systemId));
        if (isMobile) setSheet(null);
      },
      openStructureScene(id) {
        if (!catalog) return;
        openScene(structureScene(catalog, id));
        dispatch({ type: "select", id });
        if (isMobile) setSheet(null);
      },
      choose(id, opts) {
        if (!catalog) return;
        let target = id;
        // In a one-sided scene, a side-less pick resolves to the same side.
        const side = state.scene?.side;
        if (side === "left" || side === "right") target = resolveSameSide(catalog, id, side);
        if (!state.scene) {
          const scene = sceneForStructure(catalog, target);
          if (scene) {
            dispatch({ type: "loadScene", scene });
            intent.current = { frame: true, focus: [target] };
          }
        } else if (opts?.focus) intent.current = { focus: [target] };
        dispatch({ type: "select", id: target, pushHistory: opts?.pushHistory ?? false });
        setQuery("");
        if (isMobile) setSheet("info");
      },
      follow(id) {
        if (!catalog) return;
        const prev = state.selectedId;
        const side = state.scene?.side;
        const target =
          side === "left" || side === "right" ? resolveSameSide(catalog, id, side) : id;
        dispatch({ type: "select", id: target, pushHistory: true });
        intent.current = { focus: prev ? [prev, target] : [target] };
      },
      showRelationship(id) {
        const side = state.scene?.side;
        const target =
          id && catalog && (side === "left" || side === "right")
            ? resolveSameSide(catalog, id, side)
            : id;
        dispatch({ type: "showRelationship", id: target });
        if (target && state.selectedId) intent.current = { focus: [state.selectedId, target] };
      },
      focusSelected() {
        if (!catalog || !state.selectedId) return;
        const parts = contextParts(catalog, state, state.selectedId);
        if (parts.length) viewer.current?.focus(parts);
      },
      showInContext() {
        if (!state.selectedId) return;
        dispatch({ type: "setMode", mode: "assembled" });
        // Applied after the mode change renders, so the viewer frames the assembled position.
        intent.current = { focus: [state.selectedId], context: true };
      },
      setSide(side) {
        if (!catalog || !state.scene?.regionId) return;
        openScene(regionScene(catalog, state.scene.regionId, side));
      },
      backToMap() {
        dispatch({ type: "closeScene" });
        setAutoRotate(false);
        setSheet(null);
      },
    };
  }, [catalog, state, isMobile]);

  // ------------------------------------------------------------------ keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;
      if (e.key === "/" && !typing) {
        e.preventDefault();
        if (isMobile) setSheet("explore");
        else setLeftOpen(true);
        window.setTimeout(() => searchRef.current?.focus(), 0);
      } else if (e.key === "Escape" && !typing) {
        if (isMobile && sheet === "explore") setSheet(null);
        else if (state.isolation) dispatch({ type: "exitIsolation" });
        else if (state.relatedId) dispatch({ type: "showRelationship", id: null });
        else if (state.selectedId) dispatch({ type: "select", id: null });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMobile, sheet, state.isolation, state.relatedId, state.selectedId]);

  // A closed information sheet always reopens at its peek height.
  useEffect(() => {
    if (sheet === null) setInfoSize("peek");
  }, [sheet]);

  const crumbs = catalog ? sceneCrumbs(catalog, state.scene) : [];
  const loading = !!state.scene && load.pending > 0 && !load.failed;
  const showMap = !state.scene;
  const spatialReason = spatial && !spatial.supported ? spatial.reason : null;
  const openSearch = () => {
    if (isMobile) setSheet("explore");
    else setLeftOpen(true);
    window.setTimeout(() => searchRef.current?.focus(), 0);
  };
  const openInfo = () => {
    setInfoSize("peek");
    setSheet("info");
  };
  const infoDrag = useSheetDrag(infoSheet, {
    zone: ".al-sheet-handle, .al-info-head",
    minHeight: 96,
    onRelease: (dir) => {
      const next = stepSize(INFO_SIZES, infoSize, dir);
      if (next) setInfoSize(next);
      else setSheet(null);
    },
  });
  const exploreDrag = useSheetDrag(exploreSheet, {
    zone: ".al-sheet-handle, .al-panel-head",
    minHeight: 120,
    onRelease: (dir) => {
      if (dir === "down") setSheet(null);
    },
  });
  const crumbTitle = state.scene ? (crumbs[crumbs.length - 1] ?? state.scene.label) : "3D Explorer";
  const crumbSub = state.scene
    ? crumbs.length > 1
      ? crumbs.slice(0, -1).join(" › ")
      : "3D Explorer"
    : "Choose a region to begin";

  const left = catalog ? (
    <LeftPanel
      catalog={catalog}
      state={state}
      actions={actions}
      index={index}
      tab={tab}
      setTab={setTab}
      query={query}
      setQuery={setQuery}
      searchRef={searchRef}
      onCollapse={() => (isMobile ? setSheet(null) : setLeftOpen(false))}
      mobile={isMobile}
    />
  ) : (
    <p className="al-empty" role="status">
      {manifestError || "Preparing the anatomy catalogue…"}
    </p>
  );

  // A full information sheet covers the model: its buttons (focus, isolate, hide, opacity, related
  // structures) lower it first so their effect can be seen.
  const sheetActions = useMemo(
    () => revealingActions(actions, () => setInfoSize((v) => (v === "full" ? "peek" : v))),
    [actions],
  );

  return (
    <div
      className="anatomy-lab"
      data-mobile={isMobile}
      data-sideways={sideSheets || undefined}
      data-info-sheet={(isMobile && infoVisible) || undefined}
      style={
        {
          "--al-inset-left": `${insets.left}px`,
          "--al-inset-right": `${insets.right}px`,
        } as CSSProperties
      }
    >
      {viewerWanted && catalog && atlas && render && !viewerError && (
        <AppErrorBoundary
          scope="Anatomy lab: 3D viewer"
          fallback={() => null}
          onError={(error) => setViewerError(viewerCrash(error))}
        >
          <Suspense fallback={null}>
            <AnatomyViewer
              key={viewerKey}
              ref={(h) => {
                viewer.current = h;
                // Dev-only handle for automated QA (stripped from production builds).
                if (import.meta.env.DEV)
                  (window as unknown as Record<string, unknown>)["__anatomyViewer"] = h;
                if (h && !viewerReady) setViewerReady(true);
              }}
              parts={catalog.parts}
              chunks={atlas.chunks}
              required={required}
              render={render}
              mode={state.mode}
              explode={state.explode}
              spatialGroups={spatial?.supported ? spatial.groups : null}
              inventory={inventory}
              inventoryRank={inventoryRank}
              labels={labels}
              hoverLabels={state.labels && !isMobile}
              autoRotate={autoRotate}
              insets={insets}
              reducedMotion={reducedMotion}
              nameOf={nameOf}
              onPick={(i) => {
                if (i === null) return;
                const sid = catalog.partStructure[i]!;
                dispatch({ type: "select", id: sid, pushHistory: true });
              }}
              onLoad={setLoad}
              onError={(kind, message) => setViewerError({ kind, message })}
            />
          </Suspense>
        </AppErrorBoundary>
      )}
      <div className="al-vignette" aria-hidden />

      {/* ------------------------------------------------------------ top bar */}
      {isMobile ? (
        <header className="lab-bar">
          {state.scene ? (
            <LabTip label="Body map" align="start">
              <button
                type="button"
                className="lab-round"
                onClick={actions.backToMap}
                aria-label="Back to the body map"
              >
                <ArrowLeft size={20} />
              </button>
            </LabTip>
          ) : (
            <LabTip label="Anatomy Lab" align="start">
              <Link to="/labs/anatomy" className="lab-round" aria-label="Back to the Anatomy Lab">
                <ArrowLeft size={20} />
              </Link>
            </LabTip>
          )}
          <button
            type="button"
            className="lab-bar-title"
            onClick={() => setSheet("explore")}
            aria-haspopup="dialog"
            aria-label={`${crumbTitle}. Browse regions, systems and search`}
          >
            <span className="lab-bar-name">
              <span>{crumbTitle}</span>
              <ChevronDown size={16} aria-hidden />
            </span>
            <span className="lab-bar-sub">{crumbSub}</span>
          </button>
          <LabMenu
            label="3D Explorer menu"
            renderTrigger={({ props }) => (
              <LabTip label="More options" align="end">
                <button {...props} className="lab-round" aria-label="More options">
                  <Ellipsis size={20} />
                </button>
              </LabTip>
            )}
          >
            {state.scene && (
              <LabMenuItem icon={<MapIcon size={17} />} onSelect={actions.backToMap}>
                Body map
              </LabMenuItem>
            )}
            <LabMenuItem icon={<Search size={17} />} onSelect={openSearch}>
              Search anatomy
            </LabMenuItem>
            <LabMenuItem icon={<Compass size={17} />} onSelect={() => setTour(true)}>
              Take the tour
            </LabMenuItem>
            <LabMenuItem icon={<Info size={17} />} onSelect={() => setCredits(true)}>
              Sources &amp; credits
            </LabMenuItem>
            <LabMenuItem
              icon={<LogOut size={17} />}
              onSelect={() => void navigate({ to: "/labs/anatomy" })}
            >
              Exit the 3D Explorer
            </LabMenuItem>
          </LabMenu>
        </header>
      ) : (
        <header className="identity">
          <div className="al-brand">
            <Link to="/" className="al-logo" aria-label="Back to Jua home">
              <BrandMark className="al-logo-mark" />
              <BrandWordmark className="al-logo-word" />
            </Link>
            <nav className="al-crumbs" aria-label="Breadcrumb">
              <ol>
                <li>
                  <Link to="/labs/anatomy">Anatomy Lab</Link>
                </li>
                <li>
                  {state.scene ? (
                    <button type="button" className="al-crumb-btn" onClick={actions.backToMap}>
                      3D Explorer
                    </button>
                  ) : (
                    <span aria-current="page">3D Explorer</span>
                  )}
                </li>
                {crumbs.map((c, i) => (
                  <li key={c} aria-current={i === crumbs.length - 1 ? "page" : undefined}>
                    {c}
                  </li>
                ))}
              </ol>
            </nav>
          </div>
          <div className="al-topactions">
            {state.scene && (
              <Button
                variant="secondary"
                size="sm"
                className="al-topbtn"
                onClick={actions.backToMap}
              >
                <MapIcon size={16} />
                <span className="hidden sm:inline">Body map</span>
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              className="al-topbtn hidden sm:inline-flex"
              onClick={() => setTour(true)}
              aria-label="Take the Anatomy Lab tour"
            >
              <Compass size={16} />
              <span className="hidden lg:inline">Tour</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="al-topbtn"
              onClick={() => setCredits(true)}
            >
              <Info size={16} />
              <span className="hidden sm:inline">Sources &amp; credits</span>
            </Button>
            <Button variant="secondary" size="icon" className="al-topbtn" asChild>
              <Link to="/labs/anatomy" aria-label="Exit the 3D Explorer">
                <X size={18} />
              </Link>
            </Button>
          </div>
        </header>
      )}

      {/* ------------------------------------------------------------ left panel */}
      {!isMobile &&
        (leftOpen ? (
          <aside className="al-left al-panel" aria-label="Anatomy navigation">
            {left}
          </aside>
        ) : (
          <button
            type="button"
            className="al-rail al-panel"
            onClick={() => {
              setLeftOpen(true);
              if (narrow) setInfoOpen(false);
            }}
            aria-label="Open navigation panel"
            title="Open navigation"
          >
            <PanelLeftOpen size={18} />
          </button>
        ))}

      {/* ------------------------------------------------------------ landing */}
      {showMap && (
        <div className="al-landing" data-left={!isMobile && leftOpen}>
          {manifestError ? (
            <div className="al-status error" role="alert">
              <span>{manifestError}</span>
              <button type="button" className="al-action" onClick={data.retry}>
                <RotateCcw size={14} /> Try again
              </button>
            </div>
          ) : (
            <BodyMap
              ready={!!catalog}
              onChoose={(c) => actions.openRegion(c.regionId, c.side)}
              onBrowseSystems={() => {
                setTab("systems");
                if (isMobile) setSheet("explore");
                else setLeftOpen(true);
              }}
              onSearch={openSearch}
              onNeuro={() => actions.openRegion("neuro")}
              compact={isMobile}
            />
          )}
        </div>
      )}

      {/* ------------------------------------------------------------ viewport chrome */}
      {state.scene && !viewerError && (
        <>
          <div className="al-viewcol" data-info={infoVisible && !isMobile}>
            <OrientationCube viewer={viewer} ready={viewerReady} />
            {catalog && (
              <ViewToolbar
                catalog={catalog}
                state={state}
                actions={actions}
                viewer={viewer}
                autoRotate={autoRotate}
                setAutoRotate={setAutoRotate}
                mobile={isMobile}
              />
            )}
          </div>
          {catalog && (
            <ModeDock
              catalog={catalog}
              state={state}
              actions={actions}
              spatialReason={spatialReason}
              mobile={isMobile}
              compact={!isMobile && size.w - insets.left - insets.right < 560}
              onOpenExplore={() => setSheet("explore")}
            />
          )}
          <SceneStatus
            loading={loading}
            failed={load.failed}
            label={state.scene.label}
            onRetry={() => viewer.current?.retry()}
            onCancel={actions.backToMap}
          />
          {state.isolation && (
            <div className="al-isolation-pill" role="status">
              Isolated: <strong>{state.isolation.label}</strong>
              <button
                type="button"
                className="al-link-btn"
                onClick={() => dispatch({ type: "exitIsolation" })}
              >
                Exit isolation
              </button>
            </div>
          )}
        </>
      )}

      {viewerError && (
        <div className="al-status error webgl" role="alert">
          <strong>{viewerError.kind === "webgl" ? "3D view unavailable" : "3D view paused"}</strong>
          <span>{viewerError.message}</span>
          <span>
            You can still browse regions, systems and search, and read anatomical information for
            any structure.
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

      {/* ------------------------------------------------------------ right information panel */}
      {!isMobile &&
        selected &&
        catalog &&
        (infoOpen ? (
          <aside className="detail-sheet al-panel" aria-label="Selected structure">
            <InfoPanel
              catalog={catalog}
              state={state}
              actions={actions}
              onCollapse={() => setInfoOpen(false)}
              mobile={false}
            />
          </aside>
        ) : (
          <button
            type="button"
            className="al-rail right al-panel"
            onClick={() => {
              setInfoOpen(true);
              if (narrow) setLeftOpen(false);
            }}
            aria-label="Open structure information"
            title="Show information"
          >
            <PanelRightOpen size={18} />
          </button>
        ))}

      {/* ------------------------------------------------------------ compact sheets */}
      {/* Navigation is modal (it replaces what you are looking at); structure information is not,
          so the model stays live above it. Both are dragged by their header. */}
      {isMobile && sheet === "explore" && (
        <button
          type="button"
          className="al-scrim"
          aria-label="Close navigation"
          onClick={() => setSheet(null)}
        />
      )}
      {isMobile && sheet === "explore" && (
        <aside
          ref={exploreSheet}
          className="al-sheet explore al-panel"
          aria-label="Anatomy navigation"
          {...(sideSheets ? {} : exploreDrag)}
        >
          {!sideSheets && (
            <button
              type="button"
              className="al-sheet-handle"
              data-sheet-grip
              aria-label="Close navigation"
              onClick={() => setSheet(null)}
            >
              <span className="al-sheet-grip" aria-hidden />
            </button>
          )}
          {left}
        </aside>
      )}
      {isMobile && sheet === "info" && selected && catalog && (
        <aside
          ref={infoSheet}
          className="al-sheet info al-panel"
          data-size={infoSize}
          aria-label="Selected structure"
          {...(sideSheets ? {} : infoDrag)}
        >
          {!sideSheets && (
            <button
              type="button"
              className="al-sheet-handle"
              data-sheet-grip
              aria-label={infoSize === "full" ? "Show less information" : "Show more information"}
              aria-expanded={infoSize === "full"}
              onClick={() => setInfoSize((v) => (v === "full" ? "peek" : "full"))}
            >
              <span className="al-sheet-grip" aria-hidden />
            </button>
          )}
          <InfoPanel
            catalog={catalog}
            state={state}
            actions={sideSheets ? actions : sheetActions}
            onCollapse={() => setSheet(null)}
            mobile
          />
        </aside>
      )}
      {isMobile && sheet !== "info" && selected && catalog && (
        <button type="button" className="al-mobile-info-btn al-panel" onClick={openInfo}>
          <Info size={17} aria-hidden />
          <span className="al-mobile-info-name">{getStructure(catalog, selected)?.name}</span>
          <span className="al-mobile-info-more">
            Details <ChevronUp size={16} aria-hidden />
          </span>
        </button>
      )}
      <LabHints
        show={
          isMobile &&
          !!state.scene &&
          !tour &&
          sheet !== "explore" &&
          !(sheet === "info" && infoSize === "full" && !sideSheets)
        }
        tap={{
          text: "Tap any structure on the model to see its details.",
          selectedId: selected ?? null,
        }}
      />

      <AnatomyCredits open={credits} onOpenChange={setCredits} atlas={atlas} />
      <AnatomyTour open={tour} onClose={() => setTour(false)} compact={isMobile} />
    </div>
  );
}

export default AnatomyLab;
