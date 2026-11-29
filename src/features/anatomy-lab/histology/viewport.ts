import type { Box, Pt } from "./geometry";

/**
 * Viewport maths for the still-image microscope (pure).
 *
 * Image space is the canonical frame in pixels of the full-resolution derivative, whatever
 * derivative is currently displayed. A viewport maps image pixels to screen (container) pixels:
 *
 *   screen = image * scale + (x, y)
 *
 * Digital zoom is reported relative to the fitted scale; it says nothing about physical
 * magnification, which only a verified calibration could provide.
 */

export interface Size {
  w: number;
  h: number;
}

export interface Viewport {
  scale: number;
  x: number;
  y: number;
}

/** Screen padding kept clear of overlapping panels and toolbars when fitting. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Never magnify beyond this many screen pixels per image pixel (no false detail). */
export const MAX_PIXEL_ZOOM = 4;

export function fitScale(image: Size, view: Size, inset: Insets = NO_INSETS): number {
  const w = Math.max(1, view.w - inset.left - inset.right);
  const h = Math.max(1, view.h - inset.top - inset.bottom);
  return Math.min(w / image.w, h / image.h);
}

export function fitViewport(image: Size, view: Size, inset: Insets = NO_INSETS): Viewport {
  const scale = fitScale(image, view, inset);
  const w = view.w - inset.left - inset.right;
  const h = view.h - inset.top - inset.bottom;
  return {
    scale,
    x: inset.left + (w - image.w * scale) / 2,
    y: inset.top + (h - image.h * scale) / 2,
  };
}

export interface ZoomLimits {
  min: number;
  max: number;
}

/** Zoom limits: from a little below fit to MAX_PIXEL_ZOOM (or fit, for tiny images). */
export function zoomLimits(image: Size, view: Size, inset: Insets = NO_INSETS): ZoomLimits {
  const fit = fitScale(image, view, inset);
  return { min: fit * 0.5, max: Math.max(fit, MAX_PIXEL_ZOOM) };
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function screenToImage(v: Viewport, p: Pt): Pt {
  return { x: (p.x - v.x) / v.scale, y: (p.y - v.y) / v.scale };
}

export function imageToScreen(v: Viewport, p: Pt): Pt {
  return { x: p.x * v.scale + v.x, y: p.y * v.scale + v.y };
}

/** Screen point → normalised frame point (may fall outside 0..1 when off the image). */
export function screenToNormalized(v: Viewport, image: Size, p: Pt): Pt {
  const q = screenToImage(v, p);
  return { x: q.x / image.w, y: q.y / image.h };
}

export function normalizedToScreen(v: Viewport, image: Size, p: Pt): Pt {
  return imageToScreen(v, { x: p.x * image.w, y: p.y * image.h });
}

/** Zoom by `factor` keeping the image point under `anchor` (screen) fixed. */
export function zoomAt(v: Viewport, factor: number, anchor: Pt, limits: ZoomLimits): Viewport {
  const scale = clamp(v.scale * factor, limits.min, limits.max);
  const k = scale / v.scale;
  return { scale, x: anchor.x - (anchor.x - v.x) * k, y: anchor.y - (anchor.y - v.y) * k };
}

export function panBy(v: Viewport, dx: number, dy: number): Viewport {
  return { ...v, x: v.x + dx, y: v.y + dy };
}

/**
 * Keep the image reachable: at least `keep` screen pixels (or the whole image, if smaller) stay
 * inside the view on each axis, so it can never be panned out of sight.
 */
export function clampPan(v: Viewport, image: Size, view: Size, keep = 80): Viewport {
  const w = image.w * v.scale;
  const h = image.h * v.scale;
  const kx = Math.min(keep, w);
  const ky = Math.min(keep, h);
  return {
    scale: v.scale,
    x: clamp(v.x, kx - w, view.w - kx),
    y: clamp(v.y, ky - h, view.h - ky),
  };
}

/** Digital zoom relative to the fitted view (1× = whole specimen fitted). */
export function digitalZoom(v: Viewport, image: Size, view: Size, inset: Insets = NO_INSETS) {
  return v.scale / fitScale(image, view, inset);
}

/**
 * Frame a normalised box (an annotation's bounds) with a margin, without zooming past `maxZoom`
 * digital zoom or MAX_PIXEL_ZOOM. Points get a sensible neighbourhood (`minSpan`).
 */
export function focusBox(
  box: Box,
  image: Size,
  view: Size,
  inset: Insets = NO_INSETS,
  opts: { margin?: number; minSpan?: number; maxZoom?: number } = {},
): Viewport {
  const margin = opts.margin ?? 0.35;
  const minSpan = opts.minSpan ?? 0.12;
  const bw = Math.max(box.x1 - box.x0, minSpan) * image.w * (1 + margin * 2);
  const bh = Math.max(box.y1 - box.y0, minSpan * (image.w / image.h)) * image.h * (1 + margin * 2);
  const w = Math.max(1, view.w - inset.left - inset.right);
  const h = Math.max(1, view.h - inset.top - inset.bottom);
  const fit = fitScale(image, view, inset);
  const maxScale = Math.min(MAX_PIXEL_ZOOM, fit * (opts.maxZoom ?? 6));
  const scale = clamp(Math.min(w / bw, h / bh), fit, Math.max(fit, maxScale));
  const cx = ((box.x0 + box.x1) / 2) * image.w;
  const cy = ((box.y0 + box.y1) / 2) * image.h;
  return {
    scale,
    x: inset.left + w / 2 - cx * scale,
    y: inset.top + h / 2 - cy * scale,
  };
}

/** The visible part of the image as a normalised box (for the minimap). */
export function visibleBox(v: Viewport, image: Size, view: Size): Box {
  const a = screenToNormalized(v, image, { x: 0, y: 0 });
  const b = screenToNormalized(v, image, { x: view.w, y: view.h });
  return {
    x0: clamp(a.x, 0, 1),
    y0: clamp(a.y, 0, 1),
    x1: clamp(b.x, 0, 1),
    y1: clamp(b.y, 0, 1),
  };
}

/** Centre the view on a normalised point at the current scale. */
export function centreOn(v: Viewport, image: Size, view: Size, p: Pt): Viewport {
  return {
    scale: v.scale,
    x: view.w / 2 - p.x * image.w * v.scale,
    y: view.h / 2 - p.y * image.h * v.scale,
  };
}

/**
 * Pick the derivative to display: the preview until the screen needs noticeably more pixels than
 * it has (a 1.3× stretch is tolerated, which keeps fitted views on high-DPI screens from
 * downloading the full image), the full image once the student zooms in.
 */
export function needsFullResolution(
  v: Viewport,
  image: Size,
  preview: Size,
  devicePixelRatio: number,
): boolean {
  const previewPixelsPerImagePixel = preview.w / image.w;
  const screenPixelsPerImagePixel = v.scale * devicePixelRatio;
  return screenPixelsPerImagePixel > previewPixelsPerImagePixel * 1.3;
}
