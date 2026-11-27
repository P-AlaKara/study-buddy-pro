import type { SystemId } from "../engine/anatomy";
import type { ExploreMode, HighlightTone, PartRender, ViewPreset } from "../engine/viewer-types";
import { getStructure, type Catalog } from "../catalog/catalog";
import type { SideFilter } from "../catalog/regions";
import { normalise } from "../catalog/search";

/**
 * Free Anatomy Exploration workspace state — the single source of truth shared by the scene
 * tree, the information panel and the viewer. Pure functions only (no React, no Three.js), so
 * the same transitions can later be driven by guided pathways and are unit tested.
 *
 * Deliberately NOT persisted: no visit history, time-on-task, mastery or progress is recorded.
 * The live camera is owned by the viewer (and snapshotted through its handle) so camera motion
 * never re-renders React.
 */

export interface SceneDef {
  /**
   * Stable key, e.g. "region:ll-thigh:right", "system:muscular", "structure:FMA7088",
   * "lesson:femoral-triangle:right".
   */
  id: string;
  kind: "region" | "system" | "structure" | "lesson";
  label: string;
  regionId?: string;
  side?: SideFilter;
  systemId?: SystemId;
  structureId?: string;
  parts: number[];
  view: ViewPreset;
}

export interface Isolation {
  kind: "structure" | "group";
  key: string;
  label: string;
  /** Frozen at the moment of isolation so clicking between isolated parts never hides others. */
  parts: number[];
}

export interface WorkspaceState {
  scene: SceneDef | null;
  /** Structures added to the scene from search or related-anatomy navigation. */
  extraParts: number[];
  selectedId: string | null;
  /** Previously selected structures for "Back" (session only). */
  history: string[];
  /** Structure highlighted alongside the selection by "Show relationship". */
  relatedId: string | null;
  hiddenGroups: SystemId[];
  /** Structure-level visibility overrides: false = hidden, true = shown even if its group is hidden. */
  visibility: Record<string, boolean>;
  groupOpacity: Partial<Record<SystemId, number>>;
  structureOpacity: Record<string, number>;
  isolation: Isolation | null;
  mode: ExploreMode;
  /** Spatial explosion amount, 0–1. */
  explode: number;
  labels: boolean;
  inventory: { query: string; group: SystemId | "all" };
  /**
   * Extra highlights set by a guided lesson (structure id → tone), applied beneath the selection
   * and related highlights. Free exploration never sets them.
   */
  highlights: Record<string, Exclude<HighlightTone, 0>>;
}

/**
 * A complete visual configuration applied by guided lessons on top of an already-loaded scene,
 * so moving between lesson steps never reloads geometry.
 */
export interface WorkspaceConfiguration {
  visibility: Record<string, boolean>;
  structureOpacity: Record<string, number>;
  highlights: Record<string, Exclude<HighlightTone, 0>>;
  selectedId: string | null;
}

export const INITIAL_WORKSPACE: WorkspaceState = {
  scene: null,
  extraParts: [],
  selectedId: null,
  history: [],
  relatedId: null,
  hiddenGroups: [],
  visibility: {},
  groupOpacity: {},
  structureOpacity: {},
  isolation: null,
  mode: "assembled",
  explode: 0.5,
  labels: true,
  inventory: { query: "", group: "all" },
  highlights: {},
};

/** Default opacity per group: the body surface stays a faint outline, as before. */
export const DEFAULT_GROUP_OPACITY: Partial<Record<SystemId, number>> = { integumentary: 0.15 };

