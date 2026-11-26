import {
  SYSTEMS,
  type Atlas,
  type Concept,
  type Part,
  type SupplementInfo,
  type SystemId,
} from "../engine/anatomy";
import {
  buildRegionIndex,
  measureLandmarks,
  REGION_TREE,
  regionPath,
  RULE_CONCEPTS,
  walkRegions,
  type Landmarks,
  type PartFeatures,
  type RegionIndex,
  type Side,
} from "./regions";
import {
  inferStructureType,
  SYSTEM_CORRECTIONS,
  STRUCTURE_TYPE_LABELS,
  type StructureType,
} from "./structure-types";

/**
 * The anatomical catalogue: canonical structures built from the verified BodyParts3D manifest.
 *
 * Canonical identifiers reuse the dataset's FMA concept ids (e.g. "FMA70249"), which are stable,
 * independent of display names and of renderer indices. Educational records that have no geometry
 * in this dataset use a "medley:" id instead — no FMA identifier is ever invented.
 *
 *  - kind "structure": a concept with its own meshes (part.conceptId === id).
 *  - kind "group":     a concept with no meshes of its own; it groups other structures (an organ
 *                      such as the heart, a bilateral pair such as "femoral artery", or a class
 *                      such as "muscle of thigh"). Built lazily — there are ~1,800 of them.
 *  - kind "reference": content-only (registered by the content layer), no 3D representation.
 */

export type StructureKind = "structure" | "group" | "reference";
export type Laterality = "left" | "right" | "midline" | "bilateral";

export interface Structure {
  id: string;
  name: string;
  kind: StructureKind;
  type: StructureType;
  systems: SystemId[];
  /** Most specific navigation regions containing this structure's meshes. */
  regionIds: string[];
  laterality?: Laterality;
  /** The source name gives a side that disagrees with the mesh position; side is not shown. */
  lateralityConflict?: boolean;
  /** The side-less concept for a lateral structure ("right femoral artery" → "femoral artery"). */
  bilateralId?: string;
  /** The mirrored structure on the other side. */
  counterpartId?: string;
  fmaId?: string;
  /** BodyParts3D mesh identifiers (FJ…). */
  meshIds: string[];
  /** Renderer part indices (own meshes, or every element for a group). */
  parts: number[];
  /** Groups: the structures they contain. Structures: other structures the source groups with it. */
  memberIds: string[];
  aliases: string[];
}

export interface Catalog {
  version: string;
  parts: Part[];
  features: PartFeatures[];
  landmarks: Landmarks;
  partIndex: Map<string, number>;
  /** Canonical structure id for each part (its own concept). */
  partStructure: string[];
  /** Materialised structures. Use `getStructure` — groups are added on first access. */
  structures: Map<string, Structure>;
  /** Group concepts not yet materialised. */
  groupConcepts: Map<string, Concept>;
  /** Lower-case concept name → canonical id. */
  byName: Map<string, string>;
  regions: RegionIndex;
  systemParts: Map<SystemId, number[]>;
  corrections: { name: string; from: SystemId; to: SystemId; reason: string }[];
  /** Separately licensed geometry merged into the atlas (e.g. Z-Anatomy nerves). */
  supplements: SupplementInfo[];
}

const SIDE_WORD = /\b(right|left)\b/;
const HEART_SIDES =
  /atri(um|al)|ventric|coronary|cusp|leaflet|papillary|auricle|cardiac|conus|interventricular|marginal branch/;
export const stripSide = (s: string) =>
  s
    .replace(/\b(right|left) /g, "")
    .replace(/ (right|left)\b/g, "")
    .trim();
const swapSide = (s: string) =>
  s.replace(/\b(right|left)\b/g, (w) => (w === "right" ? "left" : "right"));
export const sentenceCase = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/** Whole organs whose FMA group should read as an organ rather than its members' majority type. */
const ORGAN_GROUPS = new Set([
  "heart",
  "brain",
  "liver",
  "kidney",
  "lung",
  "stomach",
  "spleen",
  "pancreas",
  "eyeball",
  "thymus",
]);

export function centreOf(p: Part): [number, number, number] {
  return [
    (p.bounds[0][0] + p.bounds[1][0]) / 2,
    (p.bounds[0][1] + p.bounds[1][1]) / 2,
    (p.bounds[0][2] + p.bounds[1][2]) / 2,
  ];
}

