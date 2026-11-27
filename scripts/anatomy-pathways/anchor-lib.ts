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

  function compute(scene: SceneConfig, id: string): { point: V3; clearance: number } | null {
    const { dir, occluders, target, shown } = setup(scene, id);
    const focus = cameraParts(catalog, m, scene);
    const mn = [Infinity, Infinity, Infinity],
      mx = [-Infinity, -Infinity, -Infinity];
    for (const i of focus)
      for (let k = 0; k < 3; k++) {
        mn[k] = Math.min(mn[k]!, atlas.parts[i]!.bounds[0][k]!);
        mx[k] = Math.max(mx[k]!, atlas.parts[i]!.bounds[1][k]!);
      }
    const margin = (scene.camera.margin ?? 1) * 0.95;
    const c = mn.map((v, k) => (v + mx[k]!) / 2);
    const half = mn.map((v, k) => ((mx[k]! - v) / 2) * margin);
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
    for (const r of CLEARANCE)
      for (const raw of candidates.slice(0, 2500)) {
        // Validate the rounded point that is actually stored.
        const p = raw.map((x) => Math.round(x * 1e4) / 1e4) as V3;
        const o: V3 = [p[0] + dir[0] * 4e-4, p[1] + dir[1] * 4e-4, p[2] + dir[2] * 4e-4];
        if (geo.occluded(o, dir, occluders)) continue;
        if (!geo.visiblePatch(p, dir, target, shown, r)) continue;
        return { point: p, clearance: r };
      }
    return null;
  }

  return { compute, readable, geo };
}