export type WorkspaceAction =
  | { type: "loadScene"; scene: SceneDef; keepSelection?: boolean }
  | { type: "closeScene" }
  | { type: "select"; id: string | null; pushHistory?: boolean }
  | { type: "back" }
  | { type: "showRelationship"; id: string | null }
  | { type: "setGroupHidden"; group: SystemId; hidden: boolean }
  | { type: "setStructureHidden"; id: string; hidden: boolean }
  | { type: "setStructuresHidden"; ids: string[]; hidden: boolean }
  | { type: "showAll" }
  | { type: "setGroupOpacity"; group: SystemId; value: number }
  | { type: "setStructureOpacity"; id: string; value: number | null }
  | { type: "resetOpacity" }
  | { type: "isolateStructure"; id: string }
  | { type: "isolateGroup"; group: SystemId; label: string }
  | { type: "exitIsolation" }
  | { type: "setMode"; mode: ExploreMode }
  | { type: "setExplode"; value: number }
  | { type: "setLabels"; on: boolean }
  | { type: "setInventoryFilter"; query?: string; group?: SystemId | "all" }
  | { type: "resetScene" }
  /** Guided lessons: replace visibility, opacity, highlights and selection in one step. */
  | { type: "configure"; config: WorkspaceConfiguration }
  | { type: "setHighlights"; highlights: Record<string, Exclude<HighlightTone, 0>> }
  /** Restore an earlier snapshot exactly (e.g. "Return to lesson" after free exploration). */
  | { type: "restore"; state: WorkspaceState };

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function scenePartSet(state: WorkspaceState): Set<number> {
  const set = new Set(state.scene?.parts ?? []);
  for (const i of state.extraParts) set.add(i);
  return set;
}

/** Group (scene-tree layer) of a structure: the system of its first mesh. */
export function groupOf(catalog: Catalog, id: string): SystemId | undefined {
  const s = getStructure(catalog, id);
  const first = s?.parts[0];
  return first === undefined ? s?.systems[0] : catalog.parts[first]!.system;
}

export function isGroupHidden(state: WorkspaceState, group: SystemId) {
  return state.hiddenGroups.includes(group);
}

/** Effective visibility of a structure (ignoring isolation). */
export function isStructureVisible(catalog: Catalog, state: WorkspaceState, id: string) {
  const override = state.visibility[id];
  if (override !== undefined) return override;
  const g = groupOf(catalog, id);
  return g ? !isGroupHidden(state, g) : true;
}

export function groupOpacityOf(state: WorkspaceState, group: SystemId) {
  return state.groupOpacity[group] ?? DEFAULT_GROUP_OPACITY[group] ?? 1;
}

/** Effective opacity: an individual override wins over its group's setting. */
export function structureOpacityOf(catalog: Catalog, state: WorkspaceState, id: string) {
  const own = state.structureOpacity[id];
  if (own !== undefined) return own;
  const g = groupOf(catalog, id);
  return g ? groupOpacityOf(state, g) : 1;
}

/**
 * The meshes a structure contributes in the current context. In a one-sided limb scene, a
 * bilateral group or a component-based record (e.g. the femoral triangle) is limited to the
 * scene's side, so choosing it never pulls the opposite limb into view.
 */
export function contextParts(catalog: Catalog, state: WorkspaceState, id: string): number[] {
  const s = getStructure(catalog, id);
  if (!s) return [];
  const side = state.scene?.side;
  if ((side !== "left" && side !== "right") || s.kind === "structure") return s.parts;
  const onSide = s.parts.filter((i) => {
    const f = catalog.features[i]!.side;
    return f === side || f === "midline";
  });
  return onSide.length ? onSide : s.parts;
}

/**
 * The canonical structures that make up a selection in the current context: the structure itself,
 * or — for a group or component-based record — each modelled structure it contains.
 */
export function selectionStructures(catalog: Catalog, state: WorkspaceState, id: string): string[] {
  const s = getStructure(catalog, id);
  if (!s) return [];
  if (s.kind === "structure") return [id];
  return [...new Set(contextParts(catalog, state, id).map((i) => catalog.partStructure[i]!))];
}

/** A selection is shown while any of its structures is visible. */
export function isSelectionVisible(catalog: Catalog, state: WorkspaceState, id: string) {
  return selectionStructures(catalog, state, id).some((m) => isStructureVisible(catalog, state, m));
}

