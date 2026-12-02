import type { ActivityTags, ModuleDef, SceneConfig, StepDef, Visual } from "../schema";
import type { CameraStop } from "../schema";
import { FEMORAL_TRIANGLE_ANCHORS } from "./femoral-triangle.anchors";

/**
 * Pilot module: Femoral Triangle and Femoral Sheath (right lower limb).
 *
 * Published ahead of expert review. Written for Medley from standard anatomical knowledge
 * consistent with the cited references; every fact, answer, explanation and clinical case still
 * needs medical review (see pathways/README.md → "Review status").
 *
 * 3D: BodyParts3D 4.0 + the Z-Anatomy nerve supplement. Not modelled in 3D and therefore taught
 * with Medley schematics: inguinal ligament, fascia lata and cribriform fascia, femoral sheath,
 * femoral canal and ring, lacunar and pectineal ligaments, inguinal lymph nodes.
 */

// Canonical, side-less structure ids (resolved to the right side by the lesson scene).
const SAR = "FMA22353"; // sartorius
const AL = "FMA22441"; // adductor longus
const PEC = "FMA22440"; // pectineus
const ILI = "FMA22310"; // iliacus
const PSO = "FMA18060"; // psoas major
const FN = "medley:femoral-nerve";
const FA = "FMA70248"; // femoral artery
const FV = "FMA21185"; // femoral vein
const GSV = "FMA21376"; // great saphenous vein
const LFCN = "medley:lateral-femoral-cutaneous-nerve";
const GFB = "medley:femoral-branch-of-genitofemoral-nerve";
const ON = "medley:obturator-nerve";
const RF = "FMA22430"; // rectus femoris
const VM = "FMA22432"; // vastus medialis
const VL = "FMA22431"; // vastus lateralis
const VI = "FMA22433"; // vastus intermedius
const TFL = "FMA22423"; // tensor fasciae latae
const AB = "FMA22442"; // adductor brevis
const DFV = "FMA51041"; // deep femoral vein
const FEM = "FMA9611"; // femur
const HIP = "FMA16585"; // hip bone
const SKIN = "FMA7163";

const BONES = [HIP, FEM];
const FLOOR = [ILI, PSO, PEC];
const CONTENTS = [FN, FA, FV];
const SRC = ["moore-coa", "gray-anatomy", "bodyparts3d", "z-anatomy", "medley-pathway-notes"];
const SRC_DIAGRAM = ["moore-coa", "gray-anatomy", "medley-schematics", "medley-pathway-notes"];

/** Anterior view of the triangle; framing pectineus with margin shows the whole region. */
const front = (focus: string[] = [PEC], margin = 1.9): CameraStop => ({
  view: "anterior",
  focus,
  margin,
});

function scene(
  show: string[],
  camera: CameraStop,
  extra: Partial<Omit<SceneConfig, "show" | "camera">> = {},
): Visual {
  return { kind: "scene", scene: { labels: "guided", ...extra, show, camera } };
}

const diagram = (diagramId: string, labels: boolean, highlight?: string[]): Visual => ({
  kind: "diagram",
  diagramId,
  labels,
  ...(highlight ? { highlight } : {}),
});

const tags = (
  topics: string[],
  systems: string[] = ["muscular"],
  difficulty: ActivityTags["difficulty"] = "introductory",
): ActivityTags => ({
  discipline: "gross-anatomy",
  region: "lower-limb/femoral-triangle",
  systems,
  topics,
  difficulty,
});

// ============================================================================ Discover

