import type { Atlas } from "../../src/features/anatomy-lab/engine/anatomy";
import type { Catalog } from "../../src/features/anatomy-lab/catalog/catalog";
import { VIEW_DIRECTIONS } from "../../src/features/anatomy-lab/engine/viewer-types";
import { RIGHT_ANCHORS } from "../../src/features/anatomy-lab/pathways/content/anchors";
import { cameraParts, sideParts } from "../../src/features/anatomy-lab/pathways/scene-config";
import type { ModuleDef, SceneConfig } from "../../src/features/anatomy-lab/pathways/schema";
import { geometry, normalise, type V3 } from "./geometry";

/** Clearance radii tried in order (metres): about a marker's size first. */
export const CLEARANCE = [0.005, 0.0035, 0.0025];

/**
 * Reference desktop layout for keeping labels apart: the QA harness viewport with the outline and
 * lesson panels open (guided-workspace insets), and the viewer's 34° vertical field of view.
 */
const SCREEN = { w: 1400, h: 860, availW: 560, availH: 748, fov: 34 };

/** A label or marker's box on screen, in px relative to the framed centre (y down). */
export interface ScreenBox {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Pill size for a label text (12.5 px bold, 220 px max, see anatomy-lab.css `.al-label`). */
export const labelSize = (text: string) => ({ w: Math.min(220, text.length * 7.2 + 22), h: 29 });
/** Numbered marker size (pathways.css `.al-label[data-tone="marker"]`). */
export const MARKER_SIZE = { w: 28, h: 28 };

const dot = (a: readonly number[], b: readonly number[]) =>
  a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const cross = (a: readonly number[], b: readonly number[]): V3 => [
  a[1]! * b[2]! - a[2]! * b[1]!,
  a[2]! * b[0]! - a[0]! * b[2]!,
  a[0]! * b[1]! - a[1]! * b[0]!,
];
const overlaps = (a: ScreenBox, b: ScreenBox, pad = 4) =>
  a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.y0 < b.y1 + pad && b.y0 < a.y1 + pad;

/**
 * View-aware anchors: a vertex of the structure's own mesh, inside the framed region, that is
 * front-most from the camera and not crowded by another structure at the same depth or nearer.
 */
export function anchorComputer(atlas: Atlas, catalog: Catalog, m: ModuleDef) {
  const geo = geometry(atlas);
  const setup = (scene: SceneConfig, id: string) => {
    const dir = normalise(VIEW_DIRECTIONS[scene.camera.view]);
    const occluders = scene.show
      .filter((s) => (scene.opacity?.[s] ?? 1) >= 0.5)
      .flatMap((s) => sideParts(catalog, s, m.side));
    const target = new Set(sideParts(catalog, id, m.side));
    const shown = [...new Set([...occluders, ...target])];
    return { dir, occluders, target, shown };
  };

  /** Is `p` a readable anchor for `id` in this view, at one of the accepted clearances? */
  function readable(scene: SceneConfig, id: string, p: V3) {
    const { dir, occluders, target, shown } = setup(scene, id);
    const o: V3 = [p[0] + dir[0] * 4e-4, p[1] + dir[1] * 4e-4, p[2] + dir[2] * 4e-4];
    if (geo.occluded(o, dir, occluders)) return false;
    return CLEARANCE.some((r) => geo.visiblePatch(p, dir, target, shown, r));
  }

  /** The lesson camera's framed box for a scene (as the viewer's `frame()` with its margin). */
  function focusBox(scene: SceneConfig) {
    const mn = [Infinity, Infinity, Infinity],
      mx = [-Infinity, -Infinity, -Infinity];
    for (const i of cameraParts(catalog, m, scene))
      for (let k = 0; k < 3; k++) {
        mn[k] = Math.min(mn[k]!, atlas.parts[i]!.bounds[0][k]!);
        mx[k] = Math.max(mx[k]!, atlas.parts[i]!.bounds[1][k]!);
      }
    const c = mn.map((v, k) => (v + mx[k]!) / 2) as V3;
    const half = (margin: number) => mn.map((v, k) => ((mx[k]! - v) / 2) * margin) as V3;
    return { c, half };
  }

  /**
   * Where a world point lands on the reference screen, in px from the framed centre — the same
   * camera placement as the viewer's `fitDistance` (perspective included).
   */
  function projector(scene: SceneConfig) {
    const dir = normalise(VIEW_DIRECTIONS[scene.camera.view]);
    const up: V3 = Math.abs(dir[1]) > 0.98 ? [0, 0, -1] : [0, 1, 0];
    const xAxis = normalise(cross(up, dir));
    const yAxis = cross(dir, xAxis);
    const { c, half } = focusBox(scene);
    const h = half(scene.camera.margin ?? 1);
    let hw = 0,
      hh = 0,
      hd = 0;
    for (let k = 0; k < 8; k++) {
      const q = [k & 1 ? h[0] : -h[0], k & 2 ? h[1] : -h[1], k & 4 ? h[2] : -h[2]];
      hw = Math.max(hw, Math.abs(dot(q, xAxis)));
      hh = Math.max(hh, Math.abs(dot(q, yAxis)));
      hd = Math.max(hd, Math.abs(dot(q, dir)));
    }
    const tanV = Math.tan(((SCREEN.fov / 2) * Math.PI) / 180);
    const tanVa = tanV * (SCREEN.availH / SCREEN.h),
      tanHa = tanV * (SCREEN.availW / SCREEN.h);
    const d = Math.min(30, Math.max(0.08, Math.max(hh / tanVa, hw / tanHa) * 1.12 + hd));
    return (p: readonly number[]): [number, number] => {
      const q = [p[0]! - c[0], p[1]! - c[1], p[2]! - c[2]];
      const k = SCREEN.h / 2 / (Math.max(0.01, d - dot(q, dir)) * tanV);
      return [dot(q, xAxis) * k, -dot(q, yAxis) * k];
    };
  }

  /** Screen box of a pill or marker drawn for an anchor (centred, 10 px above the point). */
  function boxAt(
    project: ReturnType<typeof projector>,
    p: readonly number[],
    size: { w: number; h: number },
  ): ScreenBox {
    const [x, y] = project(p);
    return { x0: x - size.w / 2, x1: x + size.w / 2, y0: y - 10 - size.h, y1: y - 10 };
  }

  /**
   * `avoid`: boxes already placed in this view and this label's size — candidates whose box would
   * overlap one are passed over. When no readable point avoids them, the usual point is returned
   * with `overlap: true`.
   */
  function compute(
    scene: SceneConfig,
    id: string,
    avoid?: { placed: ScreenBox[]; size: { w: number; h: number } },
  ): { point: V3; clearance: number; overlap?: boolean } | null {
    const { dir, occluders, target, shown } = setup(scene, id);
    const { c, half: halfAt } = focusBox(scene);
    const half = halfAt((scene.camera.margin ?? 1) * 0.95);
    const depthAxis = [0, 1, 2].reduce(
      (a, k) => (Math.abs(dir[k]!) > Math.abs(dir[a]!) ? k : a),
      0,
    );
    const inFrame = (p: V3) =>
      [0, 1, 2].every((k) => k === depthAxis || Math.abs(p[k]! - c[k]!) <= half[k]!);
    const pref = RIGHT_ANCHORS[id]?.point ?? (c as V3);
    const planar = (p: V3) => {
      const d = [p[0] - pref[0], p[1] - pref[1], p[2] - pref[2]];
      const along = d[0]! * dir[0] + d[1]! * dir[1] + d[2]! * dir[2];
      return Math.hypot(d[0]! - along * dir[0], d[1]! - along * dir[1], d[2]! - along * dir[2]);
    };
    const candidates: V3[] = [];
    for (const i of target) {
      const v = geo.verts(i);
      for (let k = 0; k < v.length; k += 3) {
        const p: V3 = [v[k]!, v[k + 1]!, v[k + 2]!];
        if (inFrame(p)) candidates.push(p);
      }
    }
    candidates.sort((a, b) => planar(a) - planar(b));
    const pick = (list: V3[]) => {
      for (const r of CLEARANCE)
        for (const raw of list.slice(0, 2500)) {
          // Validate the rounded point that is actually stored.
          const p = raw.map((x) => Math.round(x * 1e4) / 1e4) as V3;
          const o: V3 = [p[0] + dir[0] * 4e-4, p[1] + dir[1] * 4e-4, p[2] + dir[2] * 4e-4];
          if (geo.occluded(o, dir, occluders)) continue;
          if (!geo.visiblePatch(p, dir, target, shown, r)) continue;
          return { point: p, clearance: r };
        }
      return null;
    };
    if (avoid?.placed.length) {
      const project = projector(scene);
      const free = candidates.filter((p) => {
        const b = boxAt(project, p, avoid.size);
        return !avoid.placed.some((q) => overlaps(b, q));
      });
      const best = pick(free);
      if (best) return best;
      const fallback = pick(candidates);
      return fallback && { ...fallback, overlap: true };
    }
    return pick(candidates);
  }

  return { compute, readable, geo, projector, boxAt };
}
