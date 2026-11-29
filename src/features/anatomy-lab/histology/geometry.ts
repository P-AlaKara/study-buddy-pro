/**
 * Annotation geometry (pure).
 *
 * Coordinates are normalised to the asset's canonical frame: x = 0..1 across its width, y = 0..1
 * down its height. Every image derivative (thumbnail, preview, full) is a uniform scaling of that
 * frame, so stored coordinates hold at every size. A crop of the original is an explicit
 * transform (`originalToFrame` / `frameToOriginal`), never an implicit re-interpretation.
 *
 * Containment is affine-invariant, but distances are not: tolerances are measured in an
 * isotropic space where one unit is the frame's width (`y` is scaled by height / width).
 */

export interface Pt {
  x: number;
  y: number;
}

export type RegionGeometry =
  /** A small feature marked by a point; `tolerance` is a radius in frame widths (required). */
  | { kind: "point"; x: number; y: number; tolerance: number }
  /** A region outlined by a polygon; `tolerance` (optional) accepts points just outside it. */
  | { kind: "polygon"; points: [number, number][]; tolerance?: number }
  /** An axis-aligned box (bounding region). */
  | { kind: "box"; x: number; y: number; w: number; h: number; tolerance?: number };

/** Original-image pixel rectangle that defines an asset's canonical frame. */
export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Even-odd ray casting. Points exactly on an edge may fall either way; tolerances handle that. */
export function pointInPolygon(p: Pt, poly: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Distance from p to segment ab in isotropic frame-width units. */
export function distToSegment(p: Pt, a: Pt, b: Pt, aspect: number): number {
  const px = p.x,
    py = p.y * aspect;
  const ax = a.x,
    ay = a.y * aspect;
  const bx = b.x,
    by = b.y * aspect;
  const dx = bx - ax,
    dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  const cx = ax + t * dx - px,
    cy = ay + t * dy - py;
  return Math.hypot(cx, cy);
}

export function distance(a: Pt, b: Pt, aspect: number): number {
  return Math.hypot(a.x - b.x, (a.y - b.y) * aspect);
}

function polygonEdgesDistance(p: Pt, pts: readonly [number, number][], aspect: number): number {
  let d = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = { x: pts[j]![0], y: pts[j]![1] };
    const b = { x: pts[i]![0], y: pts[i]![1] };
    d = Math.min(d, distToSegment(p, a, b, aspect));
  }
  return d;
}

/**
 * Does a point fall inside a region (or within its authored tolerance)?
 * `aspect` = frame height / frame width.
 */
export function hitGeometry(g: RegionGeometry, p: Pt, aspect: number): boolean {
  switch (g.kind) {
    case "point":
      return distance(p, g, aspect) <= g.tolerance;
    case "polygon":
      if (pointInPolygon(p, g.points)) return true;
      return !!g.tolerance && polygonEdgesDistance(p, g.points, aspect) <= g.tolerance;
    case "box": {
      const t = g.tolerance ?? 0;
      const ty = t / aspect;
      return p.x >= g.x - t && p.x <= g.x + g.w + t && p.y >= g.y - ty && p.y <= g.y + g.h + ty;
    }
  }
}

export function polygonArea(pts: readonly [number, number][]): number {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
    a += (pts[j]![0] + pts[i]![0]) * (pts[j]![1] - pts[i]![1]);
  return Math.abs(a) / 2;
}

export function bounds(g: RegionGeometry): Box {
  switch (g.kind) {
    case "point":
      return { x0: g.x, y0: g.y, x1: g.x, y1: g.y };
    case "box":
      return { x0: g.x, y0: g.y, x1: g.x + g.w, y1: g.y + g.h };
    case "polygon": {
      const xs = g.points.map((p) => p[0]);
      const ys = g.points.map((p) => p[1]);
      return {
        x0: Math.min(...xs),
        y0: Math.min(...ys),
        x1: Math.max(...xs),
        y1: Math.max(...ys),
      };
    }
  }
}