export function createWorkspaceReducer(catalog: Catalog) {
  const partsOf = (state: WorkspaceState, id: string) => contextParts(catalog, state, id);
  /** Make sure a structure is present in the scene and visible (without isolating it). */
  const bringIn = (state: WorkspaceState, id: string): WorkspaceState => {
    const parts = partsOf(state, id);
    if (parts.length === 0) return state;
    const inScene = scenePartSet(state);
    const missing = parts.filter((i) => !inScene.has(i));
    let next = state;
    if (missing.length) next = { ...next, extraParts: [...next.extraParts, ...missing] };
    if (!isStructureVisible(catalog, next, id))
      next = { ...next, visibility: { ...next.visibility, [id]: true } };
    if (next.isolation && parts.some((i) => !next.isolation!.parts.includes(i)))
      next = {
        ...next,
        isolation: {
          ...next.isolation!,
          parts: [...new Set([...next.isolation!.parts, ...parts])],
        },
      };
    return next;
  };

  return function reduce(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
    switch (action.type) {
      case "loadScene": {
        const keep =
          action.keepSelection &&
          state.selectedId &&
          getStructure(catalog, state.selectedId)?.parts.some((i) => action.scene.parts.includes(i))
            ? state.selectedId
            : null;
        return {
          ...INITIAL_WORKSPACE,
          labels: state.labels,
          explode: state.explode,
          scene: action.scene,
          selectedId: keep,
        };
      }
      case "closeScene":
        return { ...INITIAL_WORKSPACE, labels: state.labels };
      case "select": {
        if (action.id === state.selectedId) return state;
        if (action.id === null) return { ...state, selectedId: null, relatedId: null };
        let next = bringIn(state, action.id);
        const history =
          action.pushHistory && state.selectedId
            ? [...state.history.slice(-19), state.selectedId]
            : state.history;
        next = { ...next, selectedId: action.id, relatedId: null, history };
        return next;
      }
      case "back": {
        const prev = state.history[state.history.length - 1];
        if (!prev) return state;
        const next = bringIn(state, prev);
        return { ...next, selectedId: prev, relatedId: null, history: state.history.slice(0, -1) };
      }
      case "showRelationship":
        if (action.id === null) return { ...state, relatedId: null };
        return { ...bringIn(state, action.id), relatedId: action.id };
      case "setGroupHidden": {
        // Toggling a whole group clears per-structure overrides inside it, so the result is
        // predictable: "hide muscles" hides every muscle.
        const visibility = { ...state.visibility };
        for (const id of Object.keys(visibility))
          if (groupOf(catalog, id) === action.group) delete visibility[id];
        const hiddenGroups = action.hidden
          ? [...new Set([...state.hiddenGroups, action.group])]
          : state.hiddenGroups.filter((g) => g !== action.group);
        return { ...state, hiddenGroups, visibility };
      }
      case "setStructureHidden":
        return { ...state, visibility: { ...state.visibility, [action.id]: !action.hidden } };
      case "setStructuresHidden": {
        const visibility = { ...state.visibility };
        for (const id of action.ids) visibility[id] = !action.hidden;
        return { ...state, visibility };
      }
      case "showAll":
        return { ...state, hiddenGroups: [], visibility: {} };
      case "setGroupOpacity":
        return {
          ...state,
          groupOpacity: { ...state.groupOpacity, [action.group]: clamp01(action.value) },
        };
      case "setStructureOpacity": {
        const structureOpacity = { ...state.structureOpacity };
        if (action.value === null) delete structureOpacity[action.id];
        else structureOpacity[action.id] = clamp01(action.value);
        return { ...state, structureOpacity };
      }
      case "resetOpacity":
        return { ...state, groupOpacity: {}, structureOpacity: {} };
      case "isolateStructure": {
        const s = getStructure(catalog, action.id);
        const parts = partsOf(state, action.id);
        if (!s || parts.length === 0) return state;
        const next = bringIn(state, action.id);
        return {
          ...next,
          isolation: { kind: "structure", key: action.id, label: s.name, parts: [...parts] },
        };
      }
      case "isolateGroup": {
        const parts = [...scenePartSet(state)].filter(
          (i) => catalog.parts[i]!.system === action.group,
        );
        if (parts.length === 0) return state;
        const visibility = { ...state.visibility };
        return {
          ...state,
          hiddenGroups: state.hiddenGroups.filter((g) => g !== action.group),
          visibility,
          isolation: { kind: "group", key: action.group, label: action.label, parts },
        };
      }
      case "exitIsolation":
        return { ...state, isolation: null };
      case "setMode":
        return {
          ...state,
          mode: action.mode,
          explode: action.mode === "spatial" && state.explode < 0.05 ? 0.5 : state.explode,
        };
      case "setExplode":
        return { ...state, explode: clamp01(action.value) };
      case "setLabels":
        return { ...state, labels: action.on };
      case "setInventoryFilter":
        return {
          ...state,
          inventory: {
            query: action.query ?? state.inventory.query,
            group: action.group ?? state.inventory.group,
          },
        };
      case "configure":
        return {
          ...state,
          extraParts: [],
          hiddenGroups: [],
          visibility: { ...action.config.visibility },
          groupOpacity: {},
          structureOpacity: { ...action.config.structureOpacity },
          highlights: { ...action.config.highlights },
          selectedId: action.config.selectedId,
          relatedId: null,
          isolation: null,
          history: [],
          mode: "assembled",
        };
      case "setHighlights":
        return { ...state, highlights: { ...action.highlights } };
      case "restore":
        return action.state;
      case "resetScene":
        return {
          ...state,
          extraParts: [],
          hiddenGroups: [],
          visibility: {},
          groupOpacity: {},
          structureOpacity: {},
          isolation: null,
          relatedId: null,
          mode: "assembled",
          inventory: { query: "", group: "all" },
          selectedId:
            state.selectedId &&
            partsOf(state, state.selectedId).some((i) => state.scene?.parts.includes(i))
              ? state.selectedId
              : null,
        };
    }
  };
}

