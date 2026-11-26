import type { Part } from "./anatomy";

/**
 * Spatial exploded view: each explosion group (one canonical structure) is pushed away from the
 * centre of the visible scene along the line from that centre to the group's own centre, scaled by
 * its distance. Relative arrangement is preserved — structures that were above, behind or lateral
 * stay above, behind or lateral — which is what makes it different from the inventory grid.
 *
 * Elongated scenes (a whole limb) expand mostly across their long axis so muscles peel away from
 * the bone instead of sliding along it. Offsets are always computed from the ORIGINAL bounds, so
 * moving the slider back and forth can never accumulate error, and amount 0 is exactly assembled.
 */
export function computeSpatialOffsets(
  parts: Part[],
  visible: Iterable<number>,
  groups: Int32Array,
  out: Float32Array,
  spread = 1.1,
): Float32Array {
  out.fill(0);
  const sums = new Map<number, [number, number, number, number]>();
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;
  const members: number[] = [];
  for (const i of visible) {
    const g = groups[i]!;
    if (g < 0) continue;
    members.push(i);
    const b = parts[i]!.bounds;
    const cx = (b[0][0] + b[1][0]) / 2,
      cy = (b[0][1] + b[1][1]) / 2,
      cz = (b[0][2] + b[1][2]) / 2;
    const s = sums.get(g) ?? [0, 0, 0, 0];
    s[0] += cx;
    s[1] += cy;
    s[2] += cz;
    s[3] += 1;
    sums.set(g, s);
    minX = Math.min(minX, b[0][0]);
    minY = Math.min(minY, b[0][1]);
    minZ = Math.min(minZ, b[0][2]);
    maxX = Math.max(maxX, b[1][0]);
    maxY = Math.max(maxY, b[1][1]);
    maxZ = Math.max(maxZ, b[1][2]);
  }
  if (sums.size < 2) return out;
  // Scene centre = mean of group centres (each structure counts once, however many meshes it has).
  let cx = 0,
    cy = 0,
    cz = 0;
  sums.forEach((s) => {
    cx += s[0] / s[3];
    cy += s[1] / s[3];
    cz += s[2] / s[3];
  });
  cx /= sums.size;
  cy /= sums.size;
  cz /= sums.size;
  const ext = [maxX - minX, maxY - minY, maxZ - minZ];
  const sorted = [...ext].sort((a, b) => b - a);
  const weights = [1, 1, 1];
  // Damp the long axis of an elongated scene.
  if (sorted[0]! > 1.8 * sorted[1]!) weights[ext.indexOf(sorted[0]!)] = 0.3;
  const offsets = new Map<number, [number, number, number]>();
  sums.forEach((s, g) => {
    offsets.set(g, [
      (s[0] / s[3] - cx) * weights[0]! * spread,
      (s[1] / s[3] - cy) * weights[1]! * spread,
      (s[2] / s[3] - cz) * weights[2]! * spread,
    ]);
  });
  for (const i of members) {
    const o = offsets.get(groups[i]!)!;
    out[i * 3] = o[0];
    out[i * 3 + 1] = o[1];
    out[i * 3 + 2] = o[2];
  }
  return out;
}