/** A representative interior point (area centroid; falls back to the bbox centre). */
export function centroid(g: RegionGeometry): Pt {
  if (g.kind === "point") return { x: g.x, y: g.y };
  if (g.kind === "box") return { x: g.x + g.w / 2, y: g.y + g.h / 2 };
  const pts = g.points;
  let a = 0,
    cx = 0,
    cy = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const f = pts[j]![0] * pts[i]![1] - pts[i]![0] * pts[j]![1];
    a += f;
    cx += (pts[j]![0] + pts[i]![0]) * f;
    cy += (pts[j]![1] + pts[i]![1]) * f;
  }
  if (Math.abs(a) < 1e-12) {
    const b = bounds(g);
    return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
  }
  return { x: cx / (3 * a), y: cy / (3 * a) };
}

const inUnit = (v: number) => Number.isFinite(v) && v >= 0 && v <= 1;

function segmentsCross(
  a: [number, number],
  b: [number, number],
  c: [number, number],
  d: [number, number],
): boolean {
  const o = (p: [number, number], q: [number, number], r: [number, number]) =>
    Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/** Problems that make a geometry unusable (empty when valid). */
export function geometryIssues(g: RegionGeometry): string[] {
  const issues: string[] = [];
  switch (g.kind) {
    case "point":
      if (!inUnit(g.x) || !inUnit(g.y)) issues.push("point lies outside the image");
      if (!(g.tolerance > 0 && g.tolerance <= 0.08))
        issues.push("point tolerance must be explicit and small (0 < t ≤ 0.08 frame widths)");
      break;
    case "box":
      if (![g.x, g.y, g.x + g.w, g.y + g.h].every(inUnit))
        issues.push("box lies outside the image");
      if (!(g.w > 0 && g.h > 0)) issues.push("box has no area");
      break;
    case "polygon": {
      const pts = g.points;
      if (pts.length < 3) {
        issues.push("polygon needs at least three points");
        break;
      }
      if (!pts.every(([x, y]) => inUnit(x) && inUnit(y)))
        issues.push("polygon has points outside the image");
      if (polygonArea(pts) < 1e-6) issues.push("polygon has no area");
      for (let i = 0; i < pts.length; i++)
        for (let j = i + 1; j < pts.length; j++) {
          // Adjacent edges share a vertex; skip them.
          if (j === i + 1 || (i === 0 && j === pts.length - 1)) continue;
          const a = pts[i]!,
            b = pts[(i + 1) % pts.length]!,
            c = pts[j]!,
            d = pts[(j + 1) % pts.length]!;
          if (segmentsCross(a, b, c, d)) {
            issues.push(`polygon edges ${i} and ${j} cross`);
            i = pts.length;
            break;
          }
        }
      break;
    }
  }
  if ("tolerance" in g && g.tolerance !== undefined && g.kind !== "point" && g.tolerance > 0.03)
    issues.push("region tolerance above 0.03 frame widths would accept inaccurate selections");
  return issues;
}

// ------------------------------------------------------------------ frames and crops

/** Original-image pixel → normalised frame coordinates for an asset cropped to `crop`. */
export function originalToFrame(p: Pt, crop: Crop): Pt {
  return { x: (p.x - crop.x) / crop.w, y: (p.y - crop.y) / crop.h };
}

/** Normalised frame coordinates → original-image pixel. */
export function frameToOriginal(p: Pt, crop: Crop): Pt {
  return { x: crop.x + p.x * crop.w, y: crop.y + p.y * crop.h };
}

/**
 * Re-express a frame point in a different crop of the same original (e.g. when an asset version
 * changes its crop). Returns null when the point falls outside the new frame.
 */
export function reframe(p: Pt, from: Crop, to: Crop): Pt | null {
  const q = originalToFrame(frameToOriginal(p, from), to);
  return inUnit(q.x) && inUnit(q.y) ? q : null;
}

/** Normalised frame point → pixel in a derivative of the given size. */
export function frameToPixel(p: Pt, size: { w: number; h: number }): Pt {
  return { x: p.x * size.w, y: p.y * size.h };
}
