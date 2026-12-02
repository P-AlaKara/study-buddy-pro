/**
 * Verified 3D anchor points for lesson labels and numbered markers.
 *
 * Each point is an actual vertex of the structure's BodyParts3D / Z-Anatomy mesh (model space:
 * Y-up, +Z anterior, +X towards the subject's left), chosen on the anterior surface of a slab at
 * the level of the femoral triangle so a marker sits where the student is looking. They were
 * extracted with the audit script described in pathways/README.md and are re-verified by
 * `npm run test:anatomy-pathways` (each must lie on its own mesh).
 *
 * Landmark anchors (ASIS, pubic tubercle, greater trochanter, malleoli…) are vertices of the bone
 * meshes, each cross-checked against the attachment or relation that defines it (see
 * RIGHT_LANDMARKS). They are derived landmarks, not separately modelled structures.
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
  FMA22315: {
    structureId: "FMA22315",
    meshStructureId: "FMA22330",
    point: [-0.1175, 0.9536, -0.0489],
  }, // gluteus medius
  FMA19082: {
    structureId: "FMA19082",
    meshStructureId: "FMA22340",
    point: [-0.0654, 0.922, -0.0668],
  }, // piriformis
  FMA22321: {
    structureId: "FMA22321",
    meshStructureId: "FMA22338",
    point: [-0.1118, 0.8538, -0.0485],
  }, // quadratus femoris
  "medley:sciatic-nerve": {
    structureId: "medley:sciatic-nerve",
    meshStructureId: "medley:right-sciatic-nerve",
    point: [-0.0544, 0.8765, -0.0709],
  }, // sciatic nerve
  "medley:posterior-femoral-cutaneous-nerve": {
    structureId: "medley:posterior-femoral-cutaneous-nerve",
    meshStructureId: "medley:right-posterior-femoral-cutaneous-nerve",
    point: [-0.0442, 0.8943, -0.0781],
  }, // posterior femoral cutaneous nerve
  "medley:pudendal-nerve": {
    structureId: "medley:pudendal-nerve",
    meshStructureId: "medley:right-pudendal-nerve",
    point: [-0.0239, 0.9022, -0.0793],
  }, // pudendal nerve
  "medley:superior-gluteal-nerve": {
    structureId: "medley:superior-gluteal-nerve",
    meshStructureId: "medley:right-superior-gluteal-nerve",
    point: [-0.0705, 0.9399, -0.0503],
  }, // superior gluteal nerve
  FMA22438: {
    structureId: "FMA22438",
    meshStructureId: "FMA22448",
    point: [-0.0457, 0.6399, -0.0265],
  }, // semimembranosus
  FMA22357: {
    structureId: "FMA22357",
    meshStructureId: "FMA22358",
    point: [-0.0416, 0.5344, -0.0551],
  }, // semitendinosus
  FMA45887: {
    structureId: "FMA45887",
    meshStructureId: "FMA45888",
    point: [-0.1075, 0.5907, -0.0407],
  }, // long head of biceps femoris
  FMA43882: {
    structureId: "FMA43882",
    meshStructureId: "FMA43883",
    point: [-0.0334, 0.5507, -0.0117],
  }, // gracilis
  FMA51048: {
    structureId: "FMA51048",
    meshStructureId: "FMA58776",
    point: [-0.1483, 0.7088, -0.0356],
  }, // iliotibial tract
  FMA22314: {
    structureId: "FMA22314",
    meshStructureId: "FMA22328",
    point: [-0.1105, 0.8816, -0.0736],
  }, // gluteus maximus
  "medley:nerve-to-quadratus-femoris-muscle": {
    structureId: "medley:nerve-to-quadratus-femoris-muscle",
    meshStructureId: "medley:right-nerve-to-quadratus-femoris-muscle",
    point: [-0.061, 0.9154, -0.0531],
  }, // nerve to quadratus femoris muscle
  FMA22443: {
    structureId: "FMA22443",
    meshStructureId: "FMA22459",
    point: [-0.0758, 0.6423, -0.0085],
  }, // adductor magnus
  "medley:posterior-branch-of-obturator-nerve": {
    structureId: "medley:posterior-branch-of-obturator-nerve",
    meshStructureId: "medley:right-posterior-branch-of-obturator-nerve",
    point: [-0.0457, 0.8155, 0.0038],
  }, // posterior branch of obturator nerve
  "medley:anterior-branch-of-obturator-nerve": {
    structureId: "medley:anterior-branch-of-obturator-nerve",
    meshStructureId: "medley:right-anterior-branch-of-obturator-nerve",
    point: [-0.0416, 0.7529, 0.0086],
  }, // anterior branch of obturator nerve
  FMA22506: {
    structureId: "FMA22506",
    meshStructureId: "FMA22507",
    point: [-0.0411, 0.5053, -0.0007],
  }, // descending genicular artery
  FMA77155: {
    structureId: "FMA77155",
    meshStructureId: "FMA77380",
    point: [-0.0752, 0.4624, -0.0384],
  }, // popliteal artery
  FMA44327: {
    structureId: "FMA44327",
    meshStructureId: "FMA44328",
    point: [-0.083, 0.493, -0.0308],
  }, // popliteal vein
  FMA22317: {
    structureId: "FMA22317",
    meshStructureId: "FMA22332",
    point: [-0.1048, 0.9323, -0.0223],
  }, // gluteus minimus
  FMA45959: {
    structureId: "FMA45959",
    meshStructureId: "FMA45960",
    point: [-0.0965, 0.3997, -0.0563],
  }, // lateral head of gastrocnemius
  FMA45956: {
    structureId: "FMA45956",
    meshStructureId: "FMA45957",
    point: [-0.0611, 0.3878, -0.0426],
  }, // medial head of gastrocnemius
  "medley:common-fibular-nerve": {
    structureId: "medley:common-fibular-nerve",
    meshStructureId: "medley:right-common-fibular-nerve",
    point: [-0.0937, 0.4693, -0.0459],
  }, // common fibular nerve
  "medley:tibial-nerve": {
    structureId: "medley:tibial-nerve",
    meshStructureId: "medley:right-tibial-nerve",
    // In the popliteal fossa, where lessons most often point at it.
    point: [-0.0804, 0.5213, -0.0358],
  }, // tibial nerve
  FMA22590: {
    structureId: "FMA22590",
    meshStructureId: "FMA22591",
    point: [-0.0828, 0.4155, -0.0254],
  }, // popliteus
  FMA22542: {
    structureId: "FMA22542",
    meshStructureId: "FMA22558",
    point: [-0.0789, 0.3356, -0.0454],
  }, // soleus
  FMA22543: {
    structureId: "FMA22543",
    meshStructureId: "FMA22560",
    point: [-0.0605, 0.3407, -0.0562],
  }, // plantaris
  "medley:sural-nerve": {
    structureId: "medley:sural-nerve",
    meshStructureId: "medley:right-sural-nerve",
    point: [-0.0756, 0.106, -0.0599],
  }, // sural nerve
  FMA22532: {
    structureId: "FMA22532",
    meshStructureId: "FMA22544",
    point: [-0.0853, 0.138, -0.0096],
  }, // tibialis anterior
  FMA22534: {
    structureId: "FMA22534",
    meshStructureId: "FMA22548",
    point: [-0.0995, 0.164, -0.0252],
  }, // extensor digitorum longus
  FMA22539: {
    structureId: "FMA22539",
    meshStructureId: "FMA22552",
    point: [-0.1069, 0.1833, -0.0441],
  }, // fibularis longus
  FMA22533: {
    structureId: "FMA22533",
    meshStructureId: "FMA22546",
    point: [-0.0934, 0.1537, -0.0239],
  }, // extensor hallucis longus
  FMA51061: {
    structureId: "FMA51061",
    meshStructureId: "FMA258847",
    point: [-0.0651, 0.1209, -0.0621],
  }, // calcaneal tendon
  "medley:superficial-fibular-nerve": {
    structureId: "medley:superficial-fibular-nerve",
    meshStructureId: "medley:right-superficial-fibular-nerve",
    point: [-0.1067, 0.2516, -0.0333],
  }, // superficial fibular nerve
  "medley:deep-fibular-nerve": {
    structureId: "medley:deep-fibular-nerve",
    meshStructureId: "medley:right-deep-fibular-nerve",
    point: [-0.0879, 0.188, -0.0191],
  }, // deep fibular nerve
  FMA51099: {
    structureId: "FMA51099",
    meshStructureId: "FMA65018",
    point: [-0.0645, 0.1238, -0.0336],
  }, // tibialis posterior
  FMA51071: {
    structureId: "FMA51071",
    meshStructureId: "FMA65016",
    point: [-0.0899, 0.0274, 0.0253],
  }, // flexor digitorum longus
  FMA22593: {
    structureId: "FMA22593",
    meshStructureId: "FMA65014",
    point: [-0.0923, 0.1814, -0.0307],
  }, // flexor hallucis longus
  FMA44333: {
    structureId: "FMA44333",
    meshStructureId: "FMA44334",
    point: [-0.0693, 0.2863, -0.0851],
  }, // small saphenous vein
  FMA43895: {
    structureId: "FMA43895",
    meshStructureId: "FMA43898",
    point: [-0.0612, 0.1931, -0.0385],
  }, // posterior tibial artery
  FMA43894: {
    structureId: "FMA43894",
    meshStructureId: "FMA43896",
    point: [-0.0914, 0.2792, -0.0081],
  }, // anterior tibial artery
  FMA9708: {
    structureId: "FMA9708",
    meshStructureId: "FMA24482",
    point: [-0.0704, 0.0593, -0.0218],
  }, // talus
  FMA24496: {
    structureId: "FMA24496",
    meshStructureId: "FMA24497",
    point: [-0.0791, 0.0462, -0.029],
  }, // calcaneus
  FMA24499: {
    structureId: "FMA24499",
    meshStructureId: "FMA24500",
    point: [-0.0804, 0.0595, 0.0066],
  }, // navicular bone of foot
  FMA24527: {
    structureId: "FMA24527",
    meshStructureId: "FMA24528",
    point: [-0.0907, 0.0348, -0.0012],
  }, // cuboid bone
  "medley:lateral-plantar-nerve": {
    structureId: "medley:lateral-plantar-nerve",
    meshStructureId: "medley:right-lateral-plantar-nerve",
    point: [-0.0724, 0.0277, -0.0184],
  }, // lateral plantar nerve
  "medley:medial-plantar-nerve": {
    structureId: "medley:medial-plantar-nerve",
    meshStructureId: "medley:right-medial-plantar-nerve",
    point: [-0.0721, 0.0391, -0.0013],
  }, // medial plantar nerve
  FMA43926: {
    structureId: "FMA43926",
    meshStructureId: "FMA43931",
    point: [-0.0932, 0.0269, -0.0062],
  }, // lateral plantar artery
  FMA43925: {
    structureId: "FMA43925",
    meshStructureId: "FMA43929",
    point: [-0.0735, 0.0393, 0.004],
  }, // medial plantar artery
  FMA24518: {
    structureId: "FMA24518",
    meshStructureId: "FMA24521",
    point: [-0.083, 0.0489, 0.0237],
  }, // medial cuneiform bone
  FMA37450: {
    structureId: "FMA37450",
    meshStructureId: "FMA37461",
    point: [-0.1168, 0.0098, 0.0426],
  }, // flexor digitorum brevis
  FMA37448: {
    structureId: "FMA37448",
    meshStructureId: "FMA37459",
    point: [-0.0751, 0.0266, 0.0399],
  }, // abductor hallucis
  FMA37451: {
    structureId: "FMA37451",
    meshStructureId: "FMA37463",
    point: [-0.1034, 0.0147, -0.0164],
  }, // abductor digiti minimi of foot
  FMA43915: {
    structureId: "FMA43915",
    meshStructureId: "FMA43916",
    point: [-0.0795, 0.0735, 0.0099],
  }, // dorsalis pedis artery
  FMA44594: {
    structureId: "FMA44594",
    meshStructureId: "FMA69494",
    point: [-0.1088, 0.0558, 0.0226],
  }, // arcuate artery
  FMA51141: {
    structureId: "FMA51141",
    meshStructureId: "FMA51144",
    point: [-0.0945, 0.0488, 0.0511],
  }, // extensor hallucis brevis
  FMA24502: {
    structureId: "FMA24502",
    meshStructureId: "FMA24507",
    point: [-0.0896, 0.029, 0.0597],
  }, // first metatarsal bone
};

export type LandmarkKey =
  | "asis"
  | "pubicTubercle"
  | "iliacCrest"
  | "ischialTuberosity"
  | "greaterTrochanter"
  | "lesserTrochanter"
  | "headOfFemur"
  | "adductorTubercle"
  | "headOfFibula"
  | "medialMalleolus"
  | "lateralMalleolus"
  | "navicularTuberosity"
  | "baseOfFifthMetatarsal";

export interface DerivedLandmark {
  label: string;
  /** Canonical side-less bone the landmark belongs to (a landmark label must be placed on it). */
  boneId: string;
  /** Right-side mesh (own structure) the point is a vertex of. */
  meshStructureId: string;
  point: AnchorPoint;
  /** How the point was chosen. */
  derivation: string;
  /**
   * Independent cross-check against the structure that defines the landmark (re-run by
   * `npm run test:anatomy-pathways`): the `rule` point of `structureId` — its uppermost or
   * lowest vertex, or its vertex nearest to the landmark — lies within `maxMm`.
   */
  check: { structureId: string; rule: "top" | "bottom" | "nearest"; maxMm: number; what: string };
}

