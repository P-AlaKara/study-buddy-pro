import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Check, ImageOff, Loader2, RotateCcw, X } from "lucide-react";
import {
  bounds,
  hitGeometry,
  polygonArea,
  type Box,
  type Pt,
  type RegionGeometry,
} from "../geometry";
import type { DerivativeSet } from "../schema";
import {
  centreOn,
  clampPan,
  digitalZoom,
  fitScale,
  fitViewport,
  focusBox,
  needsFullResolution,
  NO_INSETS,
  normalizedToScreen,
  screenToNormalized,
  visibleBox,
  zoomAt,
  zoomLimits,
  type Insets,
  type Size,
  type Viewport,
} from "../viewport";

/**
 * Still-image microscope (the first viewer adapter). Microscopy rendering only — it knows nothing
 * about activities. It draws a specimen's derivatives with CSS transforms and an SVG overlay in
 * screen space, converts pointer, touch and keyboard input into normalised image coordinates,
 * and reports events. A future tiled (DZI/OpenSeadragon) adapter can implement the same handle.
 *
 * Pan, pinch and wheel gestures never select: a selection is a short press that moved less than
 * a few pixels with a single pointer.
 */

export type RegionTone =
  "annotation" | "selected" | "highlight" | "correct" | "wrong" | "candidate" | "target";

export interface OverlayRegion {
  id: string;
  geometry: RegionGeometry;
  /** Marker position (normalised); omitted = no marker. */
  marker?: { x: number; y: number; text: string };
  tone: RegionTone;
  /** Draw the outline (markers can be shown without outlines, e.g. during labelling). */
  outline: boolean;
  /** Name shown next to the marker when selected/hovered; never set while answers are hidden. */
  name?: string;
  /** Accessible name for keyboard users (neutral during assessments). */
  ariaLabel?: string;
  /** Show the name tag permanently (labels being judged in spot-the-error). */
  alwaysNamed?: boolean;
}

export type ViewerStatus = "loading" | "ready" | "error";

export interface ViewportInfo {
  viewport: Viewport;
  /** Digital zoom relative to the fitted view. */
  zoom: number;
  visible: Box;
}

export interface MicroscopeHandle {
  reset(): void;
  fit(): void;
  zoomBy(factor: number): void;
  /** Set digital zoom (1 = fitted), keeping the view centre. */
  setZoom(zoom: number): void;
  focusRegion(target: string[] | Box): void;
  highlight(ids: string[]): void;
  clearHighlights(): void;
  setAnnotationsVisible(visible: boolean): void;
  getViewport(): ViewportInfo | null;
  setViewport(v: Viewport): void;
}

export interface MicroscopeViewerProps {
  /** The loaded specimen (changing it loads another image). */
  specimenId: string;
  derivatives: DerivativeSet;
  /** Accessible description — neutral when names are hidden. */
  alt: string;
  regions: OverlayRegion[];
  /** Initial annotation visibility (the handle can toggle it). */
  annotationsVisible?: boolean;
  /** What a click means. */
  selectMode: "annotation" | "point" | "none";
  /** Marked point (normalised) to draw, e.g. the student's answer. */
  pointMarker?: Pt | null;
  pointTone?: "pending" | "correct" | "wrong";
  insets?: Insets;
  initialViewport?: Viewport | null;
  reducedMotion?: boolean;
  minimap?: boolean;
  onStatus?(s: ViewerStatus): void;
  onPointSelect?(p: Pt): void;
  onAnnotationSelect?(id: string | null): void;
  onViewportChange?(info: ViewportInfo): void;
}

const DRAG_PX = 6;
const TAP_MS = 650;

