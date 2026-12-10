import { Link, useNavigate } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  Columns2,
  Compass,
  Expand,
  Eye,
  EyeOff,
  Info,
  Layers,
  ListChecks,
  LogOut,
  Maximize,
  Microscope,
  PanelLeft,
  PanelRight,
  RotateCcw,
  Shrink,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { BrandMark } from "@/components/brand-logo";
import { useCompactLayout } from "@/hooks/use-compact-layout";
import { LabHints, LabMenuItem, LabTip, LabTipsScope } from "../../ui/compact-chrome";
import {
  attemptReducer,
  initialAttempt,
  type AttemptAction,
  type AttemptState,
} from "../../pathways/engine/lifecycle";
import type { MicroscopyActivityDef } from "../../pathways/engine/types";
import {
  activitiesOfSpecimen,
  activitiesOfTopic,
  annotationName,
  annotationsOf,
  derivativesOf,
  getActivity,
  getAnnotation,
  getSpecimen,
  getTopic,
  guideOf,
  SPECIMEN_LIST,
  specimensOfTopic,
  VALIDATION_CONTEXT,
} from "../content";
import { displayPolicy } from "../policy";
import { TEMPLATE_LABEL, type GuideDef, type HistologyActivity, type SpecimenDef } from "../schema";
import {
  MicroscopeViewer,
  type MicroscopeHandle,
  type OverlayRegion,
} from "../viewer/microscope-viewer";
import type { Insets, Viewport } from "../viewport";
import { activitySpecimen, activityViewerState, isResolved } from "./activity-overlay";
import { ActivityPanel, placePendingTerm, toggleClaim } from "./activity-panel";
import { CompareView, type CompareMode } from "./compare-view";
import {
  HL_COMPACT_TOP,
  HlBar,
  HlSheet,
  hlSheetHeight,
  hlSideRoom,
  hlSideways,
  useViewport,
  type HlSheetSize,
} from "./compact";
import { CreditsPanel, SpecimenInfo, StructureCard } from "./specimen-info";
import "../../anatomy-lab.css";
import "../../pathways/ui/pathways.css";
import "./histology.css";
import { AppErrorBoundary } from "@/components/errors/error-boundary";

export type WorkspaceMode = "explore" | "activities" | "compare";

export interface WorkspaceProps {
  specimenId?: string;
  topicId?: string;
  mode?: WorkspaceMode;
  activityId?: string;
  compareId?: string;
  compareMode?: CompareMode;
  compareA?: string;
  compareB?: string;
  /** Keep the URL in step (shareable, back-button friendly); never carries answers. */
  onLocation: (loc: {
    specimen?: string;
    topic?: string;
    mode?: WorkspaceMode;
    activity?: string;
    cmp?: string;
    cmode?: CompareMode;
    a?: string;
    b?: string;
  }) => void;
  exitTo: {
    label: string;
    to: "/labs/anatomy/histology" | "/labs/anatomy/histology/topics/$topicId";
    topicId?: string;
  };
}

/** Phones and tablets: the compact layout (below `lg`), as in the rest of the app. */
export function useIsMobile() {
  return useCompactLayout();
}

export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(mq.matches);
    const on = () => setR(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return r;
}

export function Brand({ children }: { children: ReactNode }) {
  return (
    <div className="al-brand">
      <Link to="/" className="al-logo" aria-label="Jua home">
        <BrandMark className="al-logo-mark" />
      </Link>
      <div className="hl-titles">{children}</div>
    </div>
  );
}

/** Attempts keyed by activity id — session state shared by panels, survives mode switches. */
export function useAttempts() {
  const [attempts, setAttempts] = useState<Record<string, AttemptState>>({});
  const run = useCallback((id: string, def: MicroscopyActivityDef, a: AttemptAction) => {
    setAttempts((m) => {
      const prev = m[id] ?? initialAttempt(def);
      const next = attemptReducer(def, VALIDATION_CONTEXT)(prev, a);
      return next === prev ? m : { ...m, [id]: next };
    });
  }, []);
  return { attempts, run, reset: () => setAttempts({}) };
}

export function HistologyWorkspace(props: WorkspaceProps) {
  // Phones and tablets: press-and-hold names every icon.
  const isMobile = useIsMobile();
  return (
    <LabTipsScope enabled={isMobile}>
      <HistologyWorkspaceView {...props} isMobile={isMobile} />
    </LabTipsScope>
  );
}