export function buildCatalog(atlas: Atlas): Catalog {
  const corrections: Catalog["corrections"] = [];
  const parts: Part[] = atlas.parts.map((p) => {
    const fix = SYSTEM_CORRECTIONS.find((c) => c.from === p.system && c.match.test(p.name));
    if (!fix) return p;
    corrections.push({ name: p.name, from: p.system, to: fix.to, reason: fix.reason });
    return { ...p, system: fix.to };
  });
  const partIndex = new Map(parts.map((p, i) => [p.id, i]));

  // Which of the FMA groupings used by the region rules include each part (FMA is-a / part-of
  // closure shipped in the manifest).
  const memberOf: Set<string>[] = parts.map(() => new Set());
  const byName = new Map<string, string>();
  const conceptById = new Map<string, Concept>();
  for (const c of atlas.concepts) {
    const lower = c.name.toLowerCase();
    conceptById.set(c.id, c);
    if (!byName.has(lower)) byName.set(lower, c.id);
    if (!RULE_CONCEPTS.has(lower)) continue;
    for (const e of c.elements) {
      const i = partIndex.get(e);
      if (i !== undefined) memberOf[i]!.add(lower);
    }
  }

  const features: PartFeatures[] = parts.map((p, i) => {
    const [cx, cy, cz] = centreOf(p);
    const name = p.name.toLowerCase();
    return {
      index: i,
      name,
      base: stripSide(name),
      system: p.system,
      cx,
      cy,
      cz,
      minY: p.bounds[0][1],
      maxY: p.bounds[1][1],
      side: cx < -0.02 ? "right" : cx > 0.02 ? "left" : "midline",
      concepts: memberOf[i]!,
    };
  });
  const landmarks = measureLandmarks(features);
  const regions = buildRegionIndex(features, landmarks);

  const ownParts = new Map<string, number[]>();
  parts.forEach((p, i) => {
    const list = ownParts.get(p.conceptId);
    if (list) list.push(i);
    else ownParts.set(p.conceptId, [i]);
  });
  const partStructure = parts.map((p) => p.conceptId);

  const structures = new Map<string, Structure>();
  const groupConcepts = new Map<string, Concept>();
  for (const c of atlas.concepts) {
    const own = ownParts.get(c.id);
    if (!own) {
      groupConcepts.set(c.id, c);
      continue;
    }
    const first = parts[own[0]!]!;
    const sameName = own.every((i) => parts[i]!.name === first.name);
    const includes = new Set<string>();
    if (c.elements.length > own.length)
      for (const e of c.elements) {
        const i = partIndex.get(e);
        if (i !== undefined && parts[i]!.conceptId !== c.id) includes.add(partStructure[i]!);
      }
    structures.set(c.id, {
      id: c.id,
      name: sameName ? sentenceCase(first.name) : sentenceCase(c.name),
      kind: "structure",
      type: inferStructureType(first.name, first.system),
      systems: [...new Set(own.map((i) => parts[i]!.system))],
      regionIds: mostSpecific(regions, own),
      ...(c.id.startsWith("FMA") ? { fmaId: c.id } : {}),
      meshIds: own.map((i) => parts[i]!.id),
      parts: own,
      memberIds: [...includes],
      aliases: [],
    });
  }

  // Laterality, bilateral parents and mirrored counterparts (structures only).
  const centre = (list: number[]) => {
    let x = 0,
      y = 0,
      z = 0;
    for (const i of list) {
      const f = features[i]!;
      x += f.cx;
      y += f.cy;
      z += f.cz;
    }
    const n = Math.max(1, list.length);
    return [x / n, y / n, z / n] as const;
  };
  for (const s of structures.values()) {
    const lower = conceptById.get(s.id)!.name.toLowerCase();
    const word = lower.match(SIDE_WORD)?.[1] as Side | undefined;
    // "Right"/"left" inside the heart (right atrium, left coronary artery) names the heart's own
    // sides, not the body's, so heart components get no body-side label at all.
    if (HEART_SIDES.test(lower)) continue;
    if (word) {
      const counterId = byName.get(swapSide(lower));
      const counter = counterId ? structures.get(counterId) : undefined;
      if (counter) {
        const [ax, ay, az] = centre(s.parts);
        const [bx, by, bz] = centre(counter.parts);
        // Paired structures sit on opposite sides of the midline at mirrored positions.
        const mirrored =
          Math.sign(ax) !== Math.sign(bx) &&
          Math.min(Math.abs(ax), Math.abs(bx)) > 0.008 &&
          Math.abs(ax + bx) < 0.03 &&
          Math.abs(ay - by) < 0.04 &&
          Math.abs(az - bz) < 0.04;
        // Supplementary meshes carry an explicit side in their source (".r"/".l", verified against
        // position at build time), so asymmetric pairs such as the vagus nerves keep their side.
        const explicitSide = s.parts.every((i) => parts[i]!.source);
        if (mirrored || explicitSide) {
          s.counterpartId = counter.id;
          const positional: Side = ax < 0 ? "right" : "left";
          const tolerance = explicitSide ? 0.03 : 0.01;
          if (Math.abs(ax) > tolerance && positional !== word) s.lateralityConflict = true;
          else s.laterality = word;
        }
      }
      const parentId = byName.get(stripSide(lower));
      const parent = parentId ? groupConcepts.get(parentId) : undefined;
      if (parent && s.meshIds.every((m) => parent.elements.includes(m))) s.bilateralId = parent.id;
    } else {
      let minX = Infinity,
        maxX = -Infinity;
      for (const i of s.parts) {
        minX = Math.min(minX, parts[i]!.bounds[0][0]);
        maxX = Math.max(maxX, parts[i]!.bounds[1][0]);
      }
      if (minX < -0.005 && maxX > 0.005 && Math.abs(centre(s.parts)[0]) < 0.02)
        s.laterality = "midline";
    }
  }

  const systemParts = new Map<SystemId, number[]>();
  for (const s of SYSTEMS) systemParts.set(s.id, []);
  parts.forEach((p, i) => systemParts.get(p.system)?.push(i));

  return {
    version: atlas.version,
    parts,
    features,
    landmarks,
    partIndex,
    partStructure,
    structures,
    groupConcepts,
    byName,
    regions,
    systemParts,
    corrections,
    supplements: atlas.supplements ?? [],
  };
}

