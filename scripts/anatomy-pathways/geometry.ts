import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { Atlas } from "../../src/features/anatomy-lab/engine/anatomy";

/**
 * Node-side access to the shipped anatomy geometry for authoring checks: vertices, triangles and
 * a ray-occlusion test. Used by the anchor generator and by `npm run test:anatomy-pathways`.
 */

export type V3 = [number, number, number];

export function geometry(atlas: Atlas) {
  const chunks = new Map<number, Buffer>();
  const chunk = (c: number) => {
    let b = chunks.get(c);
    if (!b) {
      b = gunzipSync(readFileSync(`public${atlas.chunks[c]!.gzip}`));
      chunks.set(c, b);
    }
    return b;
  };
  const vcache = new Map<number, Float32Array>();
  const icache = new Map<number, Uint32Array>();
  const verts = (i: number) => {
    let v = vcache.get(i);
    if (!v) {
      const p = atlas.parts[i]!;
      const b = chunk(p.chunk);
      v = new Float32Array(
        b.buffer.slice(b.byteOffset + p.positions, b.byteOffset + p.positions + p.vertexCount * 12),
      );
      vcache.set(i, v);
    }
    return v;
  };
  const tris = (i: number) => {
    let t = icache.get(i);
    if (!t) {
      const p = atlas.parts[i]!;
      const b = chunk(p.chunk);
      t = new Uint32Array(
        b.buffer.slice(b.byteOffset + p.indices, b.byteOffset + p.indices + p.indexCount * 4),
      );
      icache.set(i, t);
    }
    return t;
  };

  const rayBox = (o: V3, d: V3, i: number, pad = 0.002) => {
    const [mn, mx] = atlas.parts[i]!.bounds;
    let t0 = -Infinity,
      t1 = Infinity;
    for (let k = 0; k < 3; k++) {
      const lo = mn[k]! - pad,
        hi = mx[k]! + pad;
      if (Math.abs(d[k]!) < 1e-12) {
        if (o[k]! < lo || o[k]! > hi) return false;
        continue;
      }
      let a = (lo - o[k]!) / d[k]!,
        b = (hi - o[k]!) / d[k]!;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
      if (t0 > t1) return false;
    }
    return t1 > 0;
  };

  /** Nearest triangle hit along a ray: the part index and distance, or null. */
  function firstHit(o: V3, d: V3, parts: number[]): { part: number; t: number } | null {
    let best: { part: number; t: number } | null = null;
    for (const i of parts) {
      if (!rayBox(o, d, i)) continue;
      const t = nearestT(o, d, i, best?.t ?? Infinity);
      if (t !== null && (!best || t < best.t)) best = { part: i, t };
    }
    return best;
  }

  function nearestT(o: V3, d: V3, i: number, limit: number): number | null {
    const v = verts(i),
      t = tris(i);
    let best: number | null = null;
    for (let k = 0; k < t.length; k += 3) {
      const a = t[k]! * 3,
        b = t[k + 1]! * 3,
        c = t[k + 2]! * 3;
      const e1x = v[b]! - v[a]!,
        e1y = v[b + 1]! - v[a + 1]!,
        e1z = v[b + 2]! - v[a + 2]!;
      const e2x = v[c]! - v[a]!,
        e2y = v[c + 1]! - v[a + 1]!,
        e2z = v[c + 2]! - v[a + 2]!;
      const px = d[1] * e2z - d[2] * e2y,
        py = d[2] * e2x - d[0] * e2z,
        pz = d[0] * e2y - d[1] * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-14) continue;
      const inv = 1 / det;
      const tx = o[0] - v[a]!,
        ty = o[1] - v[a + 1]!,
        tz = o[2] - v[a + 2]!;
      const u = (tx * px + ty * py + tz * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y,
        qy = tz * e1x - tx * e1z,
        qz = tx * e1y - ty * e1x;
      const w = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
      if (w < 0 || u + w > 1) continue;
      const dist = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (dist > 1e-5 && dist < (best ?? limit)) best = dist;
    }
    return best;
  }

  /** Does a ray from `o` along `d` hit any triangle of `parts` (beyond a small epsilon)? */
  function occluded(o: V3, d: V3, parts: number[]): boolean {
    for (const i of parts) {
      if (!rayBox(o, d, i)) continue;
      const v = verts(i),
        t = tris(i);
      for (let k = 0; k < t.length; k += 3) {
        const a = t[k]! * 3,
          b = t[k + 1]! * 3,
          c = t[k + 2]! * 3;
        const e1x = v[b]! - v[a]!,
          e1y = v[b + 1]! - v[a + 1]!,
          e1z = v[b + 2]! - v[a + 2]!;
        const e2x = v[c]! - v[a]!,
          e2y = v[c + 1]! - v[a + 1]!,
          e2z = v[c + 2]! - v[a + 2]!;
        const px = d[1] * e2z - d[2] * e2y,
          py = d[2] * e2x - d[0] * e2z,
          pz = d[0] * e2y - d[1] * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-14) continue;
        const inv = 1 / det;
        const tx = o[0] - v[a]!,
          ty = o[1] - v[a + 1]!,
          tz = o[2] - v[a + 2]!;
        const u = (tx * px + ty * py + tz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y,
          qy = tz * e1x - tx * e1z,
          qz = tx * e1y - ty * e1x;
        const w = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
        if (w < 0 || u + w > 1) continue;
        const dist = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (dist > 1e-5) return true;
      }
    }
    return false;
  }

  /**
   * Can a marker centred on `p` be read as `target` from direction `dir`? The front-most shown
   * mesh at the centre must be `target`; at 8 points on a disc of `radius` (metres) around it the
   * front-most hit may be the target, empty background, or something clearly BEHIND the target —
   * never a different structure beside it or in front of it.
   */
  function visiblePatch(p: V3, dir: V3, target: Set<number>, shown: number[], radius: number) {
    const up: V3 = Math.abs(dir[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
    const ax = normaliseV([
      up[1] * dir[2] - up[2] * dir[1],
      up[2] * dir[0] - up[0] * dir[2],
      up[0] * dir[1] - up[1] * dir[0],
    ]);
    const ay: V3 = [
      dir[1] * ax[2] - dir[2] * ax[1],
      dir[2] * ax[0] - dir[0] * ax[2],
      dir[0] * ax[1] - dir[1] * ax[0],
    ];
    const back: V3 = [-dir[0], -dir[1], -dir[2]];
    const from = (sx: number, sy: number): V3 => [
      p[0] + (ax[0] * sx + ay[0] * sy) * radius + dir[0],
      p[1] + (ax[1] * sx + ay[1] * sy) * radius + dir[1],
      p[2] + (ax[2] * sx + ay[2] * sy) * radius + dir[2],
    ];
    const centre = firstHit(from(0, 0), back, shown);
    if (!centre || !target.has(centre.part)) return false;
    // Two rings of 12 samples (at the radius and half of it), so a thin nerve or vessel passing
    // through the marker cannot slip between samples.
    for (const ring of [1, 0.5])
      for (let k = 0; k < 12; k++) {
        const ang = (k * Math.PI) / 6 + (ring === 0.5 ? Math.PI / 12 : 0);
        const hit = firstHit(from(Math.cos(ang) * ring, Math.sin(ang) * ring), back, shown);
        if (!hit || target.has(hit.part)) continue;
        if (hit.t < centre.t + 0.002) return false;
      }
    return true;
  }

  return { verts, tris, occluded, firstHit, visiblePatch };
}

function normaliseV(v: readonly number[]): V3 {
  const l = Math.hypot(v[0]!, v[1]!, v[2]!) || 1;
  return [v[0]! / l, v[1]! / l, v[2]! / l];
}

export const normalise = (v: readonly number[]): V3 => {
  const l = Math.hypot(v[0]!, v[1]!, v[2]!) || 1;
  return [v[0]! / l, v[1]! / l, v[2]! / l];
};
