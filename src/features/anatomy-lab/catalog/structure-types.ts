import type { SystemId } from "../engine/anatomy";

/**
 * Educational structure types. They drive the information-panel template, the scene-tree
 * grouping labels and the search context line. Inferred from the verified BodyParts3D name and
 * (corrected) system — never from mesh proximity — and overridable by a content record.
 */
export type StructureType =
  | "muscle"
  | "nerve"
  | "artery"
  | "vein"
  | "bone"
  | "joint"
  | "ligament"
  | "tendon"
  | "fascia"
  | "cartilage"
  | "membrane"
  | "organ"
  | "organ-component"
  | "neural"
  | "lymphoid"
  | "cavity"
  | "duct"
  | "gland"
  | "tooth"
  | "region"
  | "other";

export const STRUCTURE_TYPE_LABELS: Record<StructureType, string> = {
  muscle: "Muscle",
  nerve: "Nerve",
  artery: "Artery",
  vein: "Vein",
  bone: "Bone",
  joint: "Joint",
  ligament: "Ligament",
  tendon: "Tendon",
  fascia: "Fascia",
  cartilage: "Cartilage",
  membrane: "Membrane",
  organ: "Organ",
  "organ-component": "Organ component",
  neural: "Central nervous system",
  lymphoid: "Lymphoid organ",
  cavity: "Cavity",
  duct: "Duct",
  gland: "Gland",
  tooth: "Tooth",
  region: "Anatomical region",
  other: "Anatomical structure",
};

const WHOLE_ORGANS = new Set([
  "stomach",
  "pancreas",
  "gallbladder",
  "esophagus",
  "appendix",
  "rectum",
  "duodenum",
  "tongue",
  "liver",
  "trachea",
  "skin",
  "external ear",
  "urinary bladder",
  "urethra",
  "prostate",
]);

/** Infer a structure type from its verified source name and system. */
export function inferStructureType(name: string, system: SystemId): StructureType {
  const n = name.toLowerCase();
  // Connective-tissue names are checked first: "check ligament of lateral rectus" is a ligament,
  // "tendon of levator palpebrae superioris" a tendon, even though they name a muscle.
  if (/interosseous membrane|\bmembrane\b|conus elasticus/.test(n)) return "membrane";
  if (/\bligament\b|retinaculum/.test(n)) return "ligament";
  if (/\btendon\b|tendinous|common tendinous ring/.test(n)) return "tendon";
  if (/aponeurosis|\braphe\b|linea alba|iliotibial tract|\bfascia\b/.test(n)) return "fascia";
  if (/\bmesentery\b|mesocolon|mesoappendix/.test(n)) return "membrane";
  if (system === "arterial") return "artery";
  if (system === "venous") return "vein";
  if (system === "muscular") return "muscle";
  if (system === "nervous") {
    if (/choroid plexus/.test(n)) return "neural";
    if (
      /\bnerves?\b|ganglion|ganglia|plexus|cauda equina|sympathetic|\b(root|roots|rami|ramus) of\b|(trunk|cord|division) of .*brachial plexus/.test(
        n,
      )
    )
      return "nerve";
    if (/ventricle|aqueduct|central canal|interventricular foramen/.test(n)) return "cavity";
    return "neural";
  }
  if (system === "skeletal") {
    if (/tooth|molar|incisor|canine|premolar/.test(n)) return "tooth";
    if (/cartilage|\bdisk\b|\bdisc\b|meniscus|epiglottis/.test(n)) return "cartilage";
    if (/gingiva/.test(n)) return "other";
    return "bone";
  }
  if (system === "cardiac") {
    if (/cavity of/.test(n)) return "cavity";
    return "organ-component";
  }
  if (system === "respiratory") {
    if (n === "trachea") return "organ";
    if (/cartilage|epiglottis/.test(n)) return "cartilage";
    if (/nasal concha/.test(n)) return "bone";
    return "organ-component";
  }
  if (system === "digestive") {
    if (/\bduct\b|biliary tree/.test(n)) return "duct";
    if (/\bgland\b/.test(n)) return "gland";
    if (WHOLE_ORGANS.has(n)) return "organ";
    return "organ-component";
  }
  if (system === "urinary" || system === "reproductive") {
    if (/deferent duct/.test(n)) return "duct";
    if (/corpus|glans/.test(n)) return "organ-component";
    return "organ";
  }
  if (system === "endocrine") return "gland";
  if (system === "lymphatic") return "lymphoid";
  if (system === "sensory") {
    if (/lacrimal gland/.test(n)) return "gland";
    if (/duct|canaliculus|lacrimal sac|lacrimal lake/.test(n)) return "duct";
    if (/chamber/.test(n)) return "cavity";
    if (WHOLE_ORGANS.has(n)) return "organ";
    if (/tarsal plate/.test(n)) return "other";
    return "organ-component";
  }
  if (system === "integumentary") return WHOLE_ORGANS.has(n) ? "organ" : "other";
  return "other";
}

/**
 * Corrections to the upstream heuristic system assignment, applied once when the catalogue is
 * built. Each one fixes a structure that the upstream keyword grouping placed in an unrelated
 * system (the brain's ventricles were grouped with the heart because of the word "ventricle").
 * Recorded in MODIFICATIONS.md; geometry and names are untouched.
 */
export const SYSTEM_CORRECTIONS: { match: RegExp; from: SystemId; to: SystemId; reason: string }[] =
  [
    {
      match:
        /^(third ventricle|fourth ventricle|(left|right) lateral ventricle|interventricular foramen)$/i,
      from: "cardiac",
      to: "nervous",
      reason: "Ventricles of the brain, not the heart",
    },
    {
      match: /^choroid plexus of cerebral hemisphere$/i,
      from: "sensory",
      to: "nervous",
      reason: "Choroid plexus lines the brain's ventricles",
    },
    {
      match: /^flexor retinaculum of (left|right) wrist$/i,
      from: "sensory",
      to: "connective",
      reason: "Fibrous band of the wrist, not a sensory organ",
    },
    {
      match: /^(left|right) lacrimal bone$/i,
      from: "sensory",
      to: "skeletal",
      reason: "A bone of the orbit",
    },
    {
      match: /^(left|right) tensor fasciae latae$/i,
      from: "connective",
      to: "muscular",
      reason: "A skeletal muscle of the gluteal region",
    },
    {
      match:
        /^(left|right) ((superior|middle|inferior) pharyngeal constrictor|palatopharyngeus|salpingopharyngeus|stylopharyngeus)$/i,
      from: "respiratory",
      to: "muscular",
      reason: "Skeletal muscles of the pharynx",
    },
  ];
