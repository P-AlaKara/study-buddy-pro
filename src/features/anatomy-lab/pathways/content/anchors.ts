/**
 * Verified 3D anchor points for lesson labels and numbered markers.
 *
 * Each point is an actual vertex of the structure's BodyParts3D / Z-Anatomy mesh (model space:
 * Y-up, +Z anterior, +X towards the subject's left), chosen on the anterior surface of a slab at
 * the level of the femoral triangle so a marker sits where the student is looking. They were
 * extracted with the audit script described in pathways/README.md and are re-verified by
 * `npm run test:anatomy-pathways` (each must lie on its own mesh).
 *
 * Landmark anchors (ASIS, pubic tubercle) are vertices of the hip bone, cross-checked against the
 * attachments that define them: the sartorius origin (ASIS) and the adductor longus origin just
 * below the pubic tubercle. They are derived landmarks, not separately modelled structures.
 */

export type AnchorPoint = [number, number, number];

export interface StructureAnchor {
  /** Canonical side-less structure id (resolved to the lesson's side at runtime). */
  structureId: string;
  /** Mesh (own structure) the point lies on. */
  meshStructureId: string;
  point: AnchorPoint;
}

export const RIGHT_ANCHORS: Record<string, StructureAnchor> = {
  FMA22353: {
    structureId: "FMA22353",
    meshStructureId: "FMA22354",
    point: [-0.1091, 0.8611, 0.0319],
  }, // sartorius
  FMA22441: {
    structureId: "FMA22441",
    meshStructureId: "FMA22456",
    point: [-0.0315, 0.836, 0.0338],
  }, // adductor longus
  FMA22440: {
    structureId: "FMA22440",
    meshStructureId: "FMA22450",
    point: [-0.0375, 0.8695, 0.0357],
  }, // pectineus
  FMA22310: {
    structureId: "FMA22310",
    meshStructureId: "FMA22322",
    point: [-0.0885, 0.8836, 0.0208],
  }, // iliacus
  FMA18060: {
    structureId: "FMA18060",
    meshStructureId: "FMA22342",
    point: [-0.0773, 0.883, 0.0131],
  }, // psoas major
  "medley:femoral-nerve": {
    structureId: "medley:femoral-nerve",
    meshStructureId: "medley:right-femoral-nerve",
    point: [-0.0572, 0.8494, 0.0337],
  },
  FMA70248: {
    structureId: "FMA70248",
    meshStructureId: "FMA70249",
    point: [-0.0517, 0.8462, 0.0423],
  }, // femoral artery
  FMA21185: {
    structureId: "FMA21185",
    meshStructureId: "FMA21188",
    point: [-0.0399, 0.8426, 0.0545],
  }, // femoral vein
  FMA21376: {
    structureId: "FMA21376",
    meshStructureId: "FMA21379",
    point: [-0.0225, 0.802, 0.0248],
  }, // great saphenous vein
  FMA51041: {
    structureId: "FMA51041",
    meshStructureId: "FMA51042",
    point: [-0.0756, 0.8067, 0.0291],
  }, // deep femoral vein
  "medley:lateral-femoral-cutaneous-nerve": {
    structureId: "medley:lateral-femoral-cutaneous-nerve",
    meshStructureId: "medley:right-lateral-femoral-cutaneous-nerve",
    point: [-0.1381, 0.867, 0.028],
  },
  "medley:femoral-branch-of-genitofemoral-nerve": {
    structureId: "medley:femoral-branch-of-genitofemoral-nerve",
    meshStructureId: "medley:right-femoral-branch-of-genitofemoral-nerve",
    point: [-0.0413, 0.8624, 0.0445],
  },
  FMA22430: {
    structureId: "FMA22430",
    meshStructureId: "FMA38928",
    point: [-0.1259, 0.7797, 0.0408],
  }, // rectus femoris
  FMA22432: {
    structureId: "FMA22432",
    meshStructureId: "FMA38932",
    point: [-0.0772, 0.6253, 0.0461],
  }, // vastus medialis
  FMA22431: {
    structureId: "FMA22431",
    meshStructureId: "FMA38930",
    point: [-0.1304, 0.6942, 0.0245],
  }, // vastus lateralis
  FMA22423: {
    structureId: "FMA22423",
    meshStructureId: "FMA22425",
    point: [-0.1387, 0.8851, 0.0245],
  }, // tensor fasciae latae
  FMA9611: {
    structureId: "FMA9611",
    meshStructureId: "FMA24474",
    point: [-0.1137, 0.6999, -0.0107],
  }, // femur
  FMA18805: {
    structureId: "FMA18805",
    meshStructureId: "FMA18806",
    point: [-0.0583, 0.9256, -0.0059],
  }, // external iliac artery
  "medley:saphenous-nerve": {
    structureId: "medley:saphenous-nerve",
    meshStructureId: "medley:right-saphenous-nerve",
    point: [-0.0539, 0.6922, 0.0212],
  },
  FMA22442: {
    structureId: "FMA22442",
    meshStructureId: "FMA22452",
    point: [-0.065, 0.8016, 0.0139],
  }, // adductor brevis
  "medley:obturator-nerve": {
    structureId: "medley:obturator-nerve",
    meshStructureId: "medley:right-obturator-nerve",
    // The trunk ends at its division just below the obturator canal (y ≈ 0.884).
    point: [-0.0403, 0.8841, 0.0053],
  },
};

/** Derived bony landmarks on the right hip bone (FMA16586). */
export const RIGHT_LANDMARKS = {
  asis: {
    label: "Anterior superior iliac spine",
    meshStructureId: "FMA16586",
    point: [-0.1298, 0.974, 0.039] as AnchorPoint,
    /** Checked against: the uppermost point of sartorius (its origin) lies within 12 mm. */
    checkedAgainst: "FMA22354",
  },
  pubicTubercle: {
    label: "Pubic tubercle",
    meshStructureId: "FMA16586",
    point: [-0.0193, 0.8775, 0.0381] as AnchorPoint,
    /** Checked against: the uppermost point of adductor longus (its origin) lies within 12 mm. */
    checkedAgainst: "FMA22456",
  },
} as const;

export function anchorFor(structureId: string, side: "left" | "right"): AnchorPoint | undefined {
  if (side !== "right") return undefined;
  return RIGHT_ANCHORS[structureId]?.point;
}
