import type { Dispatch } from "react";
import type { SystemId } from "../engine/anatomy";
import type { Catalog } from "../catalog/catalog";
import type { Side, SideFilter } from "../catalog/regions";
import type { WorkspaceAction, WorkspaceState } from "../state/workspace";

/** High-level explorer commands shared by the panels (each may load geometry and move the camera). */
export interface ExplorerActions {
  openRegion(regionId: string, side?: SideFilter): void;
  openSystem(systemId: SystemId): void;
  openStructureScene(id: string): void;
  /** Select a structure; `focus` frames it (search, tree, related navigation). */
  choose(id: string, opts?: { focus?: boolean; pushHistory?: boolean }): void;
  /** Follow a related structure, keeping the current one in context. */
  follow(id: string): void;
  showRelationship(id: string | null): void;
  focusSelected(): void;
  /** Leave the inventory for assembled anatomy and frame the selected component in place. */
  showInContext(): void;
  setSide(side: Side | "both"): void;
  backToMap(): void;
  dispatch: Dispatch<WorkspaceAction>;
}

export interface PanelProps {
  catalog: Catalog;
  state: WorkspaceState;
  actions: ExplorerActions;
}

export const GROUP_LABELS: Record<SystemId, string> = {
  skeletal: "Bones",
  muscular: "Muscles",
  arterial: "Arteries",
  venous: "Veins",
  nervous: "Nervous system",
  cardiac: "Heart",
  respiratory: "Airways and lungs",
  digestive: "Digestive organs",
  urinary: "Urinary organs",
  reproductive: "Reproductive organs",
  endocrine: "Endocrine glands",
  lymphatic: "Lymphoid organs",
  integumentary: "Skin and surface",
  connective: "Ligaments, tendons and fascia",
  sensory: "Eye and sense organs",
};
