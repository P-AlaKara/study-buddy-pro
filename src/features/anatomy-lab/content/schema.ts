import type { SystemId } from "../engine/anatomy";
import type { StructureType } from "../catalog/structure-types";

/**
 * Educational content model — separate from geometry and renderer ids.
 *
 * A record is keyed by the canonical structure id: an FMA concept id from the dataset
 * ("FMA70248", the side-less femoral artery — it also serves the right and left femoral arteries)
 * or a "medley:" id for anatomy this dataset does not model (e.g. the femoral nerve).
 */

export type ContentStatus = "unavailable" | "draft" | "reviewed" | "published";

export type SectionKey =
  | "location"
  | "origin"
  | "insertion"
  | "actions"
  | "innervation"
  | "bloodSupply"
  | "functionalRelevance"
  | "rootValues"
  | "course"
  | "branches"
  | "motorDistribution"
  | "sensoryDistribution"
  | "functionalSignificance"
  | "areasSupplied"
  | "anastomoses"
  | "formation"
  | "tributaries"
  | "drainage"
  | "termination"
  | "landmarks"
  | "surfaces"
  | "articulations"
  | "attachments"
  | "classification"
  | "articularSurfaces"
  | "capsule"
  | "ligaments"
  | "movements"
  | "musclesProducingMovements"
  | "stability"
  | "parts"
  | "arterialSupply"
  | "venousDrainage"
  | "lymphaticDrainage"
  | "function"
  | "boundaries"
  | "roof"
  | "floor"
  | "contents";

export interface FactSection {
  text?: string;
  items?: string[];
}

export type RelationshipType =
  | "continuation-of"
  | "continues-as"
  | "branch"
  | "branch-of"
  | "tributary"
  | "tributary-of"
  | "spatial"
  | "innervates"
  | "innervated-by"
  | "supplied-by"
  | "attachment"
  | "articulation"
  | "part-of"
  | "has-part"
  | "boundary"
  | "floor"
  | "roof"
  | "content-of"
  | "contains"
  | "drains-to"
  | "receives";

export interface AnatomyRelationship {
  id: string;
  targetStructureId: string;
  relationshipType: RelationshipType;
  /** Short label shown under the related structure's name ("Continuation of"). */
  label: string;
  description: string;
  /** Where along the structure's course this relationship holds. */
  anatomicalContext?: string;
  sourceIds: string[];
}

export interface ClinicalAnatomyNote {
  id: string;
  title: string;
  text: string;
  sourceIds: string[];
}

export interface AnatomyContentRecord {
  id: string;
  name: string;
  aliases: string[];
  type: StructureType;
  regionIds: string[];
  systemIds: SystemId[];
  /**
   * "dataset": modelled in BodyParts3D under this id. "none": no 3D representation in this
   * dataset. "components": represented by other modelled structures (a joint by its bones).
   */
  geometry: "dataset" | "none" | "components";
  componentStructureIds?: string[];
  externalIdentifiers?: { fmaId?: string; bodyParts3dIds?: string[] };
  description?: string;
  facts?: Partial<Record<SectionKey, FactSection>>;
  relationships?: AnatomyRelationship[];
  clinicalNotes?: ClinicalAnatomyNote[];
  sourceIds: string[];
  contentStatus: ContentStatus;
  contentVersion: string;
  authoring: { origin: string; reviewedBy?: string; reviewedOn?: string };
}

export interface ContentSource {
  id: string;
  title: string;
  detail: string;
  url?: string;
  license?: string;
}
