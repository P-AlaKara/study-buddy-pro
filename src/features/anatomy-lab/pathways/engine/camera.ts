import { VIEW_DIRECTIONS, type ViewPreset } from "../../engine/viewer-types";

/**
 * Camera orientation checks for orientation challenges. The viewer reports its world quaternion;
 * the direction from the target towards the camera is the camera's local +Z axis in world space.
 * Model space: Y-up, +Z anterior, +X towards the SUBJECT's left.
 */

export type Quat = [number, number, number, number];
export type Vec3 = [number, number, number];

const normalise = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Unit vector from the orbit target towards the camera. */
export function viewDirection([x, y, z, w]: Quat): Vec3 {
  return normalise([2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]);
}

/** Angle in degrees between the current view and a preset view. */
export function angleToView(q: Quat, view: ViewPreset): number {
  const a = viewDirection(q);
  const b = normalise(VIEW_DIRECTIONS[view]);
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  return (Math.acos(dot) * 180) / Math.PI;
}

export function isWithinView(q: Quat, view: ViewPreset, toleranceDeg: number): boolean {
  return angleToView(q, view) <= toleranceDeg;
}

/**
 * The preset whose direction is closest to the current view, with the angle. Used for feedback
 * ("you are looking from the anterior side").
 */
export function nearestView(q: Quat): { view: ViewPreset; angle: number } {
  let best: ViewPreset = "anterior";
  let angle = Infinity;
  for (const v of Object.keys(VIEW_DIRECTIONS) as ViewPreset[]) {
    if (v === "oblique") continue;
    const a = angleToView(q, v);
    if (a < angle) {
      angle = a;
      best = v;
    }
  }
  return { view: best, angle };
}

/** Quaternion that looks along a preset (target → camera = preset direction), Y up. For tests. */
export function quaternionForView(view: ViewPreset): Quat {
  const d = normalise(VIEW_DIRECTIONS[view]);
  // Camera basis: z = d, x = normalise(up × z), y = z × x.
  let up: Vec3 = [0, 1, 0];
  if (Math.abs(d[1]) > 0.99) up = [0, 0, -1];
  const xr = normalise([
    up[1] * d[2] - up[2] * d[1],
    up[2] * d[0] - up[0] * d[2],
    up[0] * d[1] - up[1] * d[0],
  ]);
  const yr: Vec3 = [
    d[1] * xr[2] - d[2] * xr[1],
    d[2] * xr[0] - d[0] * xr[2],
    d[0] * xr[1] - d[1] * xr[0],
  ];
  // Rotation matrix columns xr, yr, d → quaternion.
  const m00 = xr[0],
    m01 = yr[0],
    m02 = d[0],
    m10 = xr[1],
    m11 = yr[1],
    m12 = d[1],
    m20 = xr[2],
    m21 = yr[2],
    m22 = d[2];
  const tr = m00 + m11 + m22;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25 * s];
  }
  if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    return [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  }
  if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    return [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s];
  }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
  return [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
}