/** Parts arranged in the component inventory (scene parts that pass the inventory filter). */
export function inventoryParts(catalog: Catalog, state: WorkspaceState, visible: Set<number>) {
  const q = normalise(state.inventory.query);
  const g = state.inventory.group;
  const out: number[] = [];
  for (const i of visible) {
    if (g !== "all" && catalog.parts[i]!.system !== g) continue;
    if (q && !normalise(catalog.parts[i]!.name).includes(q)) continue;
    out.push(i);
  }
  return out.sort((a, b) => a - b);
}

/**
 * Per-part opacity and highlight for the viewer. Opacity 0 = hidden (neither drawn nor pickable).
 */
export function resolveRender(
  catalog: Catalog,
  state: WorkspaceState,
): PartRender & { visible: Set<number> } {
  const n = catalog.parts.length;
  const opacity = new Float32Array(n);
  const highlight = new Uint8Array(n);
  const visible = new Set<number>();
  const isolated = state.isolation ? new Set(state.isolation.parts) : null;
  const visCache = new Map<string, number>();
  for (const i of scenePartSet(state)) {
    if (isolated && !isolated.has(i)) continue;
    const sid = catalog.partStructure[i]!;
    let o = visCache.get(sid);
    if (o === undefined) {
      const shown = isolated
        ? state.visibility[sid] !== false
        : isStructureVisible(catalog, state, sid);
      o = shown ? structureOpacityOf(catalog, state, sid) : 0;
      visCache.set(sid, o);
    }
    if (o <= 0) continue;
    opacity[i] = o;
    visible.add(i);
  }
  if (state.mode === "inventory") {
    const keep = new Set(inventoryParts(catalog, state, visible));
    for (const i of [...visible]) {
      if (!keep.has(i)) {
        opacity[i] = 0;
        visible.delete(i);
      } else opacity[i] = Math.max(opacity[i]!, 1); // components are inspected at full opacity
    }
  }
  for (const [id, tone] of Object.entries(state.highlights))
    for (const i of contextParts(catalog, state, id)) highlight[i] = tone;
  if (state.selectedId)
    for (const i of contextParts(catalog, state, state.selectedId)) highlight[i] = 1;
  if (state.relatedId)
    for (const i of contextParts(catalog, state, state.relatedId))
      if (highlight[i] === 0) highlight[i] = 2;
  return { opacity, highlight, visible };
}

/**
 * Whether a spatially meaningful exploded view exists for the current visible set, and the
 * explosion groups to use. Meshes of one canonical structure always move together.
 */
export function spatialSupport(
  catalog: Catalog,
  visible: Set<number>,
): { supported: true; groups: Int32Array } | { supported: false; reason: string } {
  const structures = new Map<string, number>();
  const groups = new Int32Array(catalog.parts.length).fill(-1);
  for (const i of visible) {
    const sid = catalog.partStructure[i]!;
    let g = structures.get(sid);
    if (g === undefined) {
      g = structures.size;
      structures.set(sid, g);
    }
    groups[i] = g;
  }
  if (structures.size < 2)
    return {
      supported: false,
      reason:
        "A spatial explosion needs at least two visible structures. This view shows a single structure, so there is nothing to separate.",
    };
  if (structures.size > 400)
    return {
      supported: false,
      reason:
        "Too many structures are visible to separate meaningfully. Choose a region or hide some layers first.",
    };
  return { supported: true, groups };
}
