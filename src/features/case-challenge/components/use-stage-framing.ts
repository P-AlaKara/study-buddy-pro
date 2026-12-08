import { useEffect, useLayoutEffect, useState, type CSSProperties, type RefObject } from "react";
import type { WardImage } from "./patient-media.js";

/** The breakpoint at which the encounter switches to the desktop HUD. */
const DESKTOP_QUERY = "(min-width: 64rem)";
/** How far past a plain "cover" fit the ward may be enlarged to centre the patient. */
const MAX_ZOOM = 1.3;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * True below `lg`, where the encounter uses the phone / tablet HUD (drawers,
 * bottom sheet, vitals strip). False on the server and on desktop.
 */
export function useCompactEncounter(): boolean {
  const [compact, setCompact] = useState(false);
  useIsoLayoutEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const update = () => setCompact(!query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return compact;
}

export interface StageFraming {
  /** Inline style for the ward image: size and position in viewport pixels. */
  image: CSSProperties;
  /** Set once the first framing has painted, so later changes can animate. */
  settled: boolean;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Size and place the ward image so the patient (`image.stageFocus`) sits in
 * the middle of the free space between the top bar and the vitals strip,
 * enlarging it a little past "cover" when that is the only way to get them
 * there without exposing an edge.
 */
export function frameWard(
  image: Pick<WardImage, "width" | "height" | "stageFocus">,
  viewport: { width: number; height: number },
  stage: { top: number; bottom: number },
): CSSProperties {
  const { width: vw, height: vh } = viewport;
  const fx = image.stageFocus.x / 100;
  const fy = image.stageFocus.y / 100;
  const cx = vw / 2;
  const cy = clamp((stage.top + stage.bottom) / 2, 0, vh);
  const cover = Math.max(vw / image.width, vh / image.height);
  const needX = Math.max(cx / (fx * image.width), (vw - cx) / ((1 - fx) * image.width));
  const needY = Math.max(cy / (fy * image.height), (vh - cy) / ((1 - fy) * image.height));
  const scale = Math.min(Math.max(cover, needX, needY), cover * MAX_ZOOM);
  const width = image.width * scale;
  const height = image.height * scale;
  const x = clamp(cx - fx * width, vw - width, 0);
  const y = clamp(cy - fy * height, vh - height, 0);
  return {
    width: `${Math.round(width)}px`,
    height: `${Math.round(height)}px`,
    transform: `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`,
  };
}

/**
 * Phone / tablet HUD geometry. Measures the floating bars and publishes two
 * CSS variables on the encounter root for the side drawers, which open
 * between the top bar and the dock: `--hud-top-edge` and `--hud-dock-edge`
 * (distances from the top and bottom of the screen). Also frames the ward
 * image on the free stage (see `frameWard`).
 *
 * The stage is measured as if the action sheet were closed (its height is
 * added back), so opening it never pans the patient. Disabled on desktop,
 * where the CSS focal point frames the image as before.
 */
export function useStageFraming(
  enabled: boolean,
  rootRef: RefObject<HTMLElement | null>,
  image: Pick<WardImage, "width" | "height" | "stageFocus" | "id">,
): StageFraming | null {
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const [settled, setSettled] = useState(false);
  const { width, height, stageFocus, id } = image;

  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) {
      setStyle(null);
      setSettled(false);
      return;
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const find = (hud: string) => root.querySelector<HTMLElement>(`[data-hud="${hud}"]`);
      const rootBox = root.getBoundingClientRect();
      const top = find("top")?.getBoundingClientRect();
      const stage = find("stage")?.getBoundingClientRect();
      const tray = find("tray")?.getBoundingClientRect();
      const dock = find("dock")?.getBoundingClientRect();
      if (!top || !stage || !dock || rootBox.height === 0) return;
      root.style.setProperty("--hud-top-edge", `${Math.round(top.bottom - rootBox.top)}px`);
      root.style.setProperty("--hud-dock-edge", `${Math.round(rootBox.bottom - dock.top)}px`);
      const next = frameWard(
        { width, height, stageFocus },
        { width: rootBox.width, height: rootBox.height },
        {
          top: stage.top - rootBox.top,
          bottom: stage.bottom - rootBox.top + (tray?.height ?? 0),
        },
      );
      setStyle((current) =>
        current &&
        current.width === next.width &&
        current.height === next.height &&
        current.transform === next.transform
          ? current
          : next,
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    for (const hud of ["top", "stage", "bottom"]) {
      const element = root.querySelector(`[data-hud="${hud}"]`);
      if (element) observer.observe(element);
    }
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      root.style.removeProperty("--hud-top-edge");
      root.style.removeProperty("--hud-dock-edge");
    };
  }, [enabled, rootRef, width, height, stageFocus.x, stageFocus.y, id]);

  // Let the first framing paint without a transition, then animate changes
  // (taking over the case, rotating the device).
  useEffect(() => {
    if (!style || settled) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setSettled(true)));
    return () => cancelAnimationFrame(frame);
  }, [style, settled]);

  return style ? { image: style, settled } : null;
}
