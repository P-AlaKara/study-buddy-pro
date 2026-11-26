import { SYSTEMS, type SystemId } from "../engine/anatomy";
import type { ViewPreset } from "../engine/viewer-types";
import { getStructure, primaryRegionOf, regionParts, type Catalog } from "../catalog/catalog";
import { isLateralRegion, regionPath, type Side, type SideFilter } from "../catalog/regions";
import type { SceneDef } from "./workspace";

/** Breadcrumb labels for a scene ("Lower limb", "Thigh"). */
export function sceneCrumbs(catalog: Catalog, scene: SceneDef | null): string[] {
  if (!scene) return [];
  if (scene.kind === "region" && scene.regionId) {
    const names = regionPath(catalog.regions.parent, scene.regionId).map(
      (id) => catalog.regions.nodes.get(id)!.name,
    );
    if (scene.side && scene.side !== "both") names[0] = `${names[0]} (${scene.side})`;
    return names;
  }
  return [scene.label];
}

export function regionScene(catalog: Catalog, regionId: string, side: SideFilter): SceneDef {
  const node = catalog.regions.nodes.get(regionId)!;
  const lateral = isLateralRegion(catalog.regions, regionId);
  const effective: SideFilter = lateral ? side : "both";
  const path = regionPath(catalog.regions.parent, regionId);
  const inherited = [...path]
    .reverse()
    .map((id) => catalog.regions.nodes.get(id)?.view)
    .find(Boolean);
  const view: ViewPreset = inherited ?? "anterior";
  return {
    id: `region:${regionId}:${effective}`,
    kind: "region",
    label: node.name + (lateral && effective !== "both" ? ` (${effective})` : ""),
    regionId,
    side: effective,
    parts: regionParts(catalog, regionId, effective === "both" ? "both" : effective),
    view,
  };
}

export function systemScene(catalog: Catalog, systemId: SystemId): SceneDef {
  const sys = SYSTEMS.find((s) => s.id === systemId)!;
  return {
    id: `system:${systemId}`,
    kind: "system",
    label: sys.name,
    systemId,
    parts: catalog.systemParts.get(systemId) ?? [],
    view: "anterior",
  };
}

export function structureScene(catalog: Catalog, id: string): SceneDef | null {
  const s = getStructure(catalog, id);
  if (!s || s.parts.length === 0) return null;
  return {
    id: `structure:${id}`,
    kind: "structure",
    label: s.name,
    structureId: id,
    parts: s.parts,
    view: "oblique",
  };
}

/**
 * The scene to open when a structure is chosen with no scene loaded: its most specific region
 * (on the structure's own side for limbs), so it is seen in context — or the structure alone.
 */
export function sceneForStructure(catalog: Catalog, id: string): SceneDef | null {
  const s = getStructure(catalog, id);
  if (!s) return null;
  const region = primaryRegionOf(catalog, s);
  if (region) {
    const side: Side | "both" =
      s.laterality === "left" || s.laterality === "right" ? s.laterality : "right";
    const scene = regionScene(catalog, region, side);
    // Very large regions are a poor context for a single small structure; use the parent region
    // only if the structure is actually in it.
    if (scene.parts.length > 0 && s.parts.some((i) => scene.parts.includes(i))) return scene;
    if (s.parts.length === 0) return scene;
  }
  return structureScene(catalog, id);
}

/** Organs offered as quick starts in the Systems tab (only those present in the dataset). */
export const QUICK_ORGANS: { label: string; id: string }[] = [
  { label: "Heart", id: "FMA7088" },
  { label: "Brain", id: "FMA50801" },
  { label: "Liver", id: "FMA7197" },
  { label: "Kidneys", id: "FMA7203" },
  { label: "Stomach", id: "FMA7148" },
  { label: "Pancreas", id: "FMA7198" },
  { label: "Spleen", id: "FMA7196" },
  { label: "Right eyeball", id: "FMA12514" },
  { label: "Skull", id: "FMA46565" },
];

/** Lungs are only represented by their bronchial trees, so they open as a region scene. */
export const QUICK_REGIONS: { label: string; regionId: string }[] = [
  { label: "Lungs and airways", regionId: "th-lungs" },
];
