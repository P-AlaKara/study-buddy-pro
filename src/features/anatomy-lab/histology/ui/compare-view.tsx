import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Eye, EyeOff, Info, Link2, Shrink, ZoomIn, ZoomOut } from "lucide-react";
import {
  initialAttempt,
  type AttemptAction,
  type AttemptState,
} from "../../pathways/engine/lifecycle";
import type { MicroscopyActivityDef } from "../../pathways/engine/types";
import {
  annotationName,
  annotationsOf,
  COMPARISON_LIST,
  derivativesOf,
  getActivity,
  getComparison,
  getSpecimen,
  getTopic,
  SPECIMEN_LIST,
  specimensByGroup,
} from "../content";
import { displayPolicy } from "../policy";
import type { ComparisonDef } from "../schema";
import {
  MicroscopeViewer,
  type MicroscopeHandle,
  type OverlayRegion,
} from "../viewer/microscope-viewer";
import { isResolved } from "./activity-overlay";
import { ActivityPanel, type ActivityPanelProps } from "./activity-panel";
import { hlSheetHeight, HlSheet, hlSideways, useViewport, type HlSheetSize } from "./compact";
import { LabTip } from "../../ui/compact-chrome";
import { SourceCredit } from "./specimen-info";
import { AppErrorBoundary } from "@/components/errors/error-boundary";

export type CompareMode = "free" | "guided" | "independent";

interface Props {
  isMobile: boolean;
  reducedMotion: boolean;
  topicId?: string | undefined;
  comparisonId?: string | undefined;
  initialMode?: CompareMode | undefined;
  initialA: string;
  initialB?: string | undefined;
  activityId?: string | undefined;
  attempts: Record<string, AttemptState>;
  run: (id: string, def: MicroscopyActivityDef, a: AttemptAction) => void;
  onLocation: (loc: { cmp?: string; cmode?: CompareMode; a?: string; b?: string }) => void;
  /** Practice: independent mode only, no pair or mode switching. */
  locked?: boolean;
  /** Practice navigation for the independent comparison item. */
  nav?: ActivityPanelProps["nav"];
}

/**
 * Two independently controllable microscopes. Digital zoom can be synchronised, which is never
 * the same as matched physical magnification: none of these images has a verified calibration.
 */