const HIP_R = "FMA16586";
const FEMUR_R = "FMA24474";
const TIBIA_R = "FMA24477";
const FIBULA_R = "FMA24480";

/**
 * Derived bony landmarks on the right side. They are vertices of the bone meshes, chosen by a
 * stated rule and cross-checked against an attachment or relation that defines them. They are
 * derived landmarks, not separately modelled structures.
 */
export const RIGHT_LANDMARKS: Record<LandmarkKey, DerivedLandmark> = {
  asis: {
    label: "Anterior superior iliac spine",
    boneId: "FMA16585",
    meshStructureId: HIP_R,
    point: [-0.1298, 0.974, 0.039],
    derivation: "Anterior end of the iliac crest.",
    check: { structureId: "FMA22354", rule: "top", maxMm: 12, what: "origin of sartorius" },
  },
  pubicTubercle: {
    label: "Pubic tubercle",
    boneId: "FMA16585",
    meshStructureId: HIP_R,
    point: [-0.0193, 0.8775, 0.0381],
    derivation: "Anterior projection of the pubic crest.",
    check: { structureId: "FMA22456", rule: "top", maxMm: 12, what: "origin of adductor longus" },
  },
  iliacCrest: {
    label: "Iliac crest",
    boneId: "FMA16585",
    meshStructureId: HIP_R,
    point: [-0.1152, 1.0347, -0.0318],
    derivation:
      "A vertex within 2 mm of the highest point of the hip bone, chosen where it can be seen from behind, the side and the front.",
    check: { structureId: "FMA22322", rule: "top", maxMm: 12, what: "upper edge of iliacus" },
  },
  ischialTuberosity: {
    label: "Ischial tuberosity",
    boneId: "FMA16585",
    meshStructureId: HIP_R,
    point: [-0.0434, 0.8388, -0.06],
    derivation: "Hip-bone vertex nearest the origin of semitendinosus.",
    check: { structureId: "FMA22358", rule: "top", maxMm: 8, what: "origin of semitendinosus" },
  },
  greaterTrochanter: {
    label: "Greater trochanter",
    boneId: "FMA9611",
    meshStructureId: FEMUR_R,
    point: [-0.1332, 0.887, -0.0344],
    derivation: "Femur vertex nearest the insertion of piriformis (apex of the trochanter).",
    check: {
      structureId: "FMA22330",
      rule: "nearest",
      maxMm: 10,
      what: "gluteus medius insertion",
    },
  },
  lesserTrochanter: {
    label: "Lesser trochanter",
    boneId: "FMA9611",
    meshStructureId: FEMUR_R,
    point: [-0.1052, 0.8168, -0.0402],
    derivation: "Femur vertex nearest the lowest point of psoas major.",
    check: { structureId: "FMA22342", rule: "bottom", maxMm: 10, what: "insertion of psoas major" },
  },
  headOfFemur: {
    label: "Head of femur",
    boneId: "FMA9611",
    meshStructureId: FEMUR_R,
    point: [-0.0739, 0.9063, -0.0121],
    derivation: "Most anterior point of the femur within 22 mm of its contact with the acetabulum.",
    check: { structureId: HIP_R, rule: "nearest", maxMm: 10, what: "acetabulum of the hip bone" },
  },
  adductorTubercle: {
    label: "Adductor tubercle",
    boneId: "FMA9611",
    meshStructureId: FEMUR_R,
    point: [-0.0374, 0.4619, -0.0135],
    derivation: "Femur vertex nearest the lowest point of adductor magnus.",
    check: {
      structureId: "FMA22459",
      rule: "bottom",
      maxMm: 8,
      what: "insertion of the hamstring part of adductor magnus",
    },
  },
  headOfFibula: {
    label: "Head of fibula",
    boneId: "FMA24479",
    meshStructureId: FIBULA_R,
    point: [-0.1089, 0.4332, -0.0465],
    derivation:
      "A vertex within 4 mm of the highest point of the fibula, on its posterolateral surface (seen from the side and from behind).",
    check: {
      structureId: "medley:right-common-fibular-nerve",
      rule: "nearest",
      maxMm: 15,
      what: "common fibular nerve winding around the neck below it",
    },
  },
  medialMalleolus: {
    label: "Medial malleolus",
    boneId: "FMA24476",
    meshStructureId: TIBIA_R,
    point: [-0.0532, 0.0721, -0.015],
    derivation: "Lowest point of the tibia.",
    check: {
      structureId: "FMA65018",
      rule: "nearest",
      maxMm: 15,
      what: "tendon of tibialis posterior grooving its back",
    },
  },
  lateralMalleolus: {
    label: "Lateral malleolus",
    boneId: "FMA24479",
    meshStructureId: FIBULA_R,
    point: [-0.1029, 0.0608, -0.047],
    derivation:
      "A vertex within 8 mm of the lowest point of the fibula, on the lateral surface of the malleolus (seen from the front, the side and behind).",
    check: {
      structureId: "FMA22552",
      rule: "nearest",
      maxMm: 18,
      what: "fibularis tendons passing behind it (the malleolus is about 15 mm thick)",
    },
  },
  navicularTuberosity: {
    label: "Tuberosity of navicular",
    boneId: "FMA24499",
    meshStructureId: "FMA24500",
    point: [-0.0582, 0.0536, 0.0078],
    derivation: "Most medial point of the navicular.",
    check: {
      structureId: "FMA65018",
      rule: "nearest",
      maxMm: 6,
      what: "insertion of tibialis posterior",
    },
  },
  baseOfFifthMetatarsal: {
    label: "Tuberosity of the fifth metatarsal",
    boneId: "FMA24506",
    meshStructureId: "FMA24515",
    point: [-0.1136, 0.0242, -0.0106],
    derivation: "Most posterior point of the fifth metatarsal.",
    check: {
      structureId: "FMA22554",
      rule: "nearest",
      maxMm: 6,
      what: "insertion of fibularis brevis",
    },
  },
};

export function anchorFor(structureId: string, side: "left" | "right"): AnchorPoint | undefined {
  if (side !== "right") return undefined;
  return RIGHT_ANCHORS[structureId]?.point;
}