export const MicroscopeViewer = forwardRef<MicroscopeHandle, MicroscopeViewerProps>(
  function MicroscopeViewer(props, ref) {
    const {
      specimenId,
      derivatives: d,
      regions,
      selectMode,
      insets = NO_INSETS,
      reducedMotion = false,
      minimap = true,
    } = props;
    const image: Size = useMemo(() => ({ w: d.frame[0], h: d.frame[1] }), [d]);
    const aspect = image.h / image.w;
    const root = useRef<HTMLDivElement>(null);
    const [view, setView] = useState<Size | null>(null);
    const [vp, setVp] = useState<Viewport | null>(null);
    const vpRef = useRef<Viewport | null>(null);
    vpRef.current = vp;
    const [status, setStatus] = useState<ViewerStatus>("loading");
    const [level, setLevel] = useState<"preview" | "full">("preview");
    const [attempt, setAttempt] = useState(0);
    const [showAnn, setShowAnn] = useState(props.annotationsVisible ?? true);
    const [highlights, setHighlights] = useState<string[]>([]);
    const [hover, setHover] = useState<string | null>(null);
    const [focused, setFocused] = useState(false);
    const cb = useRef(props);
    cb.current = props;
    const insetsRef = useRef(insets);
    insetsRef.current = insets;
    const tween = useRef<number | null>(null);

    // ---------------------------------------------------------------- size and fitting
    useEffect(() => {
      const el = root.current;
      if (!el) return;
      const ro = new ResizeObserver(([e]) => {
        const r = e!.contentRect;
        setView((prev) => {
          const next = { w: Math.round(r.width), h: Math.round(r.height) };
          if (prev && vpRef.current && (prev.w !== next.w || prev.h !== next.h)) {
            // Keep the same image point centred and the same digital zoom when the box resizes.
            const v = vpRef.current;
            const c = screenToNormalized(v, image, { x: prev.w / 2, y: prev.h / 2 });
            const z = digitalZoom(v, image, prev, insetsRef.current);
            const scale = fitScale(image, next, insetsRef.current) * z;
            setVp(centreOn({ ...v, scale }, image, next, c));
          }
          return next;
        });
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, [image]);

    // New specimen: start from the given viewport or a fitted view at preview resolution.
    useEffect(() => {
      setStatus("loading");
      setLevel("preview");
      setHighlights([]);
      setVp(null);
    }, [specimenId, attempt]);

    useEffect(() => {
      if (vp || !view) return;
      const init = cb.current.initialViewport;
      setVp(init ?? fitViewport(image, view, insetsRef.current));
    }, [vp, view, image]);

    useEffect(() => {
      cb.current.onStatus?.(status);
    }, [status]);

    // Report viewport changes (parents must not set React state on every frame).
    useEffect(() => {
      if (!vp || !view) return;
      cb.current.onViewportChange?.({
        viewport: vp,
        zoom: digitalZoom(vp, image, view, insetsRef.current),
        visible: visibleBox(vp, image, view),
      });
    }, [vp, view, image]);

    // Lazy full resolution: decode it off-screen, then swap.
    useEffect(() => {
      if (!vp || level === "full" || status !== "ready") return;
      const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
      if (!needsFullResolution(vp, image, d.preview, dpr)) return;
      let cancelled = false;
      const img = new Image();
      img.src = d.full.path;
      img
        .decode()
        .then(() => !cancelled && setLevel("full"))
        .catch(() => undefined);
      return () => {
        cancelled = true;
      };
    }, [vp, level, status, image, d]);

    const limits = useCallback(
      () => (view ? zoomLimits(image, view, insetsRef.current) : { min: 0.01, max: 4 }),
      [view, image],
    );

    const apply = useCallback(
      (next: Viewport, animate = false) => {
        if (!view) return;
        const target = clampPan(next, image, view);
        if (tween.current) cancelAnimationFrame(tween.current);
        const from = vpRef.current;
        if (!animate || reducedMotion || !from) {
          setVp(target);
          return;
        }
        const t0 = performance.now();
        const step = (t: number) => {
          const k = Math.min(1, (t - t0) / 260);
          const e = 1 - Math.pow(1 - k, 3);
          setVp({
            scale: from.scale + (target.scale - from.scale) * e,
            x: from.x + (target.x - from.x) * e,
            y: from.y + (target.y - from.y) * e,
          });
          if (k < 1) tween.current = requestAnimationFrame(step);
        };
        tween.current = requestAnimationFrame(step);
      },
      [view, image, reducedMotion],
    );

    const regionBox = useCallback(
      (ids: string[]): Box | null => {
        const rs = regions.filter((r) => ids.includes(r.id));
        if (!rs.length) return null;
        const bs = rs.map((r) => bounds(r.geometry));
        return {
          x0: Math.min(...bs.map((b) => b.x0)),
          y0: Math.min(...bs.map((b) => b.y0)),
          x1: Math.max(...bs.map((b) => b.x1)),
          y1: Math.max(...bs.map((b) => b.y1)),
        };
      },
      [regions],
    );

    useImperativeHandle(
      ref,
      (): MicroscopeHandle => ({
        reset: () => view && apply(fitViewport(image, view, insetsRef.current), true),
        fit: () => view && apply(fitViewport(image, view, insetsRef.current), true),
        zoomBy: (f) => {
          const v = vpRef.current;
          if (v && view) apply(zoomAt(v, f, { x: view.w / 2, y: view.h / 2 }, limits()), true);
        },
        setZoom: (z) => {
          const v = vpRef.current;
          if (!v || !view) return;
          const c = screenToNormalized(v, image, { x: view.w / 2, y: view.h / 2 });
          const lim = limits();
          const scale = Math.min(
            lim.max,
            Math.max(lim.min, fitScale(image, view, insetsRef.current) * z),
          );
          apply(centreOn({ ...v, scale }, image, view, c));
        },
        focusRegion: (target) => {
          if (!view) return;
          const box = Array.isArray(target) ? regionBox(target) : target;
          if (box) apply(focusBox(box, image, view, insetsRef.current), true);
        },
        highlight: (ids) => setHighlights(ids),
        clearHighlights: () => setHighlights([]),
        setAnnotationsVisible: (v) => setShowAnn(v),
        getViewport: () => {
          const v = vpRef.current;
          return v && view
            ? {
                viewport: v,
                zoom: digitalZoom(v, image, view, insetsRef.current),
                visible: visibleBox(v, image, view),
              }
            : null;
        },
        setViewport: (v) => apply(v),
      }),
      [apply, view, image, limits, regionBox],
    );

    useEffect(() => {
      setShowAnn(props.annotationsVisible ?? true);
    }, [props.annotationsVisible]);

    // ---------------------------------------------------------------- input
    const pointers = useRef(new Map<number, { x: number; y: number }>());
    const gesture = useRef<{
      start: { x: number; y: number };
      t: number;
      moved: boolean;
      multi: boolean;
      pinch?: { dist: number; mid: { x: number; y: number } };
    } | null>(null);

    const local = (e: { clientX: number; clientY: number }) => {
      const r = root.current!.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const visibleRegions = useMemo(
      () =>
        regions.filter(
          (r) => r.tone !== "annotation" || showAnn || highlights.includes(r.id) || r.id === hover,
        ),
      [regions, showAnn, highlights, hover],
    );

    const pickAt = useCallback(
      (p: Pt): string | null => {
        const v = vpRef.current;
        if (!v) return null;
        // Markers first (they are the visible handles), then the smallest containing region.
        for (const r of visibleRegions) {
          if (!r.marker) continue;
          const s = normalizedToScreen(v, image, r.marker);
          if (Math.hypot(s.x - p.x, s.y - p.y) <= 16) return r.id;
        }
        const n = screenToNormalized(v, image, p);
        const hits = regions.filter((r) => hitGeometry(r.geometry, n, aspect));
        const area = (g: RegionGeometry) =>
          g.kind === "polygon" ? polygonArea(g.points) : g.kind === "box" ? g.w * g.h : 0;
        hits.sort((a, b) => area(a.geometry) - area(b.geometry));
        return hits[0]?.id ?? null;
      },
      [visibleRegions, regions, image, aspect],
    );

    const select = (p: { x: number; y: number }) => {
      const v = vpRef.current;
      if (!v) return;
      if (selectMode === "point") {
        const n = screenToNormalized(v, image, p);
        if (n.x >= 0 && n.x <= 1 && n.y >= 0 && n.y <= 1) cb.current.onPointSelect?.(n);
      } else if (selectMode === "annotation") {
        cb.current.onAnnotationSelect?.(pickAt(p));
      }
    };

    const onPointerDown = (e: ReactPointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      root.current?.setPointerCapture(e.pointerId);
      const p = local(e);
      pointers.current.set(e.pointerId, p);
      if (tween.current) cancelAnimationFrame(tween.current);
      if (pointers.current.size === 1) {
        gesture.current = { start: p, t: performance.now(), moved: false, multi: false };
      } else if (gesture.current) {
        const [a, b] = [...pointers.current.values()];
        gesture.current.multi = true;
        gesture.current.pinch = {
          dist: Math.hypot(a!.x - b!.x, a!.y - b!.y),
          mid: { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 },
        };
      }
    };

    const onPointerMove = (e: ReactPointerEvent) => {
      const p = local(e);
      if (!pointers.current.has(e.pointerId)) {
        if (e.pointerType === "mouse" && selectMode !== "point") {
          const id = pickAt(p);
          setHover((h) => (h === id ? h : id));
        }
        return;
      }
      const prev = pointers.current.get(e.pointerId)!;
      pointers.current.set(e.pointerId, p);
      const g = gesture.current;
      const v = vpRef.current;
      if (!g || !v || !view) return;
      if (pointers.current.size >= 2 && g.pinch) {
        const [a, b] = [...pointers.current.values()];
        const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
        let next = zoomAt(v, dist / Math.max(1, g.pinch.dist), mid, limits());
        next = { ...next, x: next.x + mid.x - g.pinch.mid.x, y: next.y + mid.y - g.pinch.mid.y };
        g.pinch = { dist, mid };
        g.moved = true;
        apply(next);
        return;
      }
      if (!g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) > DRAG_PX) g.moved = true;
      if (g.moved) apply({ ...v, x: v.x + p.x - prev.x, y: v.y + p.y - prev.y });
    };

    const onPointerUp = (e: ReactPointerEvent) => {
      const p = local(e);
      const g = gesture.current;
      pointers.current.delete(e.pointerId);
      if (pointers.current.size > 0) return;
      gesture.current = null;
      if (g && !g.moved && !g.multi && performance.now() - g.t < TAP_MS) select(p);
    };

    useEffect(() => {
      const el = root.current;
      if (!el) return;
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const v = vpRef.current;
        if (!v) return;
        const r = el.getBoundingClientRect();
        const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        apply(
          zoomAt(
            v,
            Math.exp(-delta * 0.0015),
            { x: e.clientX - r.left, y: e.clientY - r.top },
            limits(),
          ),
        );
      };
      el.addEventListener("wheel", onWheel, { passive: false });
      return () => el.removeEventListener("wheel", onWheel);
    }, [apply, limits]);

    const onDoubleClick = (e: React.MouseEvent) => {
      const v = vpRef.current;
      if (v) apply(zoomAt(v, 2, local(e), limits()), true);
    };

    const onKeyDown = (e: ReactKeyboardEvent) => {
      const v = vpRef.current;
      if (!v || !view) return;
      const centre = { x: view.w / 2, y: view.h / 2 };
      const step = e.shiftKey ? 160 : 60;
      const keys: Record<string, () => void> = {
        ArrowLeft: () => apply({ ...v, x: v.x + step }),
        ArrowRight: () => apply({ ...v, x: v.x - step }),
        ArrowUp: () => apply({ ...v, y: v.y + step }),
        ArrowDown: () => apply({ ...v, y: v.y - step }),
        "+": () => apply(zoomAt(v, 1.25, centre, limits())),
        "=": () => apply(zoomAt(v, 1.25, centre, limits())),
        "-": () => apply(zoomAt(v, 0.8, centre, limits())),
        "0": () => apply(fitViewport(image, view, insetsRef.current), true),
      };
      if (selectMode === "point") {
        keys["Enter"] = () => select(centre);
        keys[" "] = () => select(centre);
      }
      const k = keys[e.key];
      if (k) {
        e.preventDefault();
        k();
      }
    };

    // Region outlines live in image space inside the transformed stage, so panning only moves a
    // composited layer. Strokes stay a constant screen width (non-scaling); a dark under-stroke
    // keeps them visible on any stain without filters.
    const shapes = useMemo(() => {
      const els = visibleRegions.flatMap((r) => {
        const tone = highlights.includes(r.id) ? "highlight" : r.tone;
        if (!r.outline && tone !== "highlight") return [];
        const g = r.geometry;
        const P = (x: number, y: number) => `${x * image.w},${y * image.h}`;
        const shape = (cls: string) =>
          g.kind === "polygon" ? (
            <polygon
              className={cls}
              points={g.points.map(([x, y]) => P(x, y)).join(" ")}
              vectorEffect="non-scaling-stroke"
            />
          ) : g.kind === "box" ? (
            <rect
              className={cls}
              x={g.x * image.w}
              y={g.y * image.h}
              width={g.w * image.w}
              height={g.h * image.h}
              vectorEffect="non-scaling-stroke"
            />
          ) : (
            <circle
              className={cls}
              cx={g.x * image.w}
              cy={g.y * image.h}
              r={g.tolerance * image.w}
              vectorEffect="non-scaling-stroke"
            />
          );
        return [
          <g key={r.id}>
            {shape("hl-region-under")}
            {shape(`hl-region tone-${tone}`)}
          </g>,
        ];
      });
      return (
        <svg
          className="hl-shapes"
          viewBox={`0 0 ${image.w} ${image.h}`}
          width={image.w}
          height={image.h}
          aria-hidden
        >
          {els}
        </svg>
      );
    }, [visibleRegions, highlights, image]);

    // ---------------------------------------------------------------- render
    const ready = !!vp && !!view;
    const tf = vp ? `translate(${vp.x}px, ${vp.y}px) scale(${vp.scale})` : undefined;
    const S = (p: Pt) => (vp ? normalizedToScreen(vp, image, p) : { x: 0, y: 0 });
    const zoom = vp && view ? digitalZoom(vp, image, view, insets) : 1;
    const box = vp && view ? visibleBox(vp, image, view) : null;
    const src = level === "full" ? d.full.path : d.preview.path;

    return (
      <div
        ref={root}
        className="hl-viewer"
        data-mode={selectMode}
        data-status={status}
        role="application"
        aria-roledescription="microscope viewer"
        aria-label={`${props.alt}. Drag or use arrow keys to pan, plus and minus to zoom, 0 to fit.${
          selectMode === "point" ? " Press Enter to mark the point under the crosshair." : ""
        }`}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          gesture.current = null;
        }}
        onPointerLeave={() => setHover(null)}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      >
        {ready && (
          <div className="hl-stage" style={{ transform: tf, width: image.w, height: image.h }}>
            {status !== "ready" && (
              <img className="hl-img placeholder" src={d.thumb.path} alt="" draggable={false} />
            )}
            <img
              key={`${specimenId}-${attempt}`}
              className="hl-img"
              src={src}
              alt=""
              draggable={false}
              decoding="async"
              onLoad={() => setStatus("ready")}
              onError={() => level === "preview" && setStatus("error")}
            />
            {status === "ready" && shapes}
          </div>
        )}

        {ready && status === "ready" && (
          <svg className="hl-overlay" width={view!.w} height={view!.h} aria-hidden>
            {visibleRegions.map((r) => {
              if (!r.marker) return null;
              const c = S(r.marker);
              const tone = highlights.includes(r.id) ? "highlight" : r.tone;
              const named =
                !!r.name &&
                (r.alwaysNamed ||
                  r.tone === "selected" ||
                  hover === r.id ||
                  highlights.includes(r.id));
              return (
                <g
                  key={`m-${r.id}`}
                  className={`hl-marker tone-${tone}`}
                  transform={`translate(${c.x} ${c.y})`}
                >
                  <circle r={11} />
                  <text y={4} textAnchor="middle">
                    {r.marker.text}
                  </text>
                  {named && (
                    <g className="hl-tag" transform="translate(16 -10)">
                      <rect width={r.name!.length * 6.6 + 16} height={20} rx={7} />
                      <text x={8} y={14}>
                        {r.name}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
            {props.pointMarker && (
              <g
                className={`hl-pin tone-${props.pointTone ?? "pending"}`}
                transform={`translate(${S(props.pointMarker).x} ${S(props.pointMarker).y})`}
              >
                <circle r={9} />
                <path d="M-15 0H-6M6 0H15M0 -15V-6M0 6V15" />
                {props.pointTone === "correct" && <path className="glyph" d="M-4 0l3 3 5-6" />}
                {props.pointTone === "wrong" && (
                  <path className="glyph" d="M-3.5 -3.5l7 7M3.5 -3.5l-7 7" />
                )}
              </g>
            )}
            {focused && selectMode === "point" && (
              <g className="hl-crosshair" transform={`translate(${view!.w / 2} ${view!.h / 2})`}>
                <path d="M-22 0H-6M6 0H22M0 -22V-6M0 6V22" />
              </g>
            )}
          </svg>
        )}

        {status === "loading" && (
          <div className="hl-viewer-status" role="status">
            <Loader2 size={18} className="al-spin" aria-hidden /> Loading specimen…
          </div>
        )}
        {status === "error" && (
          <div className="hl-viewer-error al-panel" role="alert">
            <ImageOff size={22} aria-hidden />
            <p>
              <strong>This image didn’t load.</strong> Check your connection and try again, or
              choose another specimen. The specimen information is still available.
            </p>
            <button type="button" className="al-action" onClick={() => setAttempt((n) => n + 1)}>
              <RotateCcw size={14} /> Retry
            </button>
          </div>
        )}

        {ready && status === "ready" && (
          <p className="hl-zoom" aria-live="off">
            Digital zoom {zoom < 10 ? zoom.toFixed(1) : Math.round(zoom)}×
            <span> · not a calibrated magnification</span>
          </p>
        )}

        {minimap && ready && status === "ready" && box && zoom > 1.05 && (
          <button
            type="button"
            className="hl-minimap"
            aria-label="Overview: select to move the view"
            style={{ width: 132, height: 132 * aspect }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              const n = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
              if (vp && view) apply(centreOn(vp, image, view, n), true);
            }}
          >
            <img src={d.icon.path} alt="" draggable={false} />
            <span
              className="hl-minimap-box"
              style={{
                left: `${box.x0 * 100}%`,
                top: `${box.y0 * 100}%`,
                width: `${(box.x1 - box.x0) * 100}%`,
                height: `${(box.y1 - box.y0) * 100}%`,
              }}
            />
          </button>
        )}
      </div>
    );
  },
);

/** Feedback marks used next to region markers (colour-independent). */
export const ResultGlyph = ({ ok }: { ok: boolean }) =>
  ok ? (
    <Check size={13} strokeWidth={3} aria-hidden />
  ) : (
    <X size={13} strokeWidth={3} aria-hidden />
  );