export function CompareView(p: Props) {
  const fromActivity = p.activityId
    ? COMPARISON_LIST.find((c) => c.activityId === p.activityId)
    : undefined;
  const pairs = p.topicId
    ? COMPARISON_LIST.filter((c) => c.topicA === p.topicId || c.topicB === p.topicId)
    : COMPARISON_LIST;
  const requested = p.comparisonId ? getComparison(p.comparisonId) : undefined;
  const [mode, setMode] = useState<CompareMode>(
    fromActivity ? "independent" : (p.initialMode ?? (requested ? "guided" : "free")),
  );
  const [cmp, setCmp] = useState<ComparisonDef | undefined>(
    fromActivity ?? requested ?? (mode !== "free" ? pairs[0] : undefined),
  );
  const fallbackB = SPECIMEN_LIST.find((s) => s.id !== p.initialA)!.id;
  const [a, setA] = useState(
    cmp?.specimenA ?? (getSpecimen(p.initialA) ? p.initialA : SPECIMEN_LIST[0]!.id),
  );
  const [b, setB] = useState(
    cmp?.specimenB ?? (p.initialB && getSpecimen(p.initialB) ? p.initialB : fallbackB),
  );
  const [ann, setAnn] = useState({ a: true, b: true });
  const [sync, setSync] = useState(false);
  // Phones and tablets: one microscope at a time, or both stacked.
  const [pane, setPane] = useState<"a" | "b" | "both">("a");
  const [sheet, setSheet] = useState<HlSheetSize>("peek");
  const viewport = useViewport();
  // Room the sheet takes under the panes (none when it docks to the side on a sideways phone).
  const cmpBottom = hlSideways(p.isMobile, viewport) ? 0 : hlSheetHeight(sheet, viewport.h) + 8;
  const [prompt, setPrompt] = useState<string | null>(null);
  const va = useRef<MicroscopeHandle>(null);
  const vb = useRef<MicroscopeHandle>(null);
  const syncing = useRef(false);

  const activity = cmp ? getActivity(cmp.activityId) : undefined;
  const attempt = activity ? (p.attempts[activity.id] ?? initialAttempt(activity.def)) : null;
  const resolved = !!attempt && isResolved(attempt);
  const policy = displayPolicy(
    mode === "independent"
      ? "compare-independent"
      : mode === "guided"
        ? "compare-guided"
        : "compare-free",
    {
      resolved,
    },
  );
  const unavailable = p.comparisonId && !requested;

  useEffect(() => {
    p.onLocation({
      ...(cmp && mode !== "free" ? { cmp: cmp.id } : {}),
      cmode: mode,
      ...(mode === "free" ? { a, b } : {}),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- navigation callback
  }, [mode, cmp, a, b]);

  const choosePair = (c: ComparisonDef | undefined) => {
    setCmp(c);
    setPrompt(null);
    if (c) {
      setA(c.specimenA);
      setB(c.specimenB);
    }
  };

  const regionsFor = (id: string, side: "a" | "b"): OverlayRegion[] => {
    if (!policy.annotations) return [];
    const focus =
      prompt && cmp
        ? (cmp.prompts.find((x) => x.id === prompt)?.[side === "a" ? "focusA" : "focusB"] ?? [])
        : [];
    return annotationsOf(id).map((an, i) => ({
      id: an.id,
      geometry: an.geometry,
      tone: focus.includes(an.id) ? "highlight" : "annotation",
      outline: ann[side] || focus.includes(an.id),
      marker: { ...an.label, text: String(i + 1) },
      name: annotationName(an),
    }));
  };

  const showPrompt = (id: string) => {
    if (!cmp) return;
    setPrompt(id);
    const pr = cmp.prompts.find((x) => x.id === id);
    if (pr?.focusA?.length) va.current?.focusRegion(pr.focusA);
    if (pr?.focusB?.length) vb.current?.focusRegion(pr.focusB);
  };

  const Pane = ({ side }: { side: "a" | "b" }) => {
    const id = side === "a" ? a : b;
    const s = getSpecimen(id)!;
    const h = side === "a" ? va : vb;
    const other = side === "a" ? vb : va;
    return (
      <section
        className="hl-pane"
        data-hidden={p.isMobile && pane !== "both" && pane !== side ? "true" : undefined}
        aria-label={`Specimen ${side.toUpperCase()}`}
      >
        <AppErrorBoundary
          scope="Histology: microscope viewer"
          title="This micrograph couldn't be shown"
          resetKeys={[id]}
        >
          <MicroscopeViewer
            ref={h}
            specimenId={id}
            derivatives={derivativesOf(s)}
            alt={`Specimen ${side.toUpperCase()}${policy.names ? `: ${s.title}` : ""}`}
            regions={regionsFor(id, side)}
            selectMode="none"
            reducedMotion={p.reducedMotion}
            minimap={false}
            onViewportChange={(info) => {
              if (!sync || syncing.current) return;
              syncing.current = true;
              other.current?.setZoom(info.zoom);
              requestAnimationFrame(() => (syncing.current = false));
            }}
          />
        </AppErrorBoundary>
        <div className="hl-pane-bar">
          <span className="hl-pane-tag" aria-hidden>
            {side.toUpperCase()}
          </span>
          {mode === "free" ? (
            <label>
              <span className="sr-only">Specimen {side.toUpperCase()}</span>
              <select
                value={id}
                onChange={(e) => (side === "a" ? setA(e.target.value) : setB(e.target.value))}
              >
                {specimensByGroup().map(({ group, specimens }) => (
                  <optgroup key={group.id} label={group.title}>
                    {specimens.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          ) : (
            <span className="hl-pane-name">
              {policy.names ? s.title : `Specimen ${side.toUpperCase()}`}
            </span>
          )}
          <span className="hl-pane-tools">
            <LabTip label="Zoom out" align="end">
              <button
                type="button"
                className="al-icon-btn sm"
                aria-label={`Zoom out ${side.toUpperCase()}`}
                onClick={() => h.current?.zoomBy(0.7)}
              >
                <ZoomOut size={15} />
              </button>
            </LabTip>
            <LabTip label="Zoom in" align="end">
              <button
                type="button"
                className="al-icon-btn sm"
                aria-label={`Zoom in ${side.toUpperCase()}`}
                onClick={() => h.current?.zoomBy(1.4)}
              >
                <ZoomIn size={15} />
              </button>
            </LabTip>
            <LabTip label="Fit to view" align="end">
              <button
                type="button"
                className="al-icon-btn sm"
                aria-label={`Fit ${side.toUpperCase()}`}
                onClick={() => h.current?.fit()}
              >
                <Shrink size={15} />
              </button>
            </LabTip>
            {policy.annotations && annotationsOf(id).length > 0 && (
              <LabTip label={ann[side] ? "Hide annotations" : "Show annotations"} align="end">
                <button
                  type="button"
                  className="al-icon-btn sm"
                  aria-pressed={ann[side]}
                  aria-label={`${ann[side] ? "Hide" : "Show"} annotations on ${side.toUpperCase()}`}
                  onClick={() => setAnn((v) => ({ ...v, [side]: !v[side] }))}
                >
                  {ann[side] ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
              </LabTip>
            )}
          </span>
        </div>
      </section>
    );
  };

  if (unavailable)
    return (
      <div className="hl-center">
        <div className="hl-sheet-card al-panel">
          <h2 className="hl-h2">This comparison isn’t available</h2>
          <p className="hl-text">
            It needs approved specimens that aren’t in the catalogue yet. You can compare any two
            available specimens freely instead.
          </p>
          <button type="button" className="al-action primary" onClick={() => setMode("free")}>
            Compare freely
          </button>
        </div>
      </div>
    );

  const modeSeg = !p.locked && (
    <div className="hl-seg-sm" role="group" aria-label="Comparison mode">
      {(["free", "guided", "independent"] as const).map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={mode === m}
          onClick={() => {
            setMode(m);
            if (m !== "free" && !cmp) choosePair(pairs[0]);
          }}
        >
          {m === "free" ? "Free" : m === "guided" ? "Guided" : "Independent"}
        </button>
      ))}
    </div>
  );
  const body = (
    <>
      <label className="hl-check" style={{ marginBottom: 10 }}>
        <input type="checkbox" checked={sync} onChange={(e) => setSync(e.target.checked)} />
        <Link2 size={14} aria-hidden /> Synchronise digital zoom
      </label>
      <p className="hl-note">
        <Info size={15} aria-hidden />
        <span>
          Synchronised zoom matches screen enlargement only. These images were taken at different,
          uncalibrated magnifications, so cells may still differ in apparent size.
        </span>
      </p>

      {mode !== "free" && !p.locked && (
        <label className="gw-field-label" style={{ display: "block" }}>
          Pair
          <select
            className="gw-select"
            style={{ display: "block", width: "100%", marginTop: 4 }}
            value={cmp?.id ?? ""}
            onChange={(e) => choosePair(getComparison(e.target.value))}
          >
            {pairs.map((c, i) => (
              <option key={c.id} value={c.id}>
                {mode === "independent" && !resolved ? `Pair ${i + 1}` : c.title}
              </option>
            ))}
          </select>
        </label>
      )}

      {mode === "free" && (
        <>
          {[a, b].map((id, i) => {
            const s = getSpecimen(id)!;
            return (
              <div key={i} className="hl-card">
                <p className="al-eyebrow">Specimen {i ? "B" : "A"}</p>
                <strong>{s.title}</strong>
                <p className="hl-text" style={{ marginTop: 6 }}>
                  {s.description}
                </p>
                <SourceCredit specimen={s} revealTitle />
              </div>
            );
          })}
        </>
      )}

      {mode === "guided" && cmp && (
        <>
          <h2 className="hl-h2">{cmp.title}</h2>
          <p className="hl-text">{cmp.summary}</p>
          <ol className="hl-activity-list">
            {cmp.prompts.map((pr, i) => (
              <li key={pr.id}>
                <button
                  type="button"
                  className="hl-activity-item"
                  aria-pressed={prompt === pr.id}
                  onClick={() => showPrompt(pr.id)}
                >
                  <span className="hl-num" aria-hidden>
                    {i + 1}
                  </span>
                  <span>
                    <strong>{pr.text}</strong>
                    {prompt === pr.id && <small style={{ marginTop: 4 }}>{pr.significance}</small>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <p className="hl-text" style={{ marginTop: 10 }}>
            {getTopic(cmp.topicA)?.title} (A) · {getTopic(cmp.topicB)?.title} (B)
          </p>
        </>
      )}

      {mode === "independent" && cmp && activity && attempt && (
        <ActivityPanel
          key={activity.id}
          def={activity.def}
          seed={activity.id}
          attempt={attempt}
          act={(x) => p.run(activity.id, activity.def, x)}
          independent
          numbered={false}
          setNumbered={() => undefined}
          pendingTerm={null}
          setPendingTerm={() => undefined}
          header={<p className="al-eyebrow">Independent comparison</p>}
          {...(p.nav ? { nav: p.nav } : {})}
          footer={
            resolved ? (
              <div className="hl-card">
                <p className="hl-text">
                  <strong>A:</strong> {getSpecimen(a)?.title}
                  <br />
                  <strong>B:</strong> {getSpecimen(b)?.title}
                </p>
                {!p.locked && (
                  <button type="button" className="al-link-btn" onClick={() => setMode("guided")}>
                    Review this pair with guided prompts
                  </button>
                )}
              </div>
            ) : null
          }
        />
      )}
      {mode !== "free" && !pairs.length && (
        <p className="hl-text">No comparison pairs for this topic yet — use free comparison.</p>
      )}
    </>
  );

  return (
    <>
      <div
        className="hl-compare"
        data-pane={p.isMobile ? pane : undefined}
        style={p.isMobile ? ({ "--hl-cmp-bottom": `${cmpBottom}px` } as CSSProperties) : undefined}
      >
        {Pane({ side: "a" })}
        {Pane({ side: "b" })}
      </div>
      {p.isMobile ? (
        <>
          <div
            className="hl-pane-switch al-panel"
            role="group"
            aria-label="Show specimens"
            style={
              {
                "--hl-cmp-bottom": `${cmpBottom}px`,
              } as CSSProperties
            }
          >
            {(["a", "b", "both"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={pane === v} onClick={() => setPane(v)}>
                {v === "both" ? "A + B" : v.toUpperCase()}
              </button>
            ))}
          </div>
          <HlSheet size={sheet} onSize={setSheet} label="Comparison" head={modeSeg || undefined}>
            {body}
          </HlSheet>
        </>
      ) : (
        <aside className="hl-right al-panel" data-size="half" aria-label="Comparison">
          <div className="hl-panel-head">{modeSeg}</div>
          <div className="hl-scroll">{body}</div>
        </aside>
      )}
    </>
  );
}