/**
 * Reviewed corrections to source groupings that would otherwise mislead students. Only elements
 * whose source name matches `keep` are used for the group.
 */
export const GROUP_FIXES: Record<string, { keep: RegExp; reason: string }> = {
  FMA7235: {
    keep: /mitral/i,
    reason: 'The source "mitral valve" grouping also lists two cusps of the aortic valve.',
  },
};

/** Look up a canonical structure, materialising FMA group concepts on first access. */
export function getStructure(catalog: Catalog, id: string): Structure | undefined {
  const existing = catalog.structures.get(id);
  if (existing) return existing;
  const c = catalog.groupConcepts.get(id);
  if (!c) return undefined;
  const elements: number[] = [];
  const fix = GROUP_FIXES[id];
  for (const e of c.elements) {
    const i = catalog.partIndex.get(e);
    if (i !== undefined && (!fix || fix.keep.test(catalog.parts[i]!.name))) elements.push(i);
  }
  if (elements.length === 0) return undefined;
  const memberIds = [...new Set(elements.map((i) => catalog.partStructure[i]!))];
  const members = memberIds.map((m) => catalog.structures.get(m));
  const lower = c.name.toLowerCase();
  const sides = new Set(members.map((m) => m?.laterality));
  const laterality: Laterality | undefined =
    sides.has("left") && sides.has("right")
      ? "bilateral"
      : sides.size === 1 && (sides.has("left") || sides.has("right"))
        ? ([...sides][0] as Laterality)
        : undefined;
  const s: Structure = {
    id: c.id,
    name: sentenceCase(c.name),
    kind: "group",
    type: ORGAN_GROUPS.has(lower) ? "organ" : majority(members.map((m) => m?.type ?? "other")),
    systems: [...new Set(elements.map((i) => catalog.parts[i]!.system))],
    regionIds:
      elements.length <= 60
        ? mostSpecific(catalog.regions, elements)
        : topLevel(catalog.regions, elements),
    ...(laterality ? { laterality } : {}),
    ...(c.id.startsWith("FMA") ? { fmaId: c.id } : {}),
    meshIds: elements.map((i) => catalog.parts[i]!.id),
    parts: elements,
    memberIds,
    aliases: [],
  };
  catalog.structures.set(id, s);
  return s;
}