function HistologyWorkspaceView({ isMobile, ...props }: WorkspaceProps & { isMobile: boolean }) {
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const viewport = useViewport();
  const sideways = hlSideways(isMobile, viewport);
  const topic = props.topicId ? getTopic(props.topicId) : undefined;
  const firstSpecimen =
    (props.specimenId && getSpecimen(props.specimenId)) ||
    (topic && specimensOfTopic(topic.id)[0]) ||
    SPECIMEN_LIST[0]!;
  const [specimenId, setSpecimenId] = useState(firstSpecimen.id);
  const specimen = getSpecimen(specimenId) ?? firstSpecimen;
  const [mode, setMode] = useState<WorkspaceMode>(props.mode ?? "explore");
  const [selected, setSelected] = useState<string | null>(null);
  const [annotationsOn, setAnnotationsOn] = useState(true);
  const [leftOpen, setLeftOpen] = useState(!isMobile);
  const [rightOpen, setRightOpen] = useState(true);
  const [sheet, setSheet] = useState<HlSheetSize>("peek");
  const [sheetTab, setSheetTab] = useState<"info" | "structures">("info");
  const [drawer, setDrawer] = useState(false);
  const [credits, setCredits] = useState(false);
  const [guide, setGuide] = useState<{ id: string; card: number } | null>(null);
  const [activityId, setActivityId] = useState<string | null>(props.activityId ?? null);
  const [numbered, setNumbered] = useState(false);
  const [pendingTerm, setPendingTerm] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const { attempts, run } = useAttempts();
  const viewer = useRef<MicroscopeHandle>(null);
  const root = useRef<HTMLDivElement>(null);
  const viewports = useRef<Record<string, Viewport>>({});
  const [announce, setAnnounce] = useState("");

  useEffect(() => setLeftOpen(!isMobile), [isMobile]);

  const activity = activityId ? getActivity(activityId) : undefined;
  const def = mode === "activities" ? activity?.def : undefined;
  const attempt = activity ? (attempts[activity.id] ?? initialAttempt(activity.def)) : null;
  const act = useCallback(
    (a: AttemptAction) => activity && run(activity.id, activity.def, a),
    [activity, run],
  );
  const g: GuideDef | undefined = guide ? guideOf(specimenId) : undefined;
  const card = g && guide ? g.cards[guide.card] : undefined;
  const guideAttempt = card?.check
    ? (attempts[`${g!.id}:${card.id}`] ?? initialAttempt(card.check))
    : null;
  const guideAct = useCallback(
    (a: AttemptAction) => card?.check && run(`${g!.id}:${card.id}`, card.check, a),
    [card, g, run],
  );

  // The item being answered right now (an activity, or a guide card's check).
  const live =
    mode === "activities" && def && attempt
      ? { def, attempt, act }
      : mode === "explore" && card?.check && guideAttempt
        ? { def: card.check, attempt: guideAttempt, act: guideAct }
        : null;
  const policy = displayPolicy(live ? (mode === "explore" ? "guide" : "activity") : "explore", {
    def: live?.def ?? null,
    resolved: live ? isResolved(live.attempt) : false,
  });

  // Keep the URL in step.
  useEffect(() => {
    if (mode === "compare") return;
    props.onLocation({
      specimen: specimenId,
      ...(props.topicId ? { topic: props.topicId } : {}),
      mode,
      ...(mode === "activities" && activityId ? { activity: activityId } : {}),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onLocation is a navigation callback
  }, [specimenId, mode, activityId, props.topicId]);

  const openSpecimen = useCallback((id: string) => {
    if (!getSpecimen(id)) return;
    setSpecimenId(id);
    setSelected(null);
    setGuide((gd) => (gd && guideOf(id)?.id === gd.id ? gd : null));
    setDrawer(false);
    setStatus("loading");
  }, []);

  const openActivity = useCallback(
    (a: HistologyActivity) => {
      setActivityId(a.id);
      setNumbered(false);
      setPendingTerm(null);
      const sp = activitySpecimen(a.def);
      if (a.def.template === "compare_tissues") {
        setMode("compare");
        return;
      }
      if (sp && sp !== specimenId) openSpecimen(sp);
      else if (!sp && a.def.template === "classify_tissue" && a.specimenIds[0])
        openSpecimen(a.specimenIds[0]);
      setMode("activities");
      setSheet("half");
    },
    [specimenId, openSpecimen],
  );

  // On phones, open the sheet far enough to show feedback once an answer is checked.
  const livePhase = live?.attempt.phase;
  useEffect(() => {
    if (isMobile && livePhase && livePhase !== "answering")
      setSheet((s) => (s === "peek" ? "half" : s));
  }, [isMobile, livePhase]);

  // Focus and highlight what a guide card is about.
  useEffect(() => {
    const v = viewer.current;
    if (!card?.focus?.length || status !== "ready" || !v) return;
    v.highlight(card.focus);
    v.focusRegion(card.focus);
    // A full sheet covers the micrograph: lower it so the card's structure can be seen.
    if (isMobile) setSheet((s) => (s === "full" ? "half" : s));
    return () => v.clearHighlights();
  }, [card, status, isMobile]);

  // Select a structure from a list and bring it into view. On phones and tablets the specimen
  // list (a drawer) closes and a full sheet lowers, since both cover the micrograph.
  const focusStructure = (id: string | null) => {
    setSelected(id);
    if (!id) return;
    viewer.current?.focusRegion([id]);
    if (isMobile) {
      setDrawer(false);
      setSheet((s) => (s === "full" ? "half" : s));
    }
  };

  // ---------------------------------------------------------------- overlay
  const anns = annotationsOf(specimenId);
  const annRegions: OverlayRegion[] = anns.map((an, i) => ({
    id: an.id,
    geometry: an.geometry,
    tone: an.id === selected ? "selected" : "annotation",
    outline: an.id === selected || annotationsOn,
    marker: { ...an.label, text: String(i + 1) },
    name: annotationName(an),
    ariaLabel: `${i + 1}. ${annotationName(an)}`,
  }));
  const liveOnSpecimen =
    live && (activitySpecimen(live.def) === specimenId || live.def.template === "classify_tissue");
  const av = liveOnSpecimen
    ? activityViewerState(live.def, live.attempt, { numbered, pendingTerm })
    : null;
  const regions: OverlayRegion[] = av
    ? [
        ...(policy.annotations && isResolved(live!.attempt) && annotationsOn
          ? annRegions.filter((r) => !av.regions.some((x) => x.id === r.id))
          : []),
        ...av.regions,
      ]
    : policy.annotations
      ? annRegions
      : [];
  const selectMode = av ? av.selectMode : policy.annotations ? "annotation" : "none";

  const onAnnotationSelect = (id: string | null) => {
    if (live && av) {
      const d = live.def;
      if (d.template === "label_micrograph" && id && pendingTerm) {
        placePendingTerm(d, live.attempt, live.act, id, pendingTerm);
        setPendingTerm(null);
      } else if (d.template === "spot_the_error" && id) toggleClaim(d, live.attempt, live.act, id);
      else if (d.template === "identify_image_region" && id)
        live.act({ type: "respond", response: { kind: "region", id } });
      return;
    }
    setSelected(id);
    if (id) {
      const an = getAnnotation(id);
      if (an) setAnnounce(`Selected ${annotationName(an)}`);
      if (isMobile) setSheet((s) => (s === "peek" ? "half" : s));
    }
  };

  // ---------------------------------------------------------------- layout
  const leftW = 300;
  const rightW = 380;
  // Compact: the bar and mode row on top, the tool strip and sheet below (the sheet docks to the
  // right when the phone is sideways).
  const sheetH = sideways ? 0 : hlSheetHeight(sheet, viewport.h);
  const sideRoom = sideways ? hlSideRoom(viewport.w) : 0;
  const insets: Insets = isMobile
    ? { top: HL_COMPACT_TOP, left: 0, right: sideRoom, bottom: sheetH + 60 }
    : {
        top: 74,
        left: leftOpen ? leftW + 28 : 0,
        right: rightOpen ? rightW + 28 : 0,
        bottom: 70,
      };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };
  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  const scopeSpecimens = topic ? specimensOfTopic(topic.id) : SPECIMEN_LIST;
  const specimenName = policy.names ? specimen.title : "Unlabelled specimen";
  const activities = topic ? activitiesOfTopic(topic.id) : activitiesOfSpecimen(specimenId);

  // ---------------------------------------------------------------- panels
  const drawerBody = (
    <SpecimenDrawer
      specimens={scopeSpecimens}
      all={!topic}
      current={specimenId}
      namesAllowed={policy.switcher}
      onOpen={openSpecimen}
      annotations={policy.annotations ? anns : []}
      selected={selected}
      onSelect={focusStructure}
    />
  );

  const rightBody =
    mode === "activities" ? (
      activity && attempt ? (
        <div>
          <button type="button" className="al-link-btn" onClick={() => setActivityId(null)}>
            <ChevronLeft size={14} /> All activities
          </button>
          <ActivityPanel
            key={activity.id}
            def={activity.def}
            seed={activity.id}
            attempt={attempt}
            act={act}
            numbered={numbered}
            setNumbered={setNumbered}
            pendingTerm={pendingTerm}
            setPendingTerm={setPendingTerm}
            onOpenSpecimen={openSpecimen}
            header={
              <>
                <p className="al-eyebrow">{TEMPLATE_LABEL[activity.def.template]}</p>
                <h2 className="hl-h2">
                  {isResolved(attempt) || policy.names ? activity.title : activity.neutralTitle}
                </h2>
              </>
            }
            nav={{
              onNext: () => {
                const i = activities.findIndex((x) => x.id === activity.id);
                const next = activities[i + 1];
                if (next) openActivity(next);
                else setActivityId(null);
              },
              nextLabel: "Next activity",
            }}
          />
        </div>
      ) : (
        <ActivityList
          activities={activities}
          attempts={attempts}
          onOpen={openActivity}
          topicTitle={topic?.title}
        />
      )
    ) : g && card ? (
      <GuideView
        guide={g}
        index={guide!.card}
        onIndex={(i) => setGuide({ id: g.id, card: i })}
        onClose={() => setGuide(null)}
        attempt={guideAttempt}
        act={guideAct}
        numbered={numbered}
        setNumbered={setNumbered}
      />
    ) : (
      <>
        {guideOf(specimenId) && (
          <button
            type="button"
            className="al-action primary"
            style={{ width: "100%", marginBottom: 12 }}
            onClick={() => setGuide({ id: guideOf(specimenId)!.id, card: 0 })}
          >
            <Compass size={15} /> Guided discovery: {guideOf(specimenId)!.title}
          </button>
        )}
        <SpecimenInfo
          specimen={specimen}
          selected={selected ? (getAnnotation(selected) ?? null) : null}
          onSelect={focusStructure}
        />
      </>
    );

  const modes: { id: WorkspaceMode; label: string; icon: ReactNode }[] = [
    { id: "explore", label: "Explore", icon: <Microscope size={15} /> },
    { id: "compare", label: "Compare", icon: <Columns2 size={15} /> },
    { id: "activities", label: "Activities", icon: <ListChecks size={15} /> },
  ];
  const modesNav = (
    <nav className="hl-modes" aria-label="Workspace mode">
      {modes.map((m) => (
        <button
          key={m.id}
          type="button"
          aria-current={mode === m.id ? "page" : undefined}
          onClick={() => {
            setMode(m.id);
            setGuide(null);
            if (m.id !== "activities") setActivityId(null);
          }}
        >
          {m.icon}
          <span>{m.label}</span>
        </button>
      ))}
    </nav>
  );

  // Compact explore: the sheet splits specimen information from its annotated structures.
  const structuresTab =
    isMobile && mode === "explore" && !g && policy.annotations && anns.length > 0;
  const sheetBody =
    structuresTab && sheetTab === "structures" ? (
      <>
        {selected && getAnnotation(selected) && (
          <StructureCard annotation={getAnnotation(selected)!} onSelect={focusStructure} />
        )}
        <ul className="hl-structs">
          {anns.map((an, i) => (
            <li key={an.id}>
              <button
                type="button"
                className="hl-struct"
                aria-pressed={selected === an.id}
                onClick={() => focusStructure(selected === an.id ? null : an.id)}
              >
                <span className="hl-num" aria-hidden>
                  {i + 1}
                </span>
                {annotationName(an)}
              </button>
            </li>
          ))}
        </ul>
      </>
    ) : (
      rightBody
    );

  return (
    <div
      ref={root}
      className="anatomy-lab gw hl"
      data-mobile={isMobile}
      data-mode={mode}
      data-sideways={sideways || undefined}
      style={
        {
          "--hl-inset-left": `${insets.left}px`,
          "--hl-inset-right": `${insets.right}px`,
          "--hl-inset-bottom": `${isMobile ? insets.bottom : 64}px`,
          ...(isMobile ? { "--hl-sheet-h": `${sheetH}px`, "--hl-side-r": `${sideRoom}px` } : {}),
        } as CSSProperties
      }
    >
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {mode === "compare" ? (
        <CompareView
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          topicId={props.topicId}
          comparisonId={props.compareId}
          initialMode={props.compareMode}
          initialA={props.compareA ?? specimenId}
          initialB={props.compareB}
          activityId={activity?.def.template === "compare_tissues" ? activity.id : undefined}
          attempts={attempts}
          run={run}
          onLocation={(loc) =>
            props.onLocation({
              ...(props.topicId ? { topic: props.topicId } : {}),
              mode: "compare",
              ...loc,
            })
          }
        />
      ) : (
        <AppErrorBoundary
          scope="Histology: microscope viewer"
          title="This micrograph couldn't be shown"
          resetKeys={[specimenId]}
        >
          <MicroscopeViewer
            ref={viewer}
            specimenId={specimenId}
            derivatives={derivativesOf(specimen)}
            alt={`Micrograph: ${specimenName}`}
            regions={regions}
            selectMode={selectMode}
            pointMarker={av?.pointMarker ?? null}
            pointTone={av?.pointTone ?? "pending"}
            insets={insets}
            initialViewport={viewports.current[specimenId] ?? null}
            reducedMotion={reducedMotion}
            onStatus={setStatus}
            onPointSelect={(p) =>
              live?.act({ type: "respond", response: { kind: "point", x: p.x, y: p.y } })
            }
            onAnnotationSelect={onAnnotationSelect}
            onViewportChange={(info) => {
              viewports.current[specimenId] = info.viewport;
            }}
          />
        </AppErrorBoundary>
      )}

      {/* ------------------------------------------------------------ header */}
      {isMobile ? (
        <>
          <HlBar
            exitTo={props.exitTo}
            title={mode === "compare" ? "Compare specimens" : specimenName}
            sub={`Histology Lab${topic ? ` · ${topic.title}` : ""}`}
            onTitle={mode === "compare" ? undefined : () => setDrawer(true)}
            titleLabel={`${specimenName}. Choose a specimen`}
            menu={
              <>
                {mode !== "compare" && (
                  <LabMenuItem icon={<Layers size={17} />} onSelect={() => setDrawer(true)}>
                    Specimens
                  </LabMenuItem>
                )}
                {mode !== "compare" && (
                  <LabMenuItem
                    icon={<RotateCcw size={17} />}
                    hint="Zoom, position and selection"
                    onSelect={() => {
                      viewer.current?.reset();
                      if (!live) setSelected(null);
                    }}
                  >
                    Reset the view
                  </LabMenuItem>
                )}
                <LabMenuItem
                  icon={fullscreen ? <Shrink size={17} /> : <Expand size={17} />}
                  current={fullscreen}
                  onSelect={toggleFullscreen}
                >
                  {fullscreen ? "Exit full screen" : "Full screen"}
                </LabMenuItem>
                {(!live || isResolved(live.attempt)) && (
                  <LabMenuItem icon={<Info size={17} />} onSelect={() => setCredits(true)}>
                    Sources &amp; credits
                  </LabMenuItem>
                )}
                <LabMenuItem
                  icon={<LogOut size={17} />}
                  onSelect={() =>
                    void navigate({
                      to: props.exitTo.to,
                      params: props.exitTo.topicId ? { topicId: props.exitTo.topicId } : {},
                    })
                  }
                >
                  Exit to {props.exitTo.label}
                </LabMenuItem>
              </>
            }
          />
          {modesNav}
        </>
      ) : (
        <header className="hl-header">
          <Brand>
            <p>Histology Lab{topic ? ` · ${topic.title}` : ""}</p>
            <h1>{mode === "compare" ? "Compare specimens" : specimenName}</h1>
          </Brand>
          {modesNav}
          <div className="hl-actions">
            {(!live || isResolved(live.attempt)) && (
              <button type="button" className="al-action" onClick={() => setCredits(true)}>
                <BookOpen size={15} />
                {!isMobile && "Credits"}
              </button>
            )}
            <Link
              to={props.exitTo.to}
              params={props.exitTo.topicId ? { topicId: props.exitTo.topicId } : {}}
              className="al-action"
              aria-label={`Exit to ${props.exitTo.label}`}
            >
              <X size={15} />
              {!isMobile && "Exit"}
            </Link>
          </div>
        </header>
      )}

      {/* ------------------------------------------------------------ panels */}
      {mode !== "compare" &&
        (isMobile ? (
          <>
            {drawer && (
              <>
                <button
                  type="button"
                  className="al-scrim"
                  aria-label="Close specimens"
                  onClick={() => setDrawer(false)}
                />
                <aside className="hl-drawer al-panel" aria-label="Specimens">
                  <div className="hl-panel-head">
                    <p className="al-eyebrow">Specimens</p>
                    <button
                      type="button"
                      className="al-icon-btn"
                      aria-label="Close specimens"
                      onClick={() => setDrawer(false)}
                    >
                      <X size={18} />
                    </button>
                  </div>
                  <div className="hl-scroll">{drawerBody}</div>
                </aside>
              </>
            )}
            <HlSheet
              size={sheet}
              onSize={setSheet}
              label={mode === "activities" ? "Activity" : g ? "Guided discovery" : "Information"}
              head={
                structuresTab ? (
                  <div className="hl-seg-sm hl-sheet-tabs" role="group" aria-label="Show">
                    <button
                      type="button"
                      aria-pressed={sheetTab === "info"}
                      onClick={() => setSheetTab("info")}
                    >
                      Information
                    </button>
                    <button
                      type="button"
                      aria-pressed={sheetTab === "structures"}
                      onClick={() => {
                        setSheetTab("structures");
                        setSheet((s) => (s === "peek" ? "half" : s));
                      }}
                    >
                      Structures · {anns.length}
                    </button>
                  </div>
                ) : undefined
              }
            >
              {sheetBody}
            </HlSheet>
          </>
        ) : (
          <>
            {leftOpen ? (
              <aside className="hl-left al-panel" aria-label="Specimens and structures">
                <div className="hl-panel-head">
                  <p className="al-eyebrow">{topic ? topic.title : "All specimens"}</p>
                  <button
                    type="button"
                    className="al-icon-btn sm"
                    aria-label="Collapse specimen panel"
                    onClick={() => setLeftOpen(false)}
                  >
                    <ChevronLeft size={16} />
                  </button>
                </div>
                <div className="hl-scroll">{drawerBody}</div>
              </aside>
            ) : (
              <button
                type="button"
                className="hl-rail left al-panel"
                aria-label="Show specimens"
                onClick={() => setLeftOpen(true)}
              >
                <PanelLeft size={18} />
              </button>
            )}
            {rightOpen ? (
              <aside
                className="hl-right al-panel"
                aria-label={mode === "activities" ? "Activity" : "Information"}
              >
                <div className="hl-panel-head">
                  <p className="al-eyebrow">
                    {mode === "activities" ? "Activities" : g ? "Guided discovery" : "Information"}
                  </p>
                  <button
                    type="button"
                    className="al-icon-btn sm"
                    aria-label="Collapse information panel"
                    onClick={() => setRightOpen(false)}
                  >
                    <PanelRight size={16} />
                  </button>
                </div>
                <div className="hl-scroll">{rightBody}</div>
              </aside>
            ) : (
              <button
                type="button"
                className="hl-rail right al-panel"
                aria-label="Show information"
                onClick={() => setRightOpen(true)}
              >
                <PanelRight size={18} />
              </button>
            )}
          </>
        ))}

      {/* ------------------------------------------------------------ toolbar */}
      {mode !== "compare" && isMobile && (
        <div
          className="hl-toolbar al-panel"
          role="toolbar"
          aria-label="Microscope controls"
          data-compact="true"
        >
          <LabTip label="Specimens" side="top">
            <button
              type="button"
              className="al-icon-btn"
              aria-label="Specimens"
              onClick={() => setDrawer(true)}
            >
              <Layers size={19} />
            </button>
          </LabTip>
          <span className="sep" />
          <LabTip label="Zoom out" side="top">
            <button
              type="button"
              className="al-icon-btn"
              aria-label="Zoom out"
              onClick={() => viewer.current?.zoomBy(0.7)}
            >
              <ZoomOut size={19} />
            </button>
          </LabTip>
          <LabTip label="Zoom in" side="top">
            <button
              type="button"
              className="al-icon-btn"
              aria-label="Zoom in"
              onClick={() => viewer.current?.zoomBy(1.4)}
            >
              <ZoomIn size={19} />
            </button>
          </LabTip>
          <LabTip label="Fit to screen" side="top">
            <button
              type="button"
              className="al-icon-btn"
              aria-label="Fit to screen"
              onClick={() => viewer.current?.fit()}
            >
              <Shrink size={19} />
            </button>
          </LabTip>
          <span className="sep" />
          <LabTip
            label={
              !anns.length
                ? "No annotations for this specimen"
                : !policy.annotations
                  ? "Annotations are hidden until you answer"
                  : annotationsOn
                    ? "Hide annotations"
                    : "Show annotations"
            }
            side="top"
            align="end"
          >
            <button
              type="button"
              className="al-icon-btn"
              aria-pressed={annotationsOn && policy.annotations}
              aria-disabled={!policy.annotations || !anns.length || undefined}
              aria-label={annotationsOn ? "Hide annotations" : "Show annotations"}
              onClick={() => {
                if (policy.annotations && anns.length) setAnnotationsOn((v) => !v);
              }}
            >
              {annotationsOn && policy.annotations ? <Eye size={19} /> : <EyeOff size={19} />}
            </button>
          </LabTip>
        </div>
      )}
      {mode !== "compare" && !isMobile && (
        <div className="hl-toolbar al-panel" role="toolbar" aria-label="Microscope controls">
          <button
            type="button"
            className="al-icon-btn"
            aria-label="Zoom out"
            title="Zoom out (−)"
            onClick={() => viewer.current?.zoomBy(0.7)}
          >
            <ZoomOut size={18} />
          </button>
          <button
            type="button"
            className="al-icon-btn"
            aria-label="Zoom in"
            title="Zoom in (+)"
            onClick={() => viewer.current?.zoomBy(1.4)}
          >
            <ZoomIn size={18} />
          </button>
          <button
            type="button"
            className="al-icon-btn"
            aria-label="Fit to screen"
            title="Fit (0)"
            onClick={() => viewer.current?.fit()}
          >
            <Shrink size={18} />
          </button>
          <button
            type="button"
            className="al-icon-btn"
            aria-label="Reset view"
            title="Reset view and selection"
            onClick={() => {
              viewer.current?.reset();
              if (!live) setSelected(null);
            }}
          >
            <RotateCcw size={17} />
          </button>
          <span className="sep" />
          <button
            type="button"
            className="al-icon-btn"
            aria-pressed={annotationsOn && policy.annotations}
            disabled={!policy.annotations || !anns.length}
            aria-label={annotationsOn ? "Hide annotations" : "Show annotations"}
            title={
              !anns.length
                ? "No annotations for this specimen"
                : !policy.annotations
                  ? "Hidden until you answer"
                  : "Annotations"
            }
            onClick={() => setAnnotationsOn((v) => !v)}
          >
            {annotationsOn && policy.annotations ? <Eye size={18} /> : <EyeOff size={18} />}
          </button>
          <button
            type="button"
            className="al-icon-btn"
            aria-label="Compare with another specimen"
            title="Compare"
            onClick={() => setMode("compare")}
          >
            <Columns2 size={18} />
          </button>
          <button
            type="button"
            className="al-icon-btn"
            aria-pressed={fullscreen}
            aria-label={fullscreen ? "Exit full screen" : "Full screen"}
            onClick={toggleFullscreen}
          >
            {fullscreen ? <Shrink size={18} /> : <Expand size={18} />}
          </button>
          {!isMobile && (
            <button
              type="button"
              className="al-icon-btn"
              aria-label="Expanded view (hide panels)"
              title="Expanded view"
              aria-pressed={!leftOpen && !rightOpen}
              onClick={() => {
                const expand = leftOpen || rightOpen;
                setLeftOpen(!expand);
                setRightOpen(!expand);
              }}
            >
              <Maximize size={17} />
            </button>
          )}
        </div>
      )}

      {credits && <CreditsPanel onClose={() => setCredits(false)} />}
      <LabHints
        show={isMobile && mode !== "compare" && !drawer && (sheet !== "full" || sideways)}
        tap={
          mode === "explore" && !g && policy.annotations && annotationsOn && anns.length > 0
            ? {
                text: "Tap a numbered structure on the image to see its details.",
                selectedId: selected,
              }
            : undefined
        }
      />
    </div>
  );
}

function SpecimenDrawer(p: {
  specimens: SpecimenDef[];
  all: boolean;
  current: string;
  namesAllowed: boolean;
  onOpen: (id: string) => void;
  annotations: ReturnType<typeof annotationsOf>;
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const [scope, setScope] = useState<"topic" | "all">("topic");
  const [q, setQ] = useState("");
  const list = (scope === "all" || p.all ? SPECIMEN_LIST : p.specimens).filter(
    (s) =>
      !q.trim() ||
      `${s.title} ${s.stain.name} ${s.organ.name ?? ""}`
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  if (!p.namesAllowed)
    return (
      <p className="hl-text">
        The specimen list is hidden while you answer, because names would reveal it. It returns as
        soon as you check your answer or show the solution.
      </p>
    );
  return (
    <div>
      {!p.all && (
        <div className="hl-seg-sm" role="group" aria-label="Which specimens">
          <button type="button" aria-pressed={scope === "topic"} onClick={() => setScope("topic")}>
            This topic
          </button>
          <button type="button" aria-pressed={scope === "all"} onClick={() => setScope("all")}>
            All
          </button>
        </div>
      )}
      <label className="al-search-field compact" style={{ marginTop: 8 }}>
        <span className="sr-only">Filter specimens</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by name, stain, organ"
        />
      </label>
      <ul className="hl-specimens" style={{ marginTop: 8 }}>
        {list.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              className="hl-specimen"
              aria-current={s.id === p.current}
              onClick={() => p.onOpen(s.id)}
            >
              <img src={derivativesOf(s).icon.url} alt="" loading="lazy" />
              <span>
                <strong>{s.title}</strong>
                <span>
                  {s.stain.name}
                  {s.magnification ? ` · ${s.magnification.total}× (stated)` : ""}
                  {annotationsOf(s.id).length ? " · annotated" : ""}
                </span>
              </span>
            </button>
          </li>
        ))}
        {!list.length && <li className="hl-text">No specimens match.</li>}
      </ul>
      {p.annotations.length > 0 && (
        <>
          <h3 className="hl-h3">Annotated structures</h3>
          <ul className="hl-structs">
            {p.annotations.map((an, i) => (
              <li key={an.id}>
                <button
                  type="button"
                  className="hl-struct"
                  aria-pressed={p.selected === an.id}
                  onClick={() => p.onSelect(p.selected === an.id ? null : an.id)}
                >
                  <span className="hl-num" aria-hidden>
                    {i + 1}
                  </span>
                  {annotationName(an)}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function ActivityList({
  activities,
  attempts,
  onOpen,
  topicTitle,
}: {
  activities: HistologyActivity[];
  attempts: Record<string, AttemptState>;
  onOpen: (a: HistologyActivity) => void;
  topicTitle?: string | undefined;
}) {
  if (!activities.length)
    return (
      <p className="hl-text">No activities use this specimen yet. Try Explore, or pick a topic.</p>
    );
  return (
    <div>
      <p className="hl-text">
        {topicTitle ? `Activities for ${topicTitle}.` : "Activities on this specimen."} Do them in
        any order, retry freely and skip what you like — nothing is scored or saved.
      </p>
      <ul className="hl-activity-list">
        {activities.map((a) => {
          const s = attempts[a.id];
          return (
            <li key={a.id}>
              <button type="button" className="hl-activity-item" onClick={() => onOpen(a)}>
                <span style={{ flex: 1 }}>
                  <small>{TEMPLATE_LABEL[a.def.template]}</small>
                  <strong>{a.title}</strong>
                </span>
                {s && isResolved(s) && <span className="gw-mark ok">Done</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function GuideView(p: {
  guide: GuideDef;
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  attempt: AttemptState | null;
  act: (a: AttemptAction) => void;
  numbered: boolean;
  setNumbered: (v: boolean) => void;
}) {
  const card = p.guide.cards[p.index]!;
  const n = p.guide.cards.length;
  const [pending, setPending] = useState<string | null>(null);
  return (
    <div>
      <button type="button" className="al-link-btn" onClick={p.onClose}>
        <ArrowLeft size={14} /> Back to free exploration
      </button>
      <h2 className="hl-h2">{p.guide.title}</h2>
      <div className="hl-guide-steps" role="group" aria-label="Guide cards">
        {p.guide.cards.map((c, i) => (
          <button
            key={c.id}
            type="button"
            aria-label={`Card ${i + 1}: ${c.title}`}
            aria-current={i === p.index ? "step" : undefined}
            onClick={() => p.onIndex(i)}
          />
        ))}
      </div>
      <p className="al-eyebrow">
        Card {p.index + 1} of {n}
      </p>
      <h3 className="hl-h2" style={{ fontSize: 16 }}>
        {card.title}
      </h3>
      <p className="hl-text">
        <strong>{card.instruction}</strong>
      </p>
      {(!card.check || (p.attempt && isResolved(p.attempt))) && (
        <p className="hl-text">{card.explanation}</p>
      )}
      {card.check && p.attempt && (
        <ActivityPanel
          key={card.id}
          def={card.check}
          seed={card.id}
          attempt={p.attempt}
          act={p.act}
          numbered={p.numbered}
          setNumbered={p.setNumbered}
          pendingTerm={pending}
          setPendingTerm={setPending}
        />
      )}
      <div
        className="gw-tray-nav"
        style={{ marginTop: 14, display: "flex", gap: 6, flexWrap: "wrap" }}
      >
        <button
          type="button"
          className="al-action"
          disabled={p.index === 0}
          onClick={() => p.onIndex(p.index - 1)}
        >
          <ArrowLeft size={15} /> Previous
        </button>
        {p.index < n - 1 ? (
          <button
            type="button"
            className="al-action primary"
            onClick={() => p.onIndex(p.index + 1)}
          >
            Next card
          </button>
        ) : (
          <>
            <button type="button" className="al-action" onClick={() => p.onIndex(0)}>
              <RotateCcw size={14} /> Replay
            </button>
            <button type="button" className="al-action primary" onClick={p.onClose}>
              Explore freely
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default HistologyWorkspace;
