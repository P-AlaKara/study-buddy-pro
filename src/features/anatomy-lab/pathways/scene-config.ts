import { getStructure, type Catalog } from "../catalog/catalog";
import type { LabelSpec } from "../engine/viewer-types";
import type { SceneDef, WorkspaceConfiguration } from "../state/workspace";
import { anchorFor, RIGHT_LANDMARKS } from "./content/anchors";
import type { ModuleDef, SceneConfig } from "./schema";

/**
 * Renderer adapter for guided lessons (pure). A module's structures are loaded ONCE as a lesson
 * scene; each step only changes visibility, opacity, highlights, labels and the camera through the
 * existing workspace reducer — no model reloads between steps, and no second renderer.
 */

type Side = "left" | "right";

/** Meshes of a canonical structure on one side (bilateral groups are limited to that side). */
export function sideParts(catalog: Catalog, id: string, side: Side): number[] {
  const s = getStructure(catalog, id);
  if (!s) return [];
  if (s.kind === "structure") return s.parts;
  const on = s.parts.filter((i) => {
    const f = catalog.features[i]!.side;
    return f === side || f === "midline";
  });
  return on.length ? on : s.parts;
}

/** Own (mesh-owning) structure ids that make up a canonical id on one side. */
export function sideStructures(catalog: Catalog, id: string, side: Side): string[] {
  return [...new Set(sideParts(catalog, id, side).map((i) => catalog.partStructure[i]!))];
}

export function lessonScene(catalog: Catalog, m: ModuleDef): SceneDef {
  const parts = new Set<number>();
  for (const id of m.sceneStructures) for (const i of sideParts(catalog, id, m.side)) parts.add(i);
  return {
    id: `lesson:${m.id}:${m.side}`,
    kind: "lesson",
    label: m.title,
    side: m.side,
    parts: [...parts].sort((a, b) => a - b),
    view: "anterior",
  };
}

/** Workspace configuration for a step's scene (applied with the reducer's "configure" action). */
export function configureScene(
  catalog: Catalog,
  m: ModuleDef,
  sc: Pick<SceneConfig, "show" | "opacity" | "highlight">,
  extra: { show?: string[]; highlights?: Record<string, 1 | 2> } = {},
): WorkspaceConfiguration {
  const visibility: Record<string, boolean> = {};
  for (const id of m.sceneStructures)
    for (const own of sideStructures(catalog, id, m.side)) visibility[own] = false;
  for (const id of [...sc.show, ...(extra.show ?? [])])
    for (const own of sideStructures(catalog, id, m.side)) visibility[own] = true;
  const structureOpacity: Record<string, number> = {};
  for (const [id, value] of Object.entries(sc.opacity ?? {}))
    for (const own of sideStructures(catalog, id, m.side)) structureOpacity[own] = value;
  const highlights: Record<string, 1 | 2> = {};
  for (const h of sc.highlight ?? []) highlights[h.id] = h.tone === "primary" ? 1 : 2;
  Object.assign(highlights, extra.highlights ?? {});
  return { visibility, structureOpacity, highlights, selectedId: null };
}

/** Parts to frame for a camera stop (defaults to everything shown). */
export function cameraParts(catalog: Catalog, m: ModuleDef, sc: SceneConfig): number[] {
  const ids = sc.camera.focus?.length ? sc.camera.focus : sc.show;
  return ids.flatMap((id) => sideParts(catalog, id, m.side));
}

export function displayName(catalog: Catalog, id: string): string {
  return getStructure(catalog, id)?.name ?? id;
}

/** The visible anchor for a structure in a view (falls back to the generic structure anchor). */
export function viewAnchor(m: ModuleDef, viewKey: string | undefined, id: string) {
  return (viewKey ? m.viewAnchors[viewKey]?.[id] : undefined) ?? anchorFor(id, m.side);
}

/** Lesson labels for a scene (only used when the view policy allows guided labels). */
export function guidedLabelSpecs(
  catalog: Catalog,
  m: ModuleDef,
  sc: SceneConfig,
  viewKey?: string,
): LabelSpec[] {
  return (sc.guidedLabels ?? []).map((l, k) => {
    const lm = l.landmark && m.side === "right" ? RIGHT_LANDMARKS[l.landmark] : undefined;
    const at = lm ? lm.point : viewAnchor(m, viewKey, l.id);
    return {
      key: `guided:${k}:${l.id}:${l.landmark ?? ""}`,
      text: l.text ?? lm?.label ?? displayName(catalog, l.id),
      parts: sideParts(catalog, l.id, m.side),
      tone: "guided",
      ...(at ? { at: [...at] as [number, number, number] } : {}),
    };
  });
}

/** Numbered markers on verified anchor points (no names: used where names would answer). */
export function markerSpecs(
  catalog: Catalog,
  m: ModuleDef,
  ids: string[],
  viewKey?: string,
): LabelSpec[] {
  return ids.map((id, k) => {
    const at = viewAnchor(m, viewKey, id);
    return {
      key: `marker:${k}`,
      text: String(k + 1),
      parts: sideParts(catalog, id, m.side),
      tone: "marker",
      ariaLabel: `Marker ${k + 1}`,
      ...(at ? { at: [...at] as [number, number, number] } : {}),
    };
  });
}

/** A renderer pick (part index) resolved to its canonical own structure id. */
export function pickedStructure(catalog: Catalog, part: number): string | null {
  return catalog.partStructure[part] ?? null;
}

/**
 * Does a picked structure belong to a target? Works for multi-mesh structures, bilateral groups,
 * side-specific ids and content records shown through their components.
 */
export function matchesStructure(catalog: Catalog, side: Side) {
  return (picked: string, target: string): boolean => {
    if (picked === target) return true;
    const targetParts = new Set(sideParts(catalog, target, side));
    const pickedParts = sideParts(catalog, picked, side);
    return pickedParts.length > 0 && pickedParts.every((i) => targetParts.has(i));
  };
}

/** Which geometry chunks a module needs (for prefetch lists, verified by tests). */
export function moduleChunks(
  catalog: Catalog,
  m: ModuleDef,
  chunkUrls: (string | undefined)[],
): string[] {
  const set = new Set<string>();
  for (const i of lessonScene(catalog, m).parts) {
    const url = chunkUrls[catalog.parts[i]!.chunk];
    if (url) set.add(url);
  }
  return [...set].sort();
}