/**
 * Register a content-only structure. With `componentIds`, it is shown in 3D through those modelled
 * structures (a joint through its bones) — never through an invented mesh mapping.
 */
export function registerReference(
  catalog: Catalog,
  ref: { id: string; name: string; type: StructureType; regionIds: string[]; systems: SystemId[] },
  componentIds: string[] = [],
) {
  if (catalog.structures.has(ref.id)) return;
  const parts = new Set<number>();
  for (const c of componentIds) for (const i of getStructure(catalog, c)?.parts ?? []) parts.add(i);
  const list = [...parts].sort((a, b) => a - b);
  catalog.structures.set(ref.id, {
    ...ref,
    kind: "reference",
    meshIds: list.map((i) => catalog.parts[i]!.id),
    parts: list,
    memberIds: componentIds,
    aliases: [],
  });
}

function majority(types: StructureType[]): StructureType {
  const counts = new Map<StructureType, number>();
  for (const t of types) counts.set(t, (counts.get(t) ?? 0) + 1);
  let best: StructureType = "other",
    n = 0;
  counts.forEach((c, t) => {
    if (c > n) {
      best = t;
      n = c;
    }
  });
  return best;
}

function mostSpecific(regions: RegionIndex, parts: number[]): string[] {
  const all = new Set<string>();
  for (const i of parts) for (const r of regions.partRegions[i] ?? []) all.add(r);
  if (all.size < 2) return [...all];
  const order = regionOrder();
  return [...all].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
}

function topLevel(regions: RegionIndex, parts: number[]): string[] {
  const all = new Set<string>();
  for (const i of parts)
    for (const r of regions.partRegionsAll[i] ?? []) if (!regions.parent.get(r)) all.add(r);
  return [...all];
}

let orderCache: Map<string, number> | null = null;
function regionOrder() {
  if (orderCache) return orderCache;
  const m = new Map<string, number>();
  let n = 0;
  walkRegions(REGION_TREE, (r) => m.set(r.id, n++));
  orderCache = m;
  return m;
}

/** The region used to describe where a structure is (deepest, then first in tree order). */
export function primaryRegionOf(catalog: Catalog, s: Structure): string | undefined {
  let best: string | undefined,
    depth = -1;
  for (const r of s.regionIds) {
    const d = regionPath(catalog.regions.parent, r).length;
    if (d > depth) {
      best = r;
      depth = d;
    }
  }
  return best;
}

/** "Artery · Lower limb · Thigh" — the context line used by search results and headers. */
export function contextLine(catalog: Catalog, s: Structure): string {
  const bits = [STRUCTURE_TYPE_LABELS[s.type]];
  const r = primaryRegionOf(catalog, s);
  if (r) {
    const path = regionPath(catalog.regions.parent, r).slice(0, 2);
    for (const id of path) bits.push(catalog.regions.nodes.get(id)!.name);
  }
  return bits.join(" · ");
}

/** Structures (canonical ids) whose meshes are among `parts`. */
export function structuresInParts(catalog: Catalog, parts: Iterable<number>): string[] {
  const out = new Set<string>();
  for (const i of parts) out.add(catalog.partStructure[i]!);
  return [...out];
}

/**
 * Resolve a canonical id to the same-side structure when the request is side-less: following a
 * relationship from the right femoral artery to "external iliac artery" should land on the right
 * external iliac artery, not on both.
 */
export function resolveSameSide(
  catalog: Catalog,
  id: string,
  side: Laterality | undefined,
): string {
  const s = getStructure(catalog, id);
  if (!s || s.kind !== "group" || (side !== "left" && side !== "right")) return id;
  const match = s.memberIds.find((m) => catalog.structures.get(m)?.laterality === side);
  return match ?? id;
}

/** Parts for a region scene, optionally limited to one side for limb regions. */
export function regionParts(catalog: Catalog, regionId: string, side: Side | "both"): number[] {
  const parts = catalog.regions.parts.get(regionId) ?? [];
  if (side === "both") return parts;
  return parts.filter((i) => {
    const f = catalog.features[i]!;
    return f.side === side || f.side === "midline";
  });
}