const DISCOVER: StepDef[] = [
  // ---------------------------------------------------------------- A. Regional orientation
  {
    id: "d-orient-tour",
    unit: "A. Regional orientation",
    title: "Where is the femoral triangle?",
    required: true,
    objectiveIds: ["o1"],
    body: [
      "The femoral triangle lies in the upper third of the front of the thigh, just below the groin. Every view in this module shows the right side in the anatomical position.",
      "Step through the three camera stops. Replay any stop to see it again.",
    ],
    facts: [
      { label: "Medial / lateral", text: "Towards / away from the midline of the body." },
      { label: "Superior / inferior", text: "Towards the head / towards the feet." },
      { label: "Superficial / deep", text: "Nearer to / further from the skin." },
      {
        label: "Proximal / distal",
        text: "Nearer to / further from the limb's attachment to the trunk.",
      },
    ],
    visual: scene(
      [SKIN, ...BONES, SAR, AL],
      { view: "anterior", focus: [FEM, HIP] },
      {
        opacity: { [SKIN]: 0.18 },
      },
    ),
    activity: {
      template: "guided_camera_step",
      completion: "confirm",
      prompt: "Visit each camera stop, then confirm you have your bearings.",
      confirmLabel: "I can find the region",
      stops: [
        {
          id: "limb",
          title: "The right lower limb",
          text: "Start with the whole limb from the front. The faint outline is the skin; beneath it are the hip bone and the femur.",
          scene: {
            show: [SKIN, ...BONES],
            opacity: { [SKIN]: 0.18 },
            labels: "guided",
            guidedLabels: [{ id: HIP }, { id: FEM }],
            camera: { view: "anterior", focus: [FEM, HIP] },
          },
        },
        {
          id: "landmarks",
          title: "Two bony landmarks",
          text: "The anterior superior iliac spine (ASIS) laterally and the pubic tubercle medially frame the groin. Both can be felt through the skin. The inguinal ligament stretches between them; it has no 3D model here, so it appears in the diagrams that follow.",
          scene: {
            show: [SKIN, ...BONES],
            opacity: { [SKIN]: 0.12 },
            labels: "guided",
            guidedLabels: [
              { id: HIP, landmark: "asis" },
              { id: HIP, landmark: "pubicTubercle" },
            ],
            camera: { view: "anterior", focus: [HIP] },
          },
        },
        {
          id: "region",
          title: "The anterior proximal thigh",
          text: "Below the groin, two strap-like muscles converge as they descend. The triangle is the space between them.",
          scene: {
            show: [...BONES, SAR, AL, ...FLOOR],
            labels: "guided",
            guidedLabels: [{ id: SAR }, { id: AL }],
            camera: front(),
          },
        },
      ],
    },
    tags: tags(["orientation", "terminology", "landmarks"], ["skeletal", "muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-orient-rotate",
    unit: "A. Regional orientation",
    title: "Rotate to the medial side",
    required: true,
    objectiveIds: ["o1"],
    body: ["Directional terms describe the body, not your screen. Rotate the model to practise."],
    visual: scene([...BONES, SAR, AL, ...FLOOR, RF, VM, ...CONTENTS], front(), { labels: "none" }),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt: "Rotate the model until you are looking at the medial side of the right thigh.",
      target: "left-lateral",
      toleranceDeg: 30,
      targetDescription: "the medial side of the right thigh",
      hints: [
        "Medial means towards the midline of the body.",
        "The medial surface of the right thigh faces the other (left) thigh.",
        "Drag sideways, or use the arrow keys, until the adductor muscles are nearest to you.",
      ],
      explanation:
        "The medial surface of the right thigh faces the subject's left, so you view it from the subject's left side. From here the adductor muscles are nearest to you.",
    },
    tags: tags(["orientation", "terminology"]),
    sourceIds: SRC,
  },
  {
    id: "d-orient-check",
    unit: "A. Regional orientation",
    title: "Check: lateral in an anterior view",
    required: true,
    objectiveIds: ["o1"],
    visual: scene([...BONES, SAR, AL], front(), { labels: "none" }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "You are looking at the right thigh from the front. Which side of your screen is lateral?",
      options: [
        { id: "left", text: "Your left" },
        {
          id: "right",
          text: "Your right",
          feedback:
            "That would be true for the LEFT thigh. In an anterior view the subject faces you, so their right side is on your left.",
        },
        {
          id: "back",
          text: "Neither — lateral means towards the back",
          feedback: "Lateral means away from the midline; towards the back is posterior.",
        },
      ],
      correct: "left",
      hints: [
        "In an anterior view the subject faces you.",
        "Their right hand is opposite your left hand.",
      ],
      explanation:
        "The subject faces you, so their right side is on your left. Lateral — away from the midline — on the right thigh is therefore on your left.",
    },
    tags: tags(["orientation", "terminology"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- B. Boundaries
  {
    id: "d-bound-reveal",
    unit: "B. Boundaries",
    title: "Reveal the boundaries",
    required: true,
    objectiveIds: ["o2"],
    body: ["Reveal each boundary in turn. Two are muscles you can see in 3D; one is a ligament."],
    deepDives: [{ structureId: SAR, sections: ["origin", "insertion", "actions", "innervation"] }],
    visual: scene(BONES, front()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the boundaries one at a time.",
      layers: [
        {
          id: "lateral",
          label: "Lateral boundary: sartorius",
          text: "Sartorius runs from the ASIS obliquely across the thigh to the medial side of the knee. Its MEDIAL border forms the lateral boundary of the triangle.",
          visual: scene([...BONES, SAR], front(), {
            highlight: [{ id: SAR, tone: "primary" }],
            guidedLabels: [{ id: SAR }],
          }),
        },
        {
          id: "medial",
          label: "Medial boundary: adductor longus",
          text: "Adductor longus runs from the body of the pubis, just below the pubic tubercle, downwards and laterally to the femur. Its medial border is the medial boundary.",
          visual: scene([...BONES, SAR, AL], front(), {
            highlight: [{ id: AL, tone: "primary" }],
            guidedLabels: [{ id: SAR }, { id: AL }],
          }),
        },
        {
          id: "base",
          label: "Superior boundary (base): inguinal ligament",
          text: "The base is the inguinal ligament, running from the ASIS to the pubic tubercle. It is not modelled in 3D in this dataset, so it is shown in the schematic.",
          visual: diagram("groin-anterior", true, ["inguinal-ligament"]),
        },
        {
          id: "apex",
          label: "Apex",
          text: "The two muscular borders meet inferiorly at the apex, where sartorius crosses over adductor longus. The apex leads into the adductor canal.",
          visual: scene([...BONES, SAR, AL], front([AL]), {
            highlight: [
              { id: SAR, tone: "secondary" },
              { id: AL, tone: "secondary" },
            ],
            guidedLabels: [{ id: SAR }, { id: AL }],
          }),
        },
      ],
    },
    tags: tags(["boundaries", "muscle-attachments"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-bound-identify",
    unit: "B. Boundaries",
    title: "Find the medial boundary",
    required: true,
    objectiveIds: ["o2"],
    visual: scene([...BONES, SAR, AL, ...FLOOR, RF, VM], front(), { labels: "none" }),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Select the muscle whose medial border forms the medial boundary of the triangle.",
      target: AL,
      candidates: [SAR, AL, PEC, RF],
      wrongFeedback: {
        [SAR]: "That is sartorius — its medial border forms the LATERAL boundary.",
        [PEC]: "That is pectineus, part of the floor, lying deep between the two boundaries.",
        [RF]: "That is rectus femoris, lateral to the triangle.",
        [ILI]: "That is iliacus, in the lateral part of the floor.",
        [PSO]: "That is psoas major, in the lateral part of the floor.",
        [VM]: "That is vastus medialis, below the triangle.",
      },
      hints: [
        "The medial boundary is a muscle of the medial (adductor) compartment.",
        "Look for the muscle running from the pubis downwards and laterally.",
      ],
      explanation:
        "Adductor longus arises from the body of the pubis and runs inferolaterally; its medial border bounds the triangle medially.",
    },
    tags: tags(["boundaries", "identification"]),
    sourceIds: SRC,
  },
  {
    id: "d-bound-check",
    unit: "B. Boundaries",
    title: "Check: which border?",
    required: true,
    objectiveIds: ["o2"],
    visual: scene([...BONES, SAR, AL], front(), {
      guidedLabels: [{ id: SAR }],
      highlight: [{ id: SAR, tone: "secondary" }],
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Which border of sartorius forms the lateral boundary of the femoral triangle?",
      options: [
        { id: "medial", text: "Its medial border" },
        {
          id: "lateral",
          text: "Its lateral border",
          feedback: "The lateral border faces away from the triangle.",
        },
        {
          id: "anterior",
          text: "Its anterior surface",
          feedback: "Surfaces contribute to roofs and floors; boundaries are formed by borders.",
        },
      ],
      correct: "medial",
      hints: ["Which edge of sartorius faces the triangle?"],
      explanation:
        "The medial border of sartorius faces the triangle and forms its lateral boundary.",
    },
    tags: tags(["boundaries"]),
    sourceIds: SRC,
  },
  {
    id: "d-bound-apex",
    unit: "B. Boundaries",
    title: "Check: the apex",
    required: true,
    objectiveIds: ["o2"],
    visual: diagram("groin-anterior", true),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Where is the apex of the femoral triangle, and what is it continuous with?",
      options: [
        {
          id: "inferior",
          text: "Inferiorly, where sartorius crosses adductor longus; continuous with the adductor canal",
        },
        {
          id: "superior",
          text: "Superiorly, at the inguinal ligament; continuous with the inguinal canal",
          feedback:
            "The inguinal ligament is the base, not the apex. The inguinal canal lies above the ligament.",
        },
        {
          id: "knee",
          text: "At the knee; continuous with the popliteal fossa",
          feedback:
            "The apex is in the upper thigh. The femoral vessels reach the popliteal fossa only after passing through the adductor canal.",
        },
      ],
      correct: "inferior",
      explanation:
        "The femoral vessels leave the apex to enter the adductor canal, where sartorius covers them.",
    },
    tags: tags(["boundaries", "relationships"]),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- C. Roof and floor
  {
    id: "d-layers-reveal",
    unit: "C. Roof and floor",
    title: "Peel the roof, find the floor",
    required: true,
    objectiveIds: ["o3"],
    body: ["Reveal the layers from superficial to deep."],
    deepDives: [{ structureId: "medley:femoral-triangle", sections: ["roof", "floor"] }],
    visual: scene([SKIN, ...BONES, SAR, AL], front(), { opacity: { [SKIN]: 0.3 } }),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each layer of the roof and the floor.",
      layers: [
        {
          id: "superficial",
          label: "Roof: skin and superficial fascia",
          text: "The roof begins with skin and superficial fascia. The great saphenous vein and the superficial inguinal lymph nodes lie in the superficial fascia.",
          visual: scene([SKIN, ...BONES, SAR, AL, GSV], front(), {
            opacity: { [SKIN]: 0.3 },
            highlight: [{ id: GSV, tone: "secondary" }],
            guidedLabels: [{ id: GSV }],
          }),
        },
        {
          id: "fascia-lata",
          label: "Roof: fascia lata and cribriform fascia",
          text: "Deep to the superficial fascia, the fascia lata — the deep fascia of the thigh — completes the roof. Its saphenous opening is covered by the cribriform fascia, which the great saphenous vein pierces. Neither fascia is modelled in 3D.",
          visual: diagram("triangle-section", true, ["fascia-lata", "cribriform-fascia"]),
        },
        {
          id: "iliopsoas",
          label: "Floor, laterally: iliopsoas",
          text: "Iliacus and psoas major — together iliopsoas — form the lateral part of the floor on their way to the lesser trochanter of the femur.",
          visual: scene([...BONES, ...FLOOR, AL], front(), {
            highlight: [
              { id: ILI, tone: "primary" },
              { id: PSO, tone: "primary" },
            ],
            guidedLabels: [{ id: ILI }, { id: PSO }],
          }),
        },
        {
          id: "pectineus",
          label: "Floor, medially: pectineus",
          text: "Pectineus forms the medial part of the floor.",
          visual: scene([...BONES, ...FLOOR, AL], front(), {
            highlight: [{ id: PEC, tone: "primary" }],
            guidedLabels: [{ id: PEC }],
          }),
        },
        {
          id: "adductor",
          label: "Floor, most medially: adductor longus",
          text: "Adductor longus lies most medially in the floor as well as forming the medial boundary. Some descriptions also include a small part of adductor brevis.",
          visual: scene([...BONES, ...FLOOR, AL], front(), {
            highlight: [{ id: AL, tone: "primary" }],
            guidedLabels: [{ id: AL }, { id: PEC }],
          }),
        },
      ],
    },
    tags: tags(["roof", "floor", "fascia"], ["muscular", "connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-layers-sort",
    unit: "C. Roof and floor",
    title: "Sort roof and floor",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("triangle-section", false),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt:
        "Sort each layer into the roof or the floor of the triangle. Change your mind as often as you like, then check.",
      categories: [
        { id: "roof", label: "Roof" },
        { id: "floor", label: "Floor" },
      ],
      items: [
        { id: "superficial", text: "Skin and superficial fascia" },
        { id: "fascia-lata", text: "Fascia lata" },
        { id: "cribriform", text: "Cribriform fascia" },
        { id: "iliopsoas", text: "Iliopsoas" },
        { id: "pectineus", text: "Pectineus" },
      ],
      answer: {
        superficial: "roof",
        "fascia-lata": "roof",
        cribriform: "roof",
        iliopsoas: "floor",
        pectineus: "floor",
      },
      itemFeedback: {
        cribriform:
          "It covers the saphenous opening in the fascia lata, so it is part of the roof.",
        iliopsoas: "It lies deep to the vessels, in the floor.",
        pectineus: "It lies deep to the femoral vein, in the floor.",
        "fascia-lata": "It is the deep fascia covering the triangle: the roof.",
        superficial: "Everything superficial to the fascia lata belongs to the roof.",
      },
      hints: ["The roof is superficial to the contents; the floor is deep to them."],
      explanation:
        "Roof: skin, superficial fascia and fascia lata (with the cribriform fascia over the saphenous opening). Floor: iliopsoas laterally, pectineus medially (and adductor longus most medially).",
    },
    tags: tags(["roof", "floor"], ["muscular", "connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-layers-depth",
    unit: "C. Roof and floor",
    title: "Check: vessels and floor",
    required: true,
    objectiveIds: ["o3", "o6"],
    body: ["Rotate the model to compare depths before answering."],
    visual: scene(
      [...BONES, ...FLOOR, FA, FV],
      { view: "oblique", focus: [PEC], margin: 1.9 },
      {
        guidedLabels: [{ id: PEC }],
      },
    ),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "How do the femoral vessels lie relative to pectineus in the triangle?",
      options: [
        { id: "anterior", text: "Anterior (superficial) to it" },
        {
          id: "posterior",
          text: "Posterior (deep) to it",
          feedback: "Pectineus is part of the floor, so the vessels lie on it — in front of it.",
        },
        {
          id: "within",
          text: "Within the muscle",
          feedback: "The vessels lie in the fascial space of the triangle, not inside a muscle.",
        },
      ],
      correct: "anterior",
      explanation:
        "The floor muscles lie deep to the contents: the femoral vessels rest on pectineus and iliopsoas.",
    },
    tags: tags(["floor", "relationships"], ["muscular", "arterial", "venous"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- D. Contents
  {
    id: "d-contents-reveal",
    unit: "D. Neurovascular contents",
    title: "Reveal the contents",
    required: true,
    objectiveIds: ["o4"],
    body: ["Reveal the contents from lateral to medial."],
    deepDives: [
      { structureId: FA, sections: ["origin", "course", "branches"] },
      { structureId: FV, sections: ["formation", "tributaries"] },
      { structureId: "medley:deep-femoral-artery", sections: ["origin", "course"] },
    ],
    visual: scene([...BONES, ...FLOOR, AL], front()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each content in turn.",
      layers: [
        {
          id: "nerve",
          label: "Femoral nerve",
          text: "The femoral nerve enters the thigh deep to the inguinal ligament, lying on iliopsoas. It is the most lateral of the main contents and soon divides into many branches.",
          visual: scene([...BONES, ...FLOOR, AL, FN], front(), {
            highlight: [{ id: FN, tone: "primary" }],
            guidedLabels: [{ id: FN }],
          }),
        },
        {
          id: "artery",
          label: "Femoral artery",
          text: "The femoral artery continues the external iliac artery behind the inguinal ligament, at the mid-inguinal point. It lies medial to the nerve.",
          visual: scene([...BONES, ...FLOOR, AL, FN, FA], front(), {
            highlight: [{ id: FA, tone: "primary" }],
            guidedLabels: [{ id: FN }, { id: FA }],
          }),
        },
        {
          id: "vein",
          label: "Femoral vein",
          text: "The femoral vein lies medial to the artery. Towards the apex it passes behind the artery.",
          visual: scene([...BONES, ...FLOOR, AL, ...CONTENTS], front(), {
            highlight: [{ id: FV, tone: "primary" }],
            guidedLabels: [{ id: FN }, { id: FA }, { id: FV }],
          }),
        },
        {
          id: "canal",
          label: "Femoral canal and lymphatics",
          text: "Medial to the vein lies the femoral canal: a short space containing lymphatic vessels, fat and usually a deep inguinal lymph node. It has no 3D model here.",
          visual: diagram("groin-anterior", true, ["femoral-canal"]),
        },
        {
          id: "saphenous",
          label: "Great saphenous vein",
          text: "The great saphenous vein passes through the saphenous opening to join the femoral vein a few centimetres below the inguinal ligament.",
          visual: scene([...BONES, ...FLOOR, AL, ...CONTENTS, GSV], front(), {
            highlight: [{ id: GSV, tone: "secondary" }],
            guidedLabels: [{ id: GSV }, { id: FV }],
          }),
        },
      ],
    },
    tags: tags(["contents", "vessel-courses"], ["arterial", "venous", "nervous", "lymphatic"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-contents-order",
    unit: "D. Neurovascular contents",
    title: "Order the contents",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([...BONES, ...FLOOR, ...CONTENTS], front(), { labels: "selected" }),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt:
        "Arrange the main contents from lateral to medial. Use the arrow buttons to move an item.",
      items: [
        { id: "nerve", text: "Femoral nerve" },
        { id: "artery", text: "Femoral artery" },
        { id: "vein", text: "Femoral vein" },
        { id: "canal", text: "Femoral canal (lymphatics)" },
      ],
      initialOrder: ["vein", "canal", "nerve", "artery"],
      correctOrder: ["nerve", "artery", "vein", "canal"],
      startLabel: "Lateral",
      endLabel: "Medial",
      hints: [
        "Start with the content that lies outside the femoral sheath.",
        "The vein is medial to the artery.",
        "The space — the canal — is the most medial.",
      ],
      explanation:
        "From lateral to medial: Nerve, Artery, Vein, then the canal (an Empty space with Lymphatics) — often remembered as NAVEL.",
    },
    tags: tags(["contents", "relationships"], ["arterial", "venous", "nervous", "lymphatic"]),
    sourceIds: SRC,
  },
  {
    id: "d-contents-identify",
    unit: "D. Neurovascular contents",
    title: "Find the femoral vein",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([...BONES, ...FLOOR, AL, ...CONTENTS, GSV], front(), { labels: "none" }),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Select the femoral vein.",
      target: FV,
      candidates: [FN, FA, FV, GSV],
      wrongFeedback: {
        [FA]: "That is the femoral artery — the vein lies immediately medial to it.",
        [FN]: "That is the femoral nerve, the most lateral content.",
        [GSV]: "That is the great saphenous vein, a superficial vein that joins the femoral vein.",
      },
      hints: ["Find the artery first.", "The vein is the next structure medially."],
      explanation:
        "The femoral vein lies medial to the femoral artery, between the artery and the femoral canal.",
    },
    tags: tags(["contents", "identification"], ["venous"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- E. Femoral sheath
  {
    id: "d-sheath-explain",
    unit: "E. Femoral sheath",
    title: "The femoral sheath",
    required: true,
    objectiveIds: ["o5"],
    body: [
      "The femoral sheath is a funnel-shaped fascial sleeve, about 3–4 cm long, around the upper parts of the femoral vessels. It is a downward extension of abdominal fascia: transversalis fascia in front, iliac fascia behind.",
      "Two septa divide it into three compartments: lateral (femoral artery, with the femoral branch of the genitofemoral nerve), intermediate (femoral vein) and medial — the femoral canal (lymphatics, fat and a deep inguinal lymph node).",
      "The femoral nerve is NOT inside the sheath. It lies lateral to it, behind the iliac fascia.",
    ],
    significance:
      "The sheath lets the vessels glide beneath the inguinal ligament during hip movements, and the canal gives the femoral vein room to expand. The canal's upper opening, the femoral ring, is where a femoral hernia can enter.",
    visual: diagram("triangle-section", true, [
      "anterior-wall",
      "posterior-wall",
      "lateral-compartment",
      "intermediate-compartment",
      "medial-compartment",
    ]),
    activity: {
      template: "confirm",
      completion: "confirm",
      prompt: "Study the section, then continue.",
      confirmLabel: "I've studied the sheath",
    },
    tags: tags(
      ["femoral-sheath", "compartments"],
      ["connective", "arterial", "venous", "lymphatic"],
    ),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-sheath-region",
    unit: "E. Femoral sheath",
    title: "Find the vein's compartment",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("triangle-section", false),
    activity: {
      template: "identify_image_region",
      completion: "correct-or-solution",
      prompt: "In this section, select the compartment that contains the femoral vein.",
      diagramId: "triangle-section",
      target: "intermediate-compartment",
      wrongFeedback: {
        "lateral-compartment": "The lateral compartment holds the femoral artery.",
        "medial-compartment": "The medial compartment is the femoral canal.",
        "femoral-nerve": "That is the femoral nerve, outside the sheath.",
      },
      hints: [
        "The sheath has three compartments.",
        "The vein is between the artery and the canal.",
      ],
      explanation:
        "The femoral vein occupies the intermediate compartment, between the artery laterally and the canal medially.",
    },
    tags: tags(["femoral-sheath", "compartments"], ["venous", "connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-sheath-sort",
    unit: "E. Femoral sheath",
    title: "Inside or outside the sheath?",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("triangle-section", false),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each structure: inside the femoral sheath or outside it?",
      categories: [
        { id: "inside", label: "Inside the sheath" },
        { id: "outside", label: "Outside the sheath" },
      ],
      items: [
        { id: "artery", text: "Femoral artery" },
        { id: "vein", text: "Femoral vein" },
        { id: "lymph", text: "Lymphatic vessels of the femoral canal" },
        { id: "nerve", text: "Femoral nerve" },
        { id: "genitofemoral", text: "Femoral branch of the genitofemoral nerve" },
        { id: "lfcn", text: "Lateral femoral cutaneous nerve" },
      ],
      answer: {
        artery: "inside",
        vein: "inside",
        lymph: "inside",
        nerve: "outside",
        genitofemoral: "inside",
        lfcn: "outside",
      },
      itemFeedback: {
        nerve:
          "The femoral nerve runs behind the iliac fascia, so it stays outside the sheath, lateral to it.",
        genitofemoral:
          "The femoral branch of the genitofemoral nerve travels in the lateral compartment with the artery before piercing the sheath.",
        lfcn: "The lateral femoral cutaneous nerve enters the thigh near the ASIS, well lateral to the sheath.",
        lymph: "The canal is the sheath's medial compartment.",
        artery: "The artery fills the lateral compartment.",
        vein: "The vein fills the intermediate compartment.",
      },
      hints: [
        "Only one of the three main contents is outside.",
        "Think about which side of the iliac fascia each structure is on.",
      ],
      explanation:
        "Inside: femoral artery and the femoral branch of the genitofemoral nerve (lateral), femoral vein (intermediate), lymphatics of the canal (medial). Outside: the femoral nerve and the lateral femoral cutaneous nerve.",
    },
    tags: tags(["femoral-sheath", "compartments"], ["nervous", "arterial", "venous", "lymphatic"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-sheath-why",
    unit: "E. Femoral sheath",
    title: "Check: why is the nerve outside?",
    required: true,
    objectiveIds: ["o5", "o6"],
    visual: diagram("triangle-section", true, ["posterior-wall", "femoral-nerve"]),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Why does the femoral nerve lie outside the femoral sheath?",
      options: [
        {
          id: "fascia",
          text: "It descends behind the iliac fascia, which forms the sheath's posterior wall",
        },
        {
          id: "obturator",
          text: "It enters the thigh through the obturator canal",
          feedback: "That is the route of the obturator nerve.",
        },
        {
          id: "canal",
          text: "It passes through the femoral canal",
          feedback:
            "The canal is the sheath's medial compartment and contains lymphatics, not the nerve.",
        },
      ],
      correct: "fascia",
      explanation:
        "The nerve runs in the groove between psoas major and iliacus, deep to the iliac fascia. The sheath is formed in front of that layer, so the nerve stays outside it, lateral to the artery.",
    },
    tags: tags(["femoral-sheath", "relationships"], ["nervous", "connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-sheath-canal",
    unit: "E. Femoral sheath",
    title: "Check: the femoral canal",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("groin-anterior", true, ["femoral-canal"]),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "What does the femoral canal allow?",
      options: [
        { id: "expand", text: "Room for the femoral vein to expand when venous return increases" },
        {
          id: "nerve",
          text: "Passage of the femoral nerve into the thigh",
          feedback: "The nerve lies outside the sheath, lateral to the artery.",
        },
        {
          id: "gsv",
          text: "A route for the great saphenous vein into the abdomen",
          feedback:
            "The great saphenous vein ends by joining the femoral vein below the inguinal ligament.",
        },
      ],
      correct: "expand",
      explanation:
        "The loosely filled canal lets the femoral vein distend — for example when venous return increases or intra-abdominal pressure rises. Its upper opening, the femoral ring, is a weak point where a femoral hernia can occur.",
    },
    tags: tags(["femoral-canal", "functional-significance"], ["venous", "lymphatic"]),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- F. Functional significance
  {
    id: "d-function-reveal",
    unit: "F. Functional significance",
    title: "Follow the femoral nerve",
    required: true,
    objectiveIds: ["o6", "o7"],
    body: ["Follow the nerve from the abdomen to the muscles and skin it supplies."],
    deepDives: [
      {
        structureId: FN,
        sections: ["rootValues", "course", "branches", "motorDistribution", "sensoryDistribution"],
      },
    ],
    visual: scene([...BONES, PSO, ILI, FN], { view: "anterior", focus: [FN] }),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the course and distribution of the femoral nerve.",
      layers: [
        {
          id: "course",
          label: "Course into the thigh",
          text: "The femoral nerve (L2–L4) forms within psoas major, emerges from its lateral border and runs between psoas and iliacus to pass deep to the inguinal ligament.",
          visual: scene(
            [...BONES, PSO, ILI, FN],
            { view: "anterior", focus: [FN] },
            {
              highlight: [{ id: FN, tone: "primary" }],
              guidedLabels: [{ id: FN }, { id: PSO }, { id: ILI }],
            },
          ),
        },
        {
          id: "hip",
          label: "Hip flexors",
          text: "It supplies iliacus (in the abdomen), pectineus and sartorius.",
          visual: scene([...BONES, PSO, ILI, PEC, SAR, FN], front(), {
            highlight: [
              { id: ILI, tone: "primary" },
              { id: PEC, tone: "primary" },
              { id: SAR, tone: "primary" },
            ],
            guidedLabels: [{ id: ILI }, { id: PEC }, { id: SAR }],
          }),
        },
        {
          id: "knee",
          label: "Knee extensors",
          text: "Its largest motor role is the quadriceps femoris — rectus femoris and the three vasti — which extend the knee.",
          visual: scene(
            [...BONES, FN, RF, VM, VL, VI],
            { view: "anterior", focus: [RF, VM] },
            {
              highlight: [
                { id: RF, tone: "primary" },
                { id: VM, tone: "primary" },
                { id: VL, tone: "primary" },
                { id: VI, tone: "primary" },
              ],
              guidedLabels: [{ id: RF }, { id: VM }, { id: VL }],
            },
          ),
        },
        {
          id: "skin",
          label: "Skin",
          text: "Its anterior cutaneous branches supply the skin of the front and medial side of the thigh; its saphenous branch continues to the medial leg and foot.",
          visual: diagram("femoral-territories", true, ["anterior-thigh", "medial-leg"]),
        },
      ],
    },
    tags: tags(["nerve-courses", "innervation"], ["nervous", "muscular"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-function-match",
    unit: "F. Functional significance",
    title: "Match branches to targets",
    required: true,
    objectiveIds: ["o6", "o7"],
    visual: scene(
      [...BONES, FN, RF, VM, VL, SAR],
      { view: "anterior", focus: [RF, VM] },
      {
        labels: "selected",
      },
    ),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each branch of the femoral nerve with what it supplies.",
      prompts: [
        { id: "quadriceps", text: "Muscular branches to quadriceps femoris" },
        { id: "saphenous", text: "Saphenous nerve" },
        { id: "anterior-cutaneous", text: "Anterior cutaneous branches" },
        { id: "sartorius", text: "Branch to sartorius" },
      ],
      options: [
        { id: "extend", text: "The main extensors of the knee" },
        { id: "medial-leg", text: "Skin of the medial leg and foot" },
        { id: "thigh-skin", text: "Skin of the anterior and medial thigh" },
        { id: "flex-both", text: "A muscle that flexes both hip and knee" },
      ],
      answer: {
        quadriceps: "extend",
        saphenous: "medial-leg",
        "anterior-cutaneous": "thigh-skin",
        sartorius: "flex-both",
      },
      itemFeedback: {
        saphenous:
          "The saphenous nerve is purely sensory and continues past the knee to the medial leg.",
        sartorius: "Sartorius crosses both joints: it flexes the hip and the knee.",
      },
      explanation:
        "Quadriceps extends the knee; sartorius flexes hip and knee; the anterior cutaneous branches supply the anterior and medial thigh; the saphenous nerve supplies the medial leg and foot.",
    },
    tags: tags(["innervation", "muscle-actions"], ["nervous", "muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-function-reflex",
    unit: "F. Functional significance",
    title: "Check: the reflex",
    required: true,
    objectiveIds: ["o7"],
    visual: scene([...BONES, FN, RF, VM, VL, VI], { view: "anterior", focus: [RF, VM] }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Which tendon reflex depends on the femoral nerve?",
      options: [
        { id: "patellar", text: "Patellar (knee-jerk) reflex" },
        {
          id: "ankle",
          text: "Ankle (calcaneal tendon) reflex",
          feedback: "The ankle reflex depends on the tibial nerve (S1).",
        },
        {
          id: "plantar",
          text: "Plantar response",
          feedback:
            "The plantar response assesses the corticospinal pathway, not the femoral nerve.",
        },
      ],
      correct: "patellar",
      explanation:
        "Tapping the patellar ligament stretches quadriceps. Both the sensory and the motor fibres of this reflex run in the femoral nerve (mainly L3–L4).",
    },
    tags: tags(["innervation", "functional-significance"], ["nervous"]),
    sourceIds: SRC,
  },
];

// ============================================================================ Interact

const INTERACT: StepDef[] = [
  {
    id: "i-unlabel-sartorius",
    title: "Name the highlighted muscle (1)",
    required: true,
    objectiveIds: ["o2"],
    visual: scene([...BONES, SAR, AL, ...FLOOR, RF], front(), {
      labels: "none",
      highlight: [{ id: SAR, tone: "primary" }],
    }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: SAR,
      accepted: ["sartorius", "sartorius muscle", "tailor's muscle", "tailors muscle"],
      wrongFeedback: {
        "rectus femoris":
          "Rectus femoris runs straight down the front of the thigh; this muscle runs obliquely.",
        "adductor longus": "Adductor longus starts at the pubis; this muscle starts at the ASIS.",
      },
      hints: [
        "It is the longest muscle in the body.",
        "It runs from the ASIS to the medial side of the knee.",
      ],
      explanation: "Sartorius — its medial border is the lateral boundary of the femoral triangle.",
    },
    tags: tags(["boundaries", "identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-unlabel-adductor",
    title: "Name the highlighted muscle (2)",
    required: true,
    objectiveIds: ["o2"],
    visual: scene([...BONES, SAR, AL, ...FLOOR, AB], front(), {
      labels: "none",
      highlight: [{ id: AL, tone: "primary" }],
    }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: AL,
      accepted: ["adductor longus", "adductor longus muscle"],
      wrongFeedback: {
        pectineus: "Pectineus lies above and lateral to this muscle, deeper in the floor.",
        "adductor brevis": "Adductor brevis lies deep to this muscle.",
        "adductor magnus": "Adductor magnus is the largest and deepest adductor.",
        gracilis: "Gracilis is the slender, most medial muscle of the thigh.",
      },
      hints: [
        "It is a muscle of the medial compartment.",
        "Its medial border is the medial boundary of the triangle.",
      ],
      explanation:
        "Adductor longus — the medial boundary of the femoral triangle and the most medial part of its floor.",
    },
    tags: tags(["boundaries", "identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-label-contents",
    title: "Label the numbered structures",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([...BONES, ...FLOOR, AL, ...CONTENTS, GSV], front(), { labels: "none" }),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered marker its name. One label in the bank is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: FV },
        { id: "m2", ref: FN },
        { id: "m3", ref: GSV },
        { id: "m4", ref: FA },
      ],
      labels: [
        { id: "nerve", text: "Femoral nerve" },
        { id: "artery", text: "Femoral artery" },
        { id: "vein", text: "Femoral vein" },
        { id: "gsv", text: "Great saphenous vein" },
        { id: "dfa", text: "Deep femoral artery" },
      ],
      answer: { m1: "vein", m2: "nerve", m3: "gsv", m4: "artery" },
      hints: [
        "Work from lateral to medial.",
        "One of the veins is superficial and joins the other from below.",
      ],
      explanation:
        "Lateral to medial: femoral nerve (2), artery (4), vein (1); the great saphenous vein (3) joins the femoral vein from below. The deep femoral artery is not modelled in this dataset.",
    },
    tags: tags(["contents", "identification"], ["nervous", "arterial", "venous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-assemble-walls",
    title: "Rebuild the walls",
    required: true,
    objectiveIds: ["o2", "o3"],
    body: ["Selecting a muscle shows it in place. Deselect it to remove it again."],
    visual: scene([...BONES, ...CONTENTS], front(), { labels: "selected" }),
    activity: {
      template: "assemble_scene",
      completion: "correct-or-solution",
      prompt:
        "Rebuild the femoral triangle around its contents: select every muscle that forms one of its boundaries or its floor.",
      candidates: [SAR, AL, ILI, PSO, PEC, RF, VM, TFL],
      required: [SAR, AL, ILI, PSO, PEC],
      itemFeedback: {
        [SAR]: "Sartorius belongs: its medial border is the lateral boundary.",
        [AL]: "Adductor longus belongs: it is the medial boundary and the most medial part of the floor.",
        [ILI]: "Iliacus belongs: with psoas it forms the lateral floor.",
        [PSO]: "Psoas major belongs: with iliacus it forms the lateral floor.",
        [PEC]: "Pectineus belongs: it forms the medial floor.",
        [RF]: "Rectus femoris does not belong: it lies lateral to the triangle.",
        [VM]: "Vastus medialis does not belong: it lies below the apex, alongside the adductor canal.",
        [TFL]: "Tensor fasciae latae does not belong: it is on the lateral side of the hip.",
      },
      hints: ["Two boundaries are muscles.", "The floor has three muscles in this list."],
      explanation:
        "Boundaries: sartorius (lateral) and adductor longus (medial). Floor: iliacus and psoas major laterally, pectineus medially, with adductor longus most medially.",
    },
    tags: tags(["boundaries", "floor", "reconstruction"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-order-floor",
    title: "Order the floor",
    required: true,
    objectiveIds: ["o3"],
    visual: scene([...BONES, ...FLOOR, AL], front(), { labels: "none" }),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt: "Order the floor muscles from lateral to medial.",
      items: [
        { id: "iliopsoas", text: "Iliopsoas" },
        { id: "pectineus", text: "Pectineus" },
        { id: "adductor-longus", text: "Adductor longus" },
      ],
      initialOrder: ["adductor-longus", "iliopsoas", "pectineus"],
      correctOrder: ["iliopsoas", "pectineus", "adductor-longus"],
      startLabel: "Lateral",
      endLabel: "Medial",
      hints: ["The floor muscle nearest the hip joint is the most lateral."],
      explanation:
        "Iliopsoas lies laterally, pectineus in the middle and adductor longus most medially.",
    },
    tags: tags(["floor", "relationships"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-sheath-compartments",
    title: "Place each content in its compartment",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("triangle-section", false),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Place each structure in its compartment of the femoral sheath, or outside it.",
      categories: [
        { id: "lateral", label: "Lateral compartment" },
        { id: "intermediate", label: "Intermediate compartment" },
        { id: "medial", label: "Medial compartment (canal)" },
        { id: "outside", label: "Outside the sheath" },
      ],
      items: [
        { id: "artery", text: "Femoral artery" },
        { id: "genitofemoral", text: "Femoral branch of the genitofemoral nerve" },
        { id: "vein", text: "Femoral vein" },
        { id: "node", text: "Deep inguinal lymph node" },
        { id: "nerve", text: "Femoral nerve" },
      ],
      answer: {
        artery: "lateral",
        genitofemoral: "lateral",
        vein: "intermediate",
        node: "medial",
        nerve: "outside",
      },
      itemFeedback: {
        genitofemoral: "It accompanies the artery in the lateral compartment.",
        node: "The canal holds lymphatics, fat and usually a deep inguinal node.",
        nerve: "The nerve lies lateral to the sheath, behind the iliac fascia.",
      },
      explanation:
        "Lateral: femoral artery and the femoral branch of the genitofemoral nerve. Intermediate: femoral vein. Medial (femoral canal): lymphatics and a deep inguinal node. The femoral nerve is outside.",
    },
    tags: tags(
      ["femoral-sheath", "compartments"],
      ["arterial", "venous", "nervous", "lymphatic"],
      "intermediate",
    ),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "i-orient-lateral",
    title: "Rotate to the lateral side",
    required: true,
    objectiveIds: ["o1"],
    visual: scene(
      [...BONES, SAR, AL, ...FLOOR, RF, VM, ...CONTENTS],
      { view: "left-lateral", focus: [PEC], margin: 1.9 },
      {
        labels: "none",
      },
    ),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt:
        "You start on the medial side. Rotate until you are looking at the lateral side of the right thigh.",
      target: "right-lateral",
      toleranceDeg: 30,
      targetDescription: "the lateral side of the right thigh",
      hints: ["Lateral is the side furthest from the midline.", "Turn the model half-way round."],
      explanation:
        "The lateral side of the right thigh faces the subject's right; from here rectus femoris and the hip are nearest to you.",
    },
    tags: tags(["orientation"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-identify-medial-view",
    title: "Find the artery from the medial side",
    required: true,
    objectiveIds: ["o4", "o6"],
    visual: scene(
      [...BONES, ...FLOOR, AL, ...CONTENTS, GSV],
      { view: "left-lateral", focus: [PEC], margin: 1.9 },
      {
        labels: "none",
      },
    ),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "From this medial view, select the femoral artery. Rotate if you need to.",
      target: FA,
      candidates: [FA, FV, FN, GSV],
      wrongFeedback: {
        [FV]: "That is the femoral vein — from the medial side it is nearer to you than the artery.",
        [FN]: "That is the femoral nerve, lateral to the artery and furthest from you here.",
        [GSV]: "That is the great saphenous vein, superficial and medial.",
      },
      hints: [
        "From the medial side, the most medial vessel is nearest to you.",
        "The artery lies just lateral to the vein.",
      ],
      explanation:
        "From the medial side the femoral vein is nearest; the femoral artery lies just beyond it, with the nerve further lateral.",
    },
    tags: tags(["identification-multiple-views", "contents"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-match-relations",
    title: "Match structures and relationships",
    required: true,
    objectiveIds: ["o6"],
    visual: scene([...BONES, ...FLOOR, AL, SAR, ...CONTENTS, GSV], front(), { labels: "selected" }),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each structure with the relationship that describes it.",
      prompts: [
        { id: "nerve", text: "Femoral nerve" },
        { id: "artery", text: "Femoral artery" },
        { id: "vein", text: "Femoral vein" },
        { id: "canal", text: "Femoral canal" },
        { id: "sartorius", text: "Sartorius" },
      ],
      options: [
        { id: "outside", text: "Lies outside the sheath, lateral to the artery" },
        { id: "profunda", text: "Gives rise to the deep femoral artery in the triangle" },
        { id: "gsv", text: "Receives the great saphenous vein" },
        { id: "lymph", text: "Contains lymphatics and a deep inguinal node" },
        { id: "covers", text: "Covers the vessels as they leave the apex" },
      ],
      answer: {
        nerve: "outside",
        artery: "profunda",
        vein: "gsv",
        canal: "lymph",
        sartorius: "covers",
      },
      explanation:
        "The nerve is outside the sheath; the artery gives off the deep femoral artery; the vein receives the great saphenous vein; the canal holds lymphatics; sartorius covers the vessels in the adductor canal.",
    },
    tags: tags(
      ["relationships"],
      ["arterial", "venous", "nervous", "lymphatic", "muscular"],
      "intermediate",
    ),
    sourceIds: SRC,
  },
  {
    id: "i-label-diagram",
    title: "Label the landmarks",
    required: true,
    objectiveIds: ["o1", "o2"],
    visual: diagram("groin-anterior", false),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt:
        "Give each numbered point on the schematic its name. One label in the bank is not used.",
      surface: { kind: "diagram", diagramId: "groin-anterior" },
      anchors: [
        { id: "p1", ref: "pubic-tubercle" },
        { id: "p2", ref: "apex" },
        { id: "p3", ref: "asis" },
        { id: "p4", ref: "inguinal-ligament" },
      ],
      labels: [
        { id: "asis", text: "Anterior superior iliac spine" },
        { id: "tubercle", text: "Pubic tubercle" },
        { id: "ligament", text: "Inguinal ligament" },
        { id: "apex", text: "Apex of the femoral triangle" },
        { id: "adductor-tubercle", text: "Adductor tubercle" },
      ],
      answer: { p1: "tubercle", p2: "apex", p3: "asis", p4: "ligament" },
      hints: [
        "Lateral is on the left of this anterior view.",
        "The ligament runs between the two bony points.",
      ],
      explanation:
        "The inguinal ligament (4) runs from the ASIS (3) to the pubic tubercle (1); the apex (2) points down the thigh. The adductor tubercle is on the femur, just above the knee.",
    },
    tags: tags(
      ["landmarks", "boundaries", "alternative-representations"],
      ["skeletal", "connective"],
      "intermediate",
    ),
    sourceIds: SRC_DIAGRAM,
  },
];

// ============================================================================ Apply

const APPLY: StepDef[] = [
  {
    id: "a-nerve-artery",
    title: "Lateral to the pulse",
    required: true,
    objectiveIds: ["o6"],
    body: [
      "The femoral pulse is felt just below the inguinal ligament, at the mid-inguinal point.",
    ],
    visual: scene([...BONES, ...FLOOR, AL, ...CONTENTS, GSV, LFCN], front(), {
      labels: "guided",
      guidedLabels: [{ id: FA, text: "Femoral pulse" }],
      highlight: [{ id: FA, tone: "secondary" }],
    }),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Select the structure that lies immediately lateral to the pulsating artery.",
      target: FN,
      candidates: [FN, FV, LFCN, GSV],
      wrongFeedback: {
        [FV]: "The femoral vein lies medial to the pulse, not lateral.",
        [LFCN]:
          "That is the lateral femoral cutaneous nerve, entering the thigh near the ASIS — much further lateral.",
        [GSV]: "That is the great saphenous vein, superficial and medial.",
      },
      hints: ["Recall the lateral-to-medial order of the contents."],
      explanation:
        "The femoral nerve lies immediately lateral to the femoral artery, outside the femoral sheath — so groin injuries near the pulse can involve the nerve as well as the vessels.",
    },
    tags: tags(["relationships", "clinical"], ["nervous", "arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-artery-vein",
    title: "Medial to the pulse",
    required: true,
    objectiveIds: ["o6"],
    visual: scene([...BONES, ...FLOOR, AL, FA, FV], front(), {
      guidedLabels: [{ id: FA, text: "Femoral pulse" }],
      highlight: [{ id: FA, tone: "secondary" }],
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "Just below the inguinal ligament, where does the femoral vein lie relative to the femoral pulse?",
      options: [
        { id: "medial", text: "Immediately medial to it" },
        {
          id: "lateral",
          text: "Immediately lateral to it",
          feedback: "Lateral to the pulse is the femoral nerve.",
        },
        {
          id: "anterior",
          text: "Directly in front of it",
          feedback:
            "In the upper triangle the vein lies beside the artery, medially. It moves behind the artery only towards the apex.",
        },
      ],
      correct: "medial",
      explanation:
        "The vein lies medial to the artery in the femoral sheath — the anatomical reason the vein is sought just medial to the pulse. Towards the apex it spirals behind the artery.",
    },
    tags: tags(["relationships", "clinical"], ["arterial", "venous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-apex-relationship",
    title: "Behind the artery at the apex",
    required: true,
    objectiveIds: ["o6"],
    body: ["Rotate the model to look at the vessels near the apex from the side."],
    visual: scene(
      [...BONES, AL, SAR, FA, FV, DFV, FN],
      { view: "right-lateral", focus: [AL], margin: 1.4 },
      {
        labels: "guided",
        guidedLabels: [{ id: FA }],
        opacity: { [SAR]: 0.3, [AL]: 0.5 },
      },
    ),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "Near the apex of the triangle, select the vessel that lies directly behind the femoral artery.",
      target: FV,
      candidates: [FV, DFV, FN],
      wrongFeedback: {
        [DFV]: "That is the deep femoral vein, a deeper tributary lying more laterally.",
        [FN]: "That is the femoral nerve, lateral to the vessels.",
      },
      hints: [
        "In the upper triangle the vein is medial to the artery.",
        "Follow that vein down towards the apex.",
      ],
      explanation:
        "The femoral vein starts medial to the artery and passes behind it towards the apex, so in the adductor canal the vein lies posterior to the artery.",
    },
    tags: tags(["relationships", "vessel-courses"], ["arterial", "venous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "a-medial-walk",
    title: "Moving medially from the pulse",
    required: true,
    objectiveIds: ["o5", "o6"],
    visual: diagram("femoral-ring", false),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt:
        "Starting at the femoral pulse and moving medially just below the inguinal ligament, put these in the order you would meet them.",
      items: [
        { id: "artery", text: "Femoral artery" },
        { id: "vein", text: "Femoral vein" },
        { id: "canal", text: "Femoral canal" },
        { id: "lacunar", text: "Lacunar ligament" },
      ],
      initialOrder: ["canal", "lacunar", "artery", "vein"],
      correctOrder: ["artery", "vein", "canal", "lacunar"],
      startLabel: "At the pulse",
      endLabel: "Most medial",
      hints: [
        "The canal is the medial compartment of the sheath.",
        "A ligament closes the medial side of the femoral ring.",
      ],
      explanation:
        "From the pulse: artery, vein, then the femoral canal, whose ring is bounded medially by the lacunar ligament.",
    },
    tags: tags(
      ["relationships", "femoral-ring"],
      ["arterial", "venous", "connective"],
      "intermediate",
    ),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "a-hernia-case",
    title: "Case: a lump in the groin",
    required: true,
    objectiveIds: ["o5", "o7"],
    significance:
      "Anatomy only: this case explains why a femoral hernia sits where it does and why it is prone to strangulation. It is not diagnostic or management training.",
    visual: {
      kind: "diagram",
      diagramId: "femoral-ring",
      labels: false,
      revealAfter: ["hernia-sac"],
    },
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind this presentation.",
      case: {
        title: "A lump in the groin",
        context:
          "A 68-year-old woman has a painful lump in her right groin that she cannot push back. It lies just below the inguinal ligament.",
        findings: [
          "Tender swelling below and lateral to the pubic tubercle",
          "Cannot be reduced",
          "Abdominal cramps and vomiting since yesterday",
        ],
      },
      questions: [
        {
          id: "opening",
          template: "identify_image_region",
          completion: "correct-or-solution",
          prompt:
            "Select the opening through which the abdominal contents have most likely passed.",
          diagramId: "femoral-ring",
          target: "femoral-ring",
          wrongFeedback: {
            "inguinal-ligament":
              "The ligament forms the anterior boundary of the opening; the hernia passes beneath it.",
            "lacunar-ligament": "The lacunar ligament forms the medial boundary of the opening.",
            "femoral-vein": "The vein forms the lateral boundary; the hernia lies medial to it.",
            "pubic-tubercle": "The tubercle is a landmark: this lump lies below and lateral to it.",
            "pectineal-ligament":
              "The pectineal ligament forms the posterior boundary of the opening.",
          },
          hints: [
            "The lump is below the inguinal ligament.",
            "Look for the opening at the top of the femoral canal.",
          ],
          explanation:
            "The femoral ring, the upper opening of the femoral canal: bounded by the inguinal ligament in front, the pectineal ligament behind, the lacunar ligament medially and the femoral vein laterally.",
        },
        {
          id: "lateral",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Which structure lies immediately lateral to the hernia in the femoral canal?",
          options: [
            { id: "vein", text: "Femoral vein" },
            {
              id: "artery",
              text: "Femoral artery",
              feedback: "The artery is lateral to the vein, one compartment further away.",
            },
            {
              id: "nerve",
              text: "Femoral nerve",
              feedback: "The nerve is outside the sheath, lateral to the artery.",
            },
          ],
          correct: "vein",
          explanation:
            "The canal is the medial compartment of the sheath, so the femoral vein lies immediately lateral to it.",
        },
        {
          id: "strangulation",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why is a femoral hernia particularly likely to become strangulated?",
          options: [
            {
              id: "rigid",
              text: "The femoral ring is small and bounded by firm structures, especially the sharp lacunar ligament medially",
            },
            {
              id: "nerve",
              text: "The femoral nerve in the canal compresses it",
              feedback: "The nerve lies outside the sheath, not in the canal.",
            },
            {
              id: "muscle",
              text: "It passes through muscle that contracts around it",
              feedback: "The ring is bounded by ligaments and the vein, not by muscle.",
            },
          ],
          correct: "rigid",
          explanation:
            "The ring is narrow and its boundaries do not stretch, so herniated contents are easily constricted.",
        },
        {
          id: "tubercle",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "How does the position of the lump help distinguish it from an inguinal hernia?",
          options: [
            {
              id: "below-lateral",
              text: "A femoral hernia lies below and lateral to the pubic tubercle; an inguinal hernia emerges above and medial to it",
            },
            {
              id: "reverse",
              text: "A femoral hernia lies above and medial to the pubic tubercle; an inguinal hernia below and lateral",
              feedback: "This is reversed: the femoral canal is below the inguinal ligament.",
            },
            {
              id: "same",
              text: "Both appear in the same place relative to the pubic tubercle",
              feedback:
                "The pubic tubercle is a useful landmark precisely because their positions differ.",
            },
          ],
          correct: "below-lateral",
          explanation:
            "The femoral canal opens below the inguinal ligament, lateral to the pubic tubercle; the superficial inguinal ring is above and medial to it. Large hernias can blur this distinction.",
        },
      ],
      explanation: "The femoral ring is the anatomical key to this presentation.",
    },
    tags: tags(
      ["clinical", "femoral-ring", "femoral-hernia"],
      ["connective", "venous"],
      "advanced",
    ),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "a-nerve-injury-case",
    title: "Case: a weak knee",
    required: true,
    objectiveIds: ["o7"],
    significance:
      "Anatomy only: the case links findings to the femoral nerve's course and distribution. It is not diagnostic or management training.",
    visual: scene([...BONES, PSO, ILI, FN, LFCN, GFB, ON, FA], front([ILI]), { labels: "none" }),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind these findings.",
      case: {
        title: "A weak knee",
        context:
          "A 54-year-old man taking an anticoagulant develops a large haematoma in his right iliac fossa and groin. A few days later his right knee gives way on the stairs.",
        findings: [
          "Weak extension of the right knee",
          "Reduced right patellar reflex",
          "Numbness over the front of the thigh and the medial side of the leg",
          "Hip adduction is normal",
        ],
      },
      questions: [
        {
          id: "nerve",
          template: "identify_3d",
          completion: "correct-or-solution",
          prompt: "Select the nerve whose injury best explains these findings.",
          target: FN,
          candidates: [FN, LFCN, GFB, ON],
          wrongFeedback: {
            [LFCN]:
              "The lateral femoral cutaneous nerve is purely sensory and supplies the lateral thigh — it cannot weaken the knee.",
            [GFB]:
              "The femoral branch of the genitofemoral nerve supplies only a small area of skin below the inguinal ligament.",
            [ON]: "The obturator nerve supplies the adductors — and hip adduction is normal here.",
          },
          hints: ["Which nerve supplies the knee extensors?"],
          explanation:
            "The femoral nerve runs through the iliac fossa between psoas and iliacus, where a haematoma can compress it, and supplies quadriceps and the skin of the anterior thigh and medial leg.",
        },
        {
          id: "muscles",
          template: "multi_choice",
          completion: "correct-or-solution",
          prompt: "Weakness of which muscles explains the knee giving way? Select all that apply.",
          options: [
            { id: "rf", text: "Rectus femoris" },
            { id: "vm", text: "Vastus medialis" },
            { id: "vl", text: "Vastus lateralis" },
            { id: "vi", text: "Vastus intermedius" },
            {
              id: "al",
              text: "Adductor longus",
              feedback: "Adductor longus (obturator nerve) adducts the hip.",
            },
            {
              id: "bf",
              text: "Biceps femoris",
              feedback: "Biceps femoris (sciatic nerve) flexes the knee.",
            },
          ],
          correct: ["rf", "vm", "vl", "vi"],
          explanation:
            "The four parts of quadriceps femoris extend the knee and lock it while you stand or climb. All are supplied by the femoral nerve.",
        },
        {
          id: "reflex",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why is the patellar reflex reduced?",
          options: [
            {
              id: "both",
              text: "Its sensory and motor fibres both travel in the femoral nerve to and from quadriceps",
            },
            {
              id: "sciatic",
              text: "The reflex is carried by the sciatic nerve",
              feedback: "The sciatic nerve serves the hamstrings and leg, not quadriceps.",
            },
            {
              id: "patella",
              text: "The haematoma has displaced the patella",
              feedback: "The reflex depends on the nerve, not the position of the bone.",
            },
          ],
          correct: "both",
          explanation:
            "The reflex arc runs through the femoral nerve (mainly L3–L4), so damage to the nerve reduces it.",
        },
        {
          id: "skin",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Numbness on the medial side of the leg comes from loss of which branch?",
          options: [
            { id: "saphenous", text: "Saphenous nerve" },
            {
              id: "lfcn",
              text: "Lateral femoral cutaneous nerve",
              feedback: "It supplies the lateral thigh.",
            },
            {
              id: "obturator",
              text: "Cutaneous branch of the obturator nerve",
              feedback: "It supplies a small area of the medial thigh, not the leg.",
            },
          ],
          correct: "saphenous",
          explanation:
            "The saphenous nerve, the femoral nerve's longest cutaneous branch, supplies the medial leg and foot.",
        },
        {
          id: "level",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt:
            "The haematoma lies in the iliac fossa, above the inguinal ligament. Which additional weakness may also be present?",
          options: [
            {
              id: "hip-flexion",
              text: "Hip flexion, because iliacus is supplied by the femoral nerve above the ligament",
            },
            {
              id: "dorsiflexion",
              text: "Ankle dorsiflexion",
              feedback: "That depends on the deep fibular nerve.",
            },
            {
              id: "hip-extension",
              text: "Hip extension",
              feedback: "Gluteus maximus is supplied by the inferior gluteal nerve.",
            },
          ],
          correct: "hip-flexion",
          explanation:
            "A lesion above the inguinal ligament can also weaken iliacus. Psoas major is supplied directly from the lumbar plexus, so hip flexion is rarely lost completely.",
        },
      ],
      explanation: "The level of a femoral nerve lesion determines which muscles are affected.",
    },
    tags: tags(["clinical", "nerve-injury", "innervation"], ["nervous", "muscular"], "advanced"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "a-variation",
    title: "Anatomical variation",
    required: true,
    objectiveIds: ["o6"],
    deepDives: [{ structureId: "medley:deep-femoral-artery", sections: ["origin", "branches"] }],
    visual: scene([...BONES, ...FLOOR, AL, FA, FV], front(), { guidedLabels: [{ id: FA }] }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "The lateral circumflex femoral artery usually arises from the deep femoral artery, but in some people it arises directly from the femoral artery. What should you conclude?",
      options: [
        {
          id: "variation",
          text: "Branching patterns vary, so identify a vessel by its course and territory rather than by one expected origin",
        },
        {
          id: "abnormal",
          text: "The person has a disease of the femoral artery",
          feedback: "Variant branching patterns are common and usually harmless.",
        },
        {
          id: "mislabelled",
          text: "The vessel must be a different artery",
          feedback:
            "A vessel is named by its course and the territory it supplies, not only by its origin.",
        },
      ],
      correct: "variation",
      explanation:
        "Origins of the circumflex femoral arteries are variable. Anatomists name vessels by course and distribution, which stay consistent when origins differ.",
    },
    tags: tags(["variation", "arterial-supply"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Test Yourself

const test = (n: number, topic: string) => `Item ${n} · ${topic}`;

const TEST: StepDef[] = [
  {
    id: "t-medial-boundary",
    title: "Medial boundary in 3D",
    neutralTitle: test(1, "Boundaries"),
    concept: "Boundaries of the triangle",
    reviewStepId: "d-bound-reveal",
    required: true,
    objectiveIds: ["o2"],
    visual: scene([...BONES, SAR, AL, ...FLOOR], front(), { labels: "none" }),
    activity: {
      template: "identify_3d",
      completion: "submitted",
      prompt: "Select the muscle that forms the medial boundary of the femoral triangle.",
      target: AL,
      candidates: [SAR, AL, PEC, ILI],
      explanation: "Adductor longus — its medial border is the medial boundary.",
    },
    tags: tags(["boundaries"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-name-artery",
    title: "Name the femoral artery",
    neutralTitle: test(2, "Contents"),
    concept: "Contents of the triangle",
    reviewStepId: "d-contents-reveal",
    required: true,
    objectiveIds: ["o4"],
    visual: scene(
      [...BONES, ...FLOOR, AL, ...CONTENTS, GSV],
      { view: "oblique", focus: [PEC], margin: 1.9 },
      {
        labels: "none",
        highlight: [{ id: FA, tone: "primary" }],
      },
    ),
    activity: {
      template: "unlabel_3d",
      completion: "submitted",
      prompt: "Type the name of the highlighted structure.",
      target: FA,
      accepted: ["femoral artery", "common femoral artery", "superficial femoral artery"],
      explanation: "The femoral artery, between the nerve laterally and the vein medially.",
    },
    tags: tags(["contents"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-roof-floor",
    title: "Roof and floor",
    neutralTitle: test(3, "Roof and floor"),
    concept: "Roof and floor",
    reviewStepId: "d-layers-reveal",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("triangle-section", false),
    activity: {
      template: "categorize_items",
      completion: "submitted",
      prompt: "Sort each layer into the roof or the floor.",
      categories: [
        { id: "roof", label: "Roof" },
        { id: "floor", label: "Floor" },
      ],
      items: [
        { id: "pectineus", text: "Pectineus" },
        { id: "cribriform", text: "Cribriform fascia" },
        { id: "iliopsoas", text: "Iliopsoas" },
        { id: "fascia-lata", text: "Fascia lata" },
        { id: "superficial", text: "Superficial fascia" },
      ],
      answer: {
        pectineus: "floor",
        cribriform: "roof",
        iliopsoas: "floor",
        "fascia-lata": "roof",
        superficial: "roof",
      },
      explanation:
        "Roof: superficial fascia, fascia lata and cribriform fascia. Floor: iliopsoas and pectineus.",
    },
    tags: tags(["roof", "floor"], ["muscular", "connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-order-contents",
    title: "Order the contents",
    neutralTitle: test(4, "Arrangement"),
    concept: "Lateral-to-medial arrangement",
    reviewStepId: "d-contents-reveal",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([...BONES, ...FLOOR, AL], front(), { labels: "none" }),
    activity: {
      template: "order_items",
      completion: "submitted",
      prompt: "Arrange the main contents from lateral to medial.",
      items: [
        { id: "artery", text: "Femoral artery" },
        { id: "canal", text: "Femoral canal" },
        { id: "nerve", text: "Femoral nerve" },
        { id: "vein", text: "Femoral vein" },
      ],
      initialOrder: ["artery", "canal", "nerve", "vein"],
      correctOrder: ["nerve", "artery", "vein", "canal"],
      startLabel: "Lateral",
      endLabel: "Medial",
      explanation: "Nerve, artery, vein, canal (NAVEL).",
    },
    tags: tags(
      ["contents", "relationships"],
      ["arterial", "venous", "nervous", "lymphatic"],
      "intermediate",
    ),
    sourceIds: SRC,
  },
  {
    id: "t-canal-region",
    title: "Femoral canal in section",
    neutralTitle: test(5, "Femoral sheath"),
    concept: "Femoral sheath and canal",
    reviewStepId: "d-sheath-explain",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("triangle-section", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the femoral canal.",
      diagramId: "triangle-section",
      target: "medial-compartment",
      explanation: "The femoral canal is the medial compartment of the femoral sheath.",
    },
    tags: tags(["femoral-sheath", "femoral-canal"], ["lymphatic", "connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-outside-sheath",
    title: "Outside the sheath",
    neutralTitle: test(6, "Femoral sheath"),
    concept: "Femoral sheath and canal",
    reviewStepId: "d-sheath-why",
    required: true,
    objectiveIds: ["o5"],
    visual: scene([...BONES, ...FLOOR, AL], front(), { labels: "none" }),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "Which of these lies outside the femoral sheath?",
      options: [
        { id: "vein", text: "Femoral vein" },
        { id: "nerve", text: "Femoral nerve" },
        { id: "artery", text: "Femoral artery" },
        { id: "node", text: "Deep inguinal lymph node" },
      ],
      correct: "nerve",
      explanation:
        "The femoral nerve lies outside the sheath, lateral to it and behind the iliac fascia.",
    },
    tags: tags(["femoral-sheath"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-nerve-lateral-view",
    title: "Femoral nerve from the lateral side",
    neutralTitle: test(7, "Identification"),
    concept: "Identification from another view",
    reviewStepId: "d-contents-identify",
    required: true,
    objectiveIds: ["o1", "o4"],
    visual: scene(
      [...BONES, ...FLOOR, AL, ...CONTENTS, LFCN],
      { view: "right-lateral", focus: [PEC], margin: 1.9 },
      {
        labels: "none",
      },
    ),
    activity: {
      template: "identify_3d",
      completion: "submitted",
      prompt: "From this lateral view, select the femoral nerve.",
      target: FN,
      candidates: [FN, FA, FV, LFCN],
      explanation: "The femoral nerve is the most lateral main content, lying on iliopsoas.",
    },
    tags: tags(["identification-multiple-views"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-boundaries-match",
    title: "Match the boundaries",
    neutralTitle: test(8, "Boundaries"),
    concept: "Boundaries of the triangle",
    reviewStepId: "d-bound-reveal",
    required: true,
    objectiveIds: ["o2"],
    visual: diagram("groin-anterior", false),
    activity: {
      template: "match_pairs",
      completion: "submitted",
      prompt: "Match each part of the triangle with what forms it.",
      prompts: [
        { id: "superior", text: "Superior boundary (base)" },
        { id: "lateral", text: "Lateral boundary" },
        { id: "medial", text: "Medial boundary" },
        { id: "apex", text: "Apex" },
      ],
      options: [
        { id: "ligament", text: "Inguinal ligament" },
        { id: "sartorius", text: "Medial border of sartorius" },
        { id: "adductor", text: "Medial border of adductor longus" },
        { id: "crossing", text: "Where sartorius crosses adductor longus" },
        { id: "lateral-adductor", text: "Lateral border of adductor longus" },
      ],
      answer: { superior: "ligament", lateral: "sartorius", medial: "adductor", apex: "crossing" },
      explanation:
        "Base: inguinal ligament. Lateral: medial border of sartorius. Medial: medial border of adductor longus. Apex: where sartorius crosses adductor longus.",
    },
    tags: tags(["boundaries"], ["muscular", "connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-femoral-muscles",
    title: "Muscles supplied by the femoral nerve",
    neutralTitle: test(9, "Function"),
    concept: "Femoral nerve function",
    reviewStepId: "d-function-reveal",
    required: true,
    objectiveIds: ["o7"],
    visual: scene([...BONES, ...FLOOR, AL], front(), { labels: "none" }),
    activity: {
      template: "multi_choice",
      completion: "submitted",
      prompt: "Which of these muscles does the femoral nerve supply? Select all that apply.",
      options: [
        { id: "sartorius", text: "Sartorius" },
        { id: "rf", text: "Rectus femoris" },
        { id: "vm", text: "Vastus medialis" },
        { id: "al", text: "Adductor longus" },
        { id: "gracilis", text: "Gracilis" },
        { id: "bf", text: "Biceps femoris" },
      ],
      correct: ["sartorius", "rf", "vm"],
      explanation:
        "Sartorius and quadriceps (including rectus femoris and vastus medialis). Adductor longus and gracilis: obturator nerve. Biceps femoris: sciatic nerve.",
    },
    tags: tags(["innervation"], ["nervous", "muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-hernia",
    title: "Femoral hernia",
    neutralTitle: test(10, "Clinical anatomy"),
    concept: "Femoral hernia",
    reviewStepId: "a-hernia-case",
    required: true,
    objectiveIds: ["o6", "o7"],
    visual: diagram("femoral-ring", false),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt:
        "A femoral hernia passes through the femoral ring. Where does it present relative to the pubic tubercle, and what lies immediately lateral to it?",
      options: [
        { id: "a", text: "Below and lateral to the tubercle; the femoral vein lies lateral to it" },
        { id: "b", text: "Above and medial to the tubercle; the femoral vein lies lateral to it" },
        {
          id: "c",
          text: "Below and lateral to the tubercle; the femoral nerve lies lateral to it",
        },
        {
          id: "d",
          text: "Above and medial to the tubercle; the femoral artery lies lateral to it",
        },
      ],
      correct: "a",
      explanation:
        "The femoral canal opens below the inguinal ligament, lateral to the pubic tubercle, with the femoral vein as its lateral boundary.",
    },
    tags: tags(["clinical", "femoral-hernia"], ["connective", "venous"], "advanced"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-nerve-injury",
    title: "Femoral nerve injury",
    neutralTitle: test(11, "Clinical anatomy"),
    concept: "Femoral nerve injury",
    reviewStepId: "a-nerve-injury-case",
    required: true,
    objectiveIds: ["o7"],
    visual: scene([...BONES, ...FLOOR, AL], front(), { labels: "none" }),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt:
        "After a femoral nerve injury below the inguinal ligament, which pair of findings would you expect?",
      options: [
        { id: "a", text: "Weak knee extension and a reduced patellar reflex" },
        { id: "b", text: "Weak hip adduction and a reduced patellar reflex" },
        { id: "c", text: "Weak knee extension and a reduced ankle reflex" },
        { id: "d", text: "Weak ankle dorsiflexion and foot drop" },
      ],
      correct: "a",
      explanation:
        "Quadriceps weakness and a reduced patellar reflex. Adduction is the obturator nerve; the ankle reflex and dorsiflexion depend on branches of the sciatic nerve.",
    },
    tags: tags(["clinical", "nerve-injury"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-label-markers",
    title: "Label the numbered structures",
    neutralTitle: test(12, "Identification"),
    concept: "Floor and boundaries",
    reviewStepId: "d-layers-reveal",
    required: true,
    objectiveIds: ["o2", "o3"],
    visual: scene([...BONES, SAR, AL, ...FLOOR, ...CONTENTS], front(), { labels: "none" }),
    activity: {
      template: "label_anchors",
      completion: "submitted",
      prompt: "Give each numbered marker its name. One label is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: PEC },
        { id: "m2", ref: SAR },
        { id: "m3", ref: FV },
        { id: "m4", ref: ILI },
      ],
      labels: [
        { id: "pectineus", text: "Pectineus" },
        { id: "sartorius", text: "Sartorius" },
        { id: "vein", text: "Femoral vein" },
        { id: "iliacus", text: "Iliacus" },
        { id: "gracilis", text: "Gracilis" },
      ],
      answer: { m1: "pectineus", m2: "sartorius", m3: "vein", m4: "iliacus" },
      explanation: "1 pectineus, 2 sartorius, 3 femoral vein, 4 iliacus. Gracilis is not shown.",
    },
    tags: tags(["identification", "floor"], ["muscular", "venous"], "advanced"),
    sourceIds: SRC,
  },
];

// ============================================================================ module

export const FEMORAL_TRIANGLE_MODULE: ModuleDef = {
  id: "femoral-triangle",
  title: "Femoral triangle and femoral sheath",
  description:
    "The gateway of the lower limb: boundaries, roof and floor, the nerve and vessels entering the thigh, the femoral sheath and canal, and why they matter clinically.",
  status: "published",
  version: "0.1.0",
  stepIdMigrations: {},
  difficulty: "intermediate",
  side: "right",
  estimatedMinutes: 55,
  preparation:
    "Browse the thigh in Free Anatomy Exploration first, or revise directional terms in the first unit.",
  objectives: [
    {
      id: "o1",
      text: "Orient the femoral triangle within the anterior proximal thigh, using surface landmarks and directional terms.",
    },
    { id: "o2", text: "Identify the boundaries of the femoral triangle, including its apex." },
    { id: "o3", text: "Explain the roof and floor of the femoral triangle." },
    { id: "o4", text: "Identify the principal contents and their lateral-to-medial arrangement." },
    {
      id: "o5",
      text: "Distinguish the femoral sheath and its compartments, the femoral canal and neighbouring structures.",
    },
    { id: "o6", text: "Explain the functional and spatial relationships of the contents." },
    { id: "o7", text: "Apply this anatomy to femoral hernia and femoral nerve injury." },
  ],
  stages: [
    {
      key: "discover",
      summary: "Six guided units, from orientation to function.",
      steps: DISCOVER,
    },
    {
      key: "interact",
      summary: "Name, label, rebuild, order and sort — with less help.",
      steps: INTERACT,
    },
    { key: "apply", summary: "Spatial reasoning and two anatomical cases.", steps: APPLY },
    { key: "test", summary: "Twelve retrieval items. Nothing is scored or stored.", steps: TEST },
  ],
  coverage: {
    orientation: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-orient-tour", "d-orient-rotate", "i-orient-lateral"],
    },
    terminology: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-orient-tour", "d-orient-check"],
    },
    landmarks: {
      status: "covered",
      objectiveIds: ["o1", "o2"],
      stepIds: ["d-orient-tour", "i-label-diagram"],
    },
    surfaces: {
      status: "not-applicable",
      reason: "A regional module; bony surfaces are taught in the hip joint and femur modules.",
    },
    boundaries: {
      status: "covered",
      objectiveIds: ["o2"],
      stepIds: [
        "d-bound-reveal",
        "d-bound-identify",
        "i-assemble-walls",
        "t-medial-boundary",
        "t-boundaries-match",
      ],
    },
    compartments: {
      status: "covered",
      objectiveIds: ["o5"],
      stepIds: ["d-sheath-explain", "d-sheath-region", "i-sheath-compartments", "t-canal-region"],
      note: "Femoral sheath compartments are taught with schematics (no 3D geometry).",
    },
    "identification-multiple-views": {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["i-identify-medial-view", "t-nerve-lateral-view", "a-apex-relationship"],
    },
    relationships: {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["a-nerve-artery", "a-artery-vein", "a-apex-relationship", "i-match-relations"],
    },
    "nerve-courses": {
      status: "covered",
      objectiveIds: ["o6", "o7"],
      stepIds: ["d-function-reveal"],
    },
    "vessel-courses": {
      status: "covered",
      objectiveIds: ["o4", "o6"],
      stepIds: ["d-contents-reveal", "a-apex-relationship"],
    },
    "muscle-attachments": {
      status: "covered",
      objectiveIds: ["o2"],
      stepIds: ["d-bound-reveal"],
      note: "Attachments of sartorius and adductor longus as they define the boundaries; full attachments in muscle records.",
    },
    "muscle-actions": {
      status: "covered",
      objectiveIds: ["o6", "o7"],
      stepIds: ["d-function-match", "a-nerve-injury-case"],
    },
    innervation: {
      status: "covered",
      objectiveIds: ["o7"],
      stepIds: ["d-function-reveal", "t-femoral-muscles"],
    },
    "arterial-supply": {
      status: "covered",
      objectiveIds: ["o4", "o6"],
      stepIds: ["d-contents-reveal", "i-match-relations", "a-variation"],
      note: "The deep femoral artery is not modelled in 3D; taught in text.",
    },
    "venous-drainage": {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-contents-reveal", "i-match-relations"],
    },
    "lymphatic-drainage": {
      status: "covered",
      objectiveIds: ["o4", "o5"],
      stepIds: ["d-layers-reveal", "d-contents-reveal", "i-sheath-compartments"],
      note: "Superficial and deep inguinal nodes are shown only in schematics.",
    },
    "joint-anatomy": {
      status: "not-applicable",
      reason: "The hip joint has its own module in this pathway.",
    },
    "functional-significance": {
      status: "covered",
      objectiveIds: ["o6", "o7"],
      stepIds: ["d-function-reveal", "d-function-reflex", "d-sheath-canal"],
    },
    "clinical-significance": {
      status: "covered",
      objectiveIds: ["o7"],
      stepIds: ["a-hernia-case", "a-nerve-injury-case", "t-hernia", "t-nerve-injury"],
    },
    "independent-retrieval": {
      status: "covered",
      objectiveIds: ["o1", "o2", "o3", "o4", "o5", "o6", "o7"],
      stepIds: TEST.map((t) => t.id),
    },
    "alternative-representations": {
      status: "covered",
      objectiveIds: ["o2", "o5"],
      stepIds: ["i-label-diagram", "d-sheath-region", "t-canal-region"],
    },
  },
  sceneStructures: [
    SKIN,
    HIP,
    FEM,
    SAR,
    AL,
    PEC,
    ILI,
    PSO,
    FN,
    FA,
    FV,
    GSV,
    LFCN,
    GFB,
    ON,
    RF,
    VM,
    VL,
    VI,
    TFL,
    AB,
    DFV,
  ],
  viewAnchors: FEMORAL_TRIANGLE_ANCHORS,
  // ≈ 5.9 MB gzipped in total; the explorer's right lower limb scene already shares most of it.
  prefetch: [
    "/models/anatomy/abdomen-muscle.bin.gz",
    "/models/anatomy/body-frame.bin.gz",
    "/models/anatomy/lower-limb-r-frame.bin.gz",
    "/models/anatomy/lower-limb-r-muscle.bin.gz",
    "/models/anatomy/lower-limb-r-vessels.bin.gz",
    "/models/anatomy/nerves/lower-limb-r.bin.gz",
    "/models/anatomy/nerves/trunk.bin.gz",
    "/models/anatomy/nerves/upper-limb-r.bin.gz",
    "/models/anatomy/pelvis-frame.bin.gz",
  ],
  sourceIds: [
    "bodyparts3d",
    "z-anatomy",
    "fma",
    "moore-coa",
    "gray-anatomy",
    "medley-schematics",
    "medley-pathway-notes",
  ],
  review: {
    medical: "not-started",
    assetsVerified: true,
    mediaRightsDocumented: true,
    accessibilityAlternatives: true,
    notes: [
      "All text, answers, hints and both clinical cases were drafted with AI assistance from standard anatomical knowledge and published ahead of expert review; they need review by an anatomist and a clinician.",
      "Asset mappings, anchors and the lateral-to-medial order are verified automatically against the shipped geometry (npm run test:anatomy-pathways); this is not a substitute for expert review.",
      "Textbook references need edition and page numbers recorded during review.",
      "Schematics are simplified and not to scale; they need review for accuracy before publication.",
    ],
  },
};
