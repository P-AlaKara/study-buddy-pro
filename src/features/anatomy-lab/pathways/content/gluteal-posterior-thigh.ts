import type { ModuleDef, StepDef } from "../schema";
import {
  bare,
  cam,
  diagram,
  hl,
  labels,
  scene,
  STANDARD_REVIEW_NOTES,
  tagger,
  testTitle,
} from "./authoring";
import { GLUTEAL_POSTERIOR_THIGH_ANCHORS } from "./gluteal-posterior-thigh.anchors";

/**
 * Lower Limb → Gluteal region and posterior thigh (right side).
 *
 * Written for Medley from standard anatomical knowledge consistent with the cited references and
 * published ahead of expert review (see pathways/README.md → "Review status").
 *
 * 3D: BodyParts3D 4.0 + Z-Anatomy nerves. Not modelled in 3D and therefore taught with Medley
 * schematics or in text: sacrotuberous and sacrospinous ligaments, the sciatic foramina, the
 * inferior gluteal nerve, the gluteal arteries (their veins are modelled), the nerve to obturator
 * internus and the injection quadrants.
 */

const HIP = "FMA16585";
const FEM = "FMA9611";
const SAC = "FMA16202"; // sacrum
const TIB = "FMA24476";
const FIB = "FMA24479";
const SKIN = "FMA7163";
const GMAX = "FMA22314";
const GMED = "FMA22315";
const GMIN = "FMA22317";
const TFL = "FMA22423";
const ITT = "FMA51048"; // iliotibial tract
const PIRI = "FMA19082";
const GEMS = "FMA22318"; // gemellus superior
const OI = "FMA22298"; // obturator internus
const GEMI = "FMA22320"; // gemellus inferior
const QF = "FMA22321"; // quadratus femoris
const BFL = "FMA45887"; // long head of biceps femoris
const BFS = "FMA45890"; // short head of biceps femoris
const ST = "FMA22357"; // semitendinosus
const SM = "FMA22438"; // semimembranosus
const AM = "FMA22443"; // adductor magnus
const GRA = "FMA43882"; // gracilis
const SCN = "medley:sciatic-nerve";
const PFCN = "medley:posterior-femoral-cutaneous-nerve";
const SGN = "medley:superior-gluteal-nerve";
const PUD = "medley:pudendal-nerve";
const NQF = "medley:nerve-to-quadratus-femoris-muscle";
const TN = "medley:tibial-nerve";
const CFN = "medley:common-fibular-nerve";
const SGV = "FMA18908"; // superior gluteal vein
const IGV = "FMA18911"; // inferior gluteal vein

const BONES = [HIP, FEM, SAC];
const ROTATORS = [PIRI, GEMS, OI, GEMI, QF];
const HAMSTRINGS = [ST, SM, BFL];
const SRC = ["moore-coa", "gray-anatomy", "bodyparts3d", "z-anatomy", "medley-pathway-notes"];
const SRC_DIAGRAM = ["moore-coa", "gray-anatomy", "medley-schematics", "medley-pathway-notes"];
const tags = tagger("lower-limb/gluteal-region");

/** Posterior view of the gluteal region. */
const back = (focus: string[] = [GMAX, GMED], margin = 1.3) => cam("posterior", focus, margin);
/** Lateral view of the hip, framed on the abductors. */
const side = () => cam("right-lateral", [GMED, TFL], 1.5);
/** Posterior view of the thigh. */
const thigh = (margin = 1.15) => cam("posterior", [ST, BFL], margin);
/** Deep gluteal view: the short rotators framed with room around them. */
const deep = () => cam("posterior", [PIRI, QF], 1.6);

// ============================================================================ Discover

const DISCOVER: StepDef[] = [
  // ---------------------------------------------------------------- A. Regional orientation
  {
    id: "d-orient-tour",
    unit: "A. Regional orientation",
    title: "The buttock and the back of the thigh",
    required: true,
    objectiveIds: ["o1"],
    body: [
      "The gluteal region lies behind the pelvis, from the iliac crest above to the gluteal fold below. The posterior thigh continues down to the back of the knee. Every view shows the right side in the anatomical position.",
      "Step through the camera stops; replay any of them.",
    ],
    visual: scene([SKIN, ...BONES], back(), { opacity: { [SKIN]: 0.18 } }),
    activity: {
      template: "guided_camera_step",
      completion: "confirm",
      prompt: "Visit each camera stop, then confirm you have your bearings.",
      confirmLabel: "I can find the region",
      stops: [
        {
          id: "bones",
          title: "The bony frame",
          text: "From behind, the hip bone and sacrum form the pelvis; the femur carries the thigh. The faint outline is the skin.",
          scene: {
            show: [SKIN, ...BONES],
            opacity: { [SKIN]: 0.18 },
            labels: "guided",
            guidedLabels: labels(HIP, FEM, SAC),
            camera: back([HIP, FEM], 1.1),
          },
        },
        {
          id: "landmarks",
          title: "Three palpable landmarks",
          text: "The iliac crest marks the upper limit of the region. Laterally you can feel the greater trochanter of the femur; when you sit, your weight rests on the ischial tuberosities.",
          scene: {
            show: [SKIN, ...BONES],
            opacity: { [SKIN]: 0.12 },
            labels: "guided",
            guidedLabels: [
              { id: HIP, landmark: "iliacCrest" },
              { id: FEM, landmark: "greaterTrochanter" },
              { id: HIP, landmark: "ischialTuberosity" },
            ],
            camera: back(),
          },
        },
        {
          id: "muscles",
          title: "Buttock and posterior thigh",
          text: "Gluteus maximus forms most of the buttock. Below the gluteal fold the hamstrings fill the back of the thigh.",
          scene: {
            show: [...BONES, GMAX, GMED, ...HAMSTRINGS, AM],
            labels: "guided",
            guidedLabels: labels(GMAX, BFL),
            camera: back([HIP, ST], 1.1),
          },
        },
      ],
    },
    tags: tags(["orientation", "landmarks"], ["skeletal", "muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-orient-rotate",
    unit: "A. Regional orientation",
    title: "Turn to the back",
    required: true,
    objectiveIds: ["o1"],
    body: ["This module works mostly from behind. Rotate the model to get there."],
    visual: bare([...BONES, GMAX, GMED, TFL, ...HAMSTRINGS], cam("anterior", [HIP, FEM])),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt: "Rotate the model until you are looking at the back of the right hip and thigh.",
      target: "posterior",
      toleranceDeg: 30,
      targetDescription: "the posterior surface of the right hip and thigh",
      hints: [
        "You start in front of the subject.",
        "Turn the model half-way round.",
        "Drag sideways, or use the arrow keys, until gluteus maximus faces you.",
      ],
      explanation:
        "The posterior surface faces backwards, so you view it from behind the subject. Gluteus maximus is now nearest to you.",
    },
    tags: tags(["orientation"]),
    sourceIds: SRC,
  },
  {
    id: "d-orient-check",
    unit: "A. Regional orientation",
    title: "Check: lateral in a posterior view",
    required: true,
    objectiveIds: ["o1"],
    visual: bare([...BONES, GMAX], back()),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "You are looking at the right buttock from behind. Which side of your screen is lateral?",
      options: [
        { id: "right", text: "Your right" },
        {
          id: "left",
          text: "Your left",
          feedback:
            "That is true in an ANTERIOR view. From behind, you and the subject face the same way, so their right is on your right.",
        },
        {
          id: "up",
          text: "Upwards, towards the iliac crest",
          feedback: "Upwards is superior. Lateral means away from the midline.",
        },
      ],
      correct: "right",
      hints: ["From behind, you face the same way as the subject."],
      explanation:
        "Seen from behind, the subject's right side is on your right; the lateral side of the right buttock — the greater trochanter — is on your right and the sacrum on your left.",
    },
    tags: tags(["orientation", "terminology"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- B. Gluteal muscles
  {
    id: "d-glut-reveal",
    unit: "B. Gluteal muscles in layers",
    title: "Peel the gluteal layers",
    required: true,
    objectiveIds: ["o2"],
    body: [
      "The gluteal muscles lie in layers. Reveal them from superficial to deep and notice where each one inserts on the femur.",
    ],
    visual: scene(BONES, back()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each layer from superficial to deep.",
      layers: [
        {
          id: "gmax",
          label: "Superficial: gluteus maximus",
          text: "The largest and most superficial gluteal muscle. It arises from the ilium behind the posterior gluteal line, the sacrum, the coccyx and the sacrotuberous ligament, and inserts mostly into the iliotibial tract, with deeper fibres into the gluteal tuberosity of the femur. It extends and laterally rotates the hip — powerful when you rise from sitting or climb stairs.",
          visual: scene([...BONES, GMAX, GMED, ITT], back(), {
            highlight: hl("primary", GMAX),
            guidedLabels: labels(GMAX, ITT),
          }),
        },
        {
          id: "tfl",
          label: "Superficial, laterally: tensor fasciae latae",
          text: "Tensor fasciae latae runs from the anterior iliac crest near the ASIS into the iliotibial tract, which continues down to the lateral tibia. It helps abduct, flex and medially rotate the hip and steadies the extended knee.",
          visual: scene([...BONES, GMAX, GMED, TFL, ITT], side(), {
            highlight: hl("primary", TFL),
            guidedLabels: labels(TFL, ITT, GMAX),
          }),
        },
        {
          id: "gmed",
          label: "Middle layer: gluteus medius",
          text: "With gluteus maximus removed, gluteus medius appears. It arises from the outer ilium between the anterior and posterior gluteal lines and inserts on the lateral surface of the greater trochanter. It abducts and medially rotates the hip.",
          visual: scene([...BONES, GMED, ...ROTATORS], back(), {
            highlight: hl("primary", GMED),
            guidedLabels: labels(GMED, PIRI),
          }),
        },
        {
          id: "gmin",
          label: "Deep: gluteus minimus",
          text: "Gluteus minimus lies under gluteus medius, from the outer ilium between the anterior and inferior gluteal lines to the anterior surface of the greater trochanter. Its actions match gluteus medius.",
          visual: scene([...BONES, GMIN, ...ROTATORS], back(), {
            highlight: hl("primary", GMIN),
            guidedLabels: labels(GMIN, PIRI),
          }),
        },
        {
          id: "rotators",
          label: "Deep: the short lateral rotators",
          text: "Below gluteus minimus, from above down: piriformis, superior gemellus, obturator internus, inferior gemellus and quadratus femoris. All run to the greater trochanter region and laterally rotate the hip; together they steady the femoral head in the acetabulum.",
          visual: scene([...BONES, ...ROTATORS], deep(), {
            highlight: hl("primary", ...ROTATORS),
            guidedLabels: labels(PIRI, QF),
          }),
        },
      ],
    },
    deepDives: [{ structureId: FEM, sections: ["landmarks", "attachments"] }],
    tags: tags(["muscle-attachments", "muscle-actions", "layers"]),
    sourceIds: SRC,
  },
  {
    id: "d-glut-identify",
    unit: "B. Gluteal muscles in layers",
    title: "Find gluteus medius",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...BONES, GMED, TFL, ...ROTATORS], side()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "Gluteus maximus has been removed. Select the muscle that inserts on the lateral surface of the greater trochanter and abducts the hip.",
      target: GMED,
      candidates: [GMED, TFL, PIRI, QF],
      wrongFeedback: {
        [TFL]:
          "That is tensor fasciae latae, further forward. It inserts into the iliotibial tract, not the trochanter.",
        [PIRI]: "That is piriformis, a lateral rotator inserting on the top of the trochanter.",
        [QF]: "That is quadratus femoris, the lowest short lateral rotator.",
        [GEMS]: "That is superior gemellus, one of the short lateral rotators.",
        [GEMI]: "That is inferior gemellus, one of the short lateral rotators.",
        [OI]: "That is obturator internus, a short lateral rotator.",
      },
      hints: [
        "It is the fan-shaped muscle over the outer ilium.",
        "It converges on the side of the greater trochanter.",
      ],
      explanation:
        "Gluteus medius fans out over the outer ilium and inserts on the lateral surface of the greater trochanter.",
    },
    tags: tags(["identification", "muscle-attachments"]),
    sourceIds: SRC,
  },
  {
    id: "d-glut-nerve",
    unit: "B. Gluteal muscles in layers",
    title: "Check: supplying gluteus maximus",
    required: true,
    objectiveIds: ["o2", "o6"],
    visual: scene([...BONES, GMAX], back(), { guidedLabels: labels(GMAX) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Which nerve supplies gluteus maximus?",
      options: [
        { id: "inferior", text: "Inferior gluteal nerve" },
        {
          id: "superior",
          text: "Superior gluteal nerve",
          feedback:
            "The superior gluteal nerve supplies gluteus medius, gluteus minimus and tensor fasciae latae.",
        },
        {
          id: "sciatic",
          text: "Sciatic nerve",
          feedback:
            "The sciatic nerve passes deep to gluteus maximus but supplies nothing in the gluteal region.",
        },
      ],
      correct: "inferior",
      explanation:
        "The inferior gluteal nerve (L5–S2) leaves the pelvis below piriformis and enters the deep surface of gluteus maximus. It is not modelled in 3D in this dataset.",
    },
    tags: tags(["innervation"], ["nervous", "muscular"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- C. Piriformis and the foramina
  {
    id: "d-pir-reveal",
    unit: "C. Piriformis and the sciatic foramina",
    title: "Piriformis: the key to the region",
    required: true,
    objectiveIds: ["o3"],
    body: [
      "Piriformis passes out of the pelvis through the greater sciatic foramen. Structures leaving the pelvis are described as passing above or below it.",
    ],
    visual: scene([...BONES, PIRI], back()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal piriformis, the foramina and what passes through them.",
      layers: [
        {
          id: "piriformis",
          label: "Piriformis",
          text: "Piriformis arises from the front of the sacrum, leaves the pelvis through the greater sciatic foramen and inserts on the upper border of the greater trochanter. It almost fills the foramen.",
          visual: scene([...BONES, PIRI], back(), {
            highlight: hl("primary", PIRI),
            guidedLabels: labels(PIRI),
          }),
        },
        {
          id: "foramina",
          label: "Two foramina",
          text: "Two ligaments turn the sciatic notches into foramina: the sacrospinous ligament (sacrum to ischial spine) and the sacrotuberous ligament (sacrum to ischial tuberosity). The greater sciatic foramen lies above the sacrospinous ligament, the lesser sciatic foramen below it. Neither ligament is modelled in 3D.",
          visual: diagram("gluteal-foramina", true, [
            "greater-sciatic-foramen",
            "lesser-sciatic-foramen",
          ]),
        },
        {
          id: "above",
          label: "Above piriformis",
          text: "Only the superior gluteal nerve and vessels leave above piriformis. The nerve then runs laterally between gluteus medius and minimus. (The superior gluteal vein is shown; the artery is not modelled.)",
          visual: scene([...BONES, PIRI, GMIN, SGN, SGV], back(), {
            opacity: { [GMIN]: 0.4 },
            highlight: hl("primary", SGN),
            guidedLabels: labels(SGN),
          }),
        },
        {
          id: "below",
          label: "Below piriformis",
          text: "Everything else leaves below it: the sciatic nerve, the posterior femoral cutaneous nerve, the inferior gluteal nerve and vessels, the pudendal nerve and internal pudendal vessels, and the nerves to obturator internus and quadratus femoris.",
          visual: scene([...BONES, ...ROTATORS, SCN, PFCN, PUD, IGV], deep(), {
            highlight: hl("primary", SCN, PFCN, PUD),
            guidedLabels: labels(SCN, PFCN),
          }),
        },
        {
          id: "lesser",
          label: "Into the lesser sciatic foramen",
          text: "The tendon of obturator internus leaves the pelvis through the lesser sciatic foramen. The pudendal nerve, the internal pudendal vessels and the nerve to obturator internus hook around the sacrospinous ligament and pass forwards through the lesser foramen — the first two to the perineum, the nerve to its muscle.",
          visual: diagram("gluteal-foramina", true, [
            "lesser-sciatic-foramen",
            "obturator-internus",
            "pudendal-nerve",
          ]),
        },
      ],
    },
    tags: tags(["boundaries", "foramina", "relationships"], ["muscular", "nervous", "connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-pir-sort",
    unit: "C. Piriformis and the sciatic foramina",
    title: "Above or below piriformis?",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("gluteal-foramina", false),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt:
        "Sort each structure by where it leaves the pelvis through the greater sciatic foramen.",
      categories: [
        { id: "above", label: "Above piriformis" },
        { id: "below", label: "Below piriformis" },
      ],
      items: [
        { id: "sgn", text: "Superior gluteal nerve" },
        { id: "sga", text: "Superior gluteal artery" },
        { id: "sciatic", text: "Sciatic nerve" },
        { id: "ign", text: "Inferior gluteal nerve" },
        { id: "pfcn", text: "Posterior femoral cutaneous nerve" },
        { id: "pudendal", text: "Pudendal nerve" },
      ],
      answer: {
        sgn: "above",
        sga: "above",
        sciatic: "below",
        ign: "below",
        pfcn: "below",
        pudendal: "below",
      },
      itemFeedback: {
        sgn: "The superior gluteal nerve is the only nerve that leaves above piriformis.",
        sga: "The superior gluteal artery accompanies its nerve above piriformis.",
        ign: "Despite its name pairing, the inferior gluteal nerve leaves BELOW piriformis.",
        sciatic: "The sciatic nerve usually emerges below piriformis.",
      },
      hints: [
        "Only one neurovascular bundle passes above piriformis.",
        "Its name tells you its level.",
      ],
      explanation:
        "Above: the superior gluteal nerve and vessels. Below: the sciatic, posterior femoral cutaneous, inferior gluteal and pudendal nerves, the inferior gluteal and internal pudendal vessels, and the nerves to obturator internus and quadratus femoris.",
    },
    tags: tags(["foramina", "relationships"], ["nervous", "arterial"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-pir-region",
    unit: "C. Piriformis and the sciatic foramina",
    title: "Find the lesser sciatic foramen",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("gluteal-foramina", false),
    activity: {
      template: "identify_image_region",
      completion: "correct-or-solution",
      prompt:
        "On this schematic, select the opening through which the tendon of obturator internus leaves the pelvis.",
      diagramId: "gluteal-foramina",
      target: "lesser-sciatic-foramen",
      wrongFeedback: {
        "greater-sciatic-foramen":
          "That is the greater sciatic foramen, above the sacrospinous ligament — piriformis uses it.",
        "sacrospinous-ligament":
          "That is the sacrospinous ligament, which separates the two foramina.",
        "sacrotuberous-ligament":
          "That is the sacrotuberous ligament, which closes the foramina behind.",
        piriformis: "That is piriformis, in the greater sciatic foramen.",
        "obturator-internus": "That is the tendon itself; select the opening it passes through.",
      },
      hints: [
        "Find the ischial spine.",
        "The opening you want lies below the ligament that runs to it.",
      ],
      explanation:
        "The lesser sciatic foramen lies between the sacrospinous ligament above, the sacrotuberous ligament behind and the lesser sciatic notch of the ischium.",
    },
    tags: tags(["foramina", "alternative-representations"], ["connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-pir-pudendal",
    unit: "C. Piriformis and the sciatic foramina",
    title: "Check: out and back in",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("gluteal-foramina", true, ["pudendal-nerve", "sacrospinous-ligament"]),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "Which group of structures leaves the pelvis through the greater sciatic foramen and then passes through the lesser sciatic foramen?",
      options: [
        {
          id: "pin",
          text: "Pudendal nerve, internal pudendal vessels and the nerve to obturator internus",
        },
        {
          id: "sciatic",
          text: "Sciatic and posterior femoral cutaneous nerves",
          feedback: "These descend into the thigh; they do not turn into the lesser foramen.",
        },
        {
          id: "superior",
          text: "Superior gluteal nerve and vessels",
          feedback: "These leave above piriformis and stay in the gluteal region.",
        },
      ],
      correct: "pin",
      explanation:
        "The pudendal nerve, internal pudendal vessels and nerve to obturator internus cross the back of the sacrospinous ligament near the ischial spine and enter the lesser sciatic foramen to reach the perineum or obturator internus.",
    },
    tags: tags(["foramina", "nerve-courses"], ["nervous", "arterial"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- D. Sciatic nerve
  {
    id: "d-sci-reveal",
    unit: "D. The sciatic nerve",
    title: "Follow the sciatic nerve",
    required: true,
    objectiveIds: ["o4"],
    body: ["Follow the largest nerve in the body from the pelvis to the back of the knee."],
    deepDives: [
      { structureId: SCN, sections: ["rootValues", "course", "branches", "motorDistribution"] },
    ],
    visual: scene([...BONES, PIRI, SCN], back()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each part of the sciatic nerve's course.",
      layers: [
        {
          id: "exit",
          label: "Leaving the pelvis",
          text: "The sciatic nerve (L4–S3) forms from the sacral plexus on the front of piriformis and enters the gluteal region through the greater sciatic foramen, usually just below piriformis.",
          visual: scene([...BONES, ...ROTATORS, SCN], deep(), {
            highlight: hl("primary", SCN),
            guidedLabels: labels(SCN, PIRI),
          }),
        },
        {
          id: "rotators",
          label: "On the short rotators",
          text: "It descends over the gemelli, obturator internus and quadratus femoris — the short lateral rotators that lie directly behind the hip joint.",
          visual: scene([...BONES, ...ROTATORS, SCN], deep(), {
            highlight: [...hl("primary", SCN), ...hl("secondary", GEMS, OI, GEMI, QF)],
            guidedLabels: labels(SCN, QF),
          }),
        },
        {
          id: "landmarks",
          label: "Between two landmarks",
          text: "It runs about midway between the greater trochanter and the ischial tuberosity, a little nearer the tuberosity.",
          visual: scene([HIP, FEM, SAC, SCN], back(), {
            highlight: hl("primary", SCN),
            guidedLabels: [
              { id: FEM, landmark: "greaterTrochanter" },
              { id: HIP, landmark: "ischialTuberosity" },
            ],
          }),
        },
        {
          id: "cover",
          label: "Under gluteus maximus",
          text: "Throughout the gluteal region the nerve is covered by gluteus maximus. It gives no branches here.",
          visual: scene([...BONES, ...ROTATORS, SCN, GMAX], deep(), {
            opacity: { [GMAX]: 0.3 },
            highlight: hl("primary", SCN),
            guidedLabels: labels(SCN),
          }),
        },
        {
          id: "thigh",
          label: "Into the posterior thigh",
          text: "In the thigh it lies on adductor magnus, deep to the long head of biceps femoris, and supplies the hamstrings.",
          visual: scene([HIP, FEM, SCN, AM, BFL, ST, SM], thigh(), {
            opacity: { [BFL]: 0.3, [ST]: 0.45 },
            highlight: hl("primary", SCN),
            guidedLabels: labels(SCN, AM),
          }),
        },
        {
          id: "division",
          label: "Division above the knee",
          text: "It usually divides at the upper angle of the popliteal fossa into the tibial nerve (medially) and the common fibular nerve (laterally). The division can be much higher.",
          visual: scene([FEM, TIB, FIB, SCN, TN, CFN, BFL, SM], cam("posterior", [BFS], 1.4), {
            opacity: { [BFL]: 0.3, [SM]: 0.3 },
            highlight: hl("primary", TN, CFN),
            guidedLabels: labels(TN, CFN, SCN),
          }),
        },
      ],
    },
    tags: tags(["nerve-courses"], ["nervous"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-sci-identify",
    unit: "D. The sciatic nerve",
    title: "Find the sciatic nerve",
    required: true,
    objectiveIds: ["o4"],
    visual: bare([...BONES, ...ROTATORS, SCN, PFCN, PUD, SGN], deep()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "Gluteus maximus and medius have been removed. Select the sciatic nerve as it enters the gluteal region.",
      target: SCN,
      candidates: [SCN, PFCN, PUD, SGN],
      wrongFeedback: {
        [PFCN]:
          "That is the posterior femoral cutaneous nerve: thinner, and superficial to the sciatic nerve.",
        [PUD]: "That is the pudendal nerve, heading medially towards the perineum.",
        [SGN]: "That is the superior gluteal nerve, above piriformis.",
        [NQF]: "That is the nerve to quadratus femoris, deep to the sciatic nerve.",
      },
      hints: ["Look below piriformis.", "It is by far the thickest nerve."],
      explanation:
        "The sciatic nerve emerges below piriformis and descends over the short rotators — the thickest nerve in the body.",
    },
    tags: tags(["nerve-courses", "identification"], ["nervous"]),
    sourceIds: SRC,
  },
  {
    id: "d-sci-order",
    unit: "D. The sciatic nerve",
    title: "Put the course in order",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([HIP, FEM, SAC, PIRI, SCN, AM, TN, CFN], cam("posterior", [SCN], 1.1), {
      labels: "selected",
    }),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt: "Order the sciatic nerve's course from proximal to distal.",
      items: [
        { id: "foramen", text: "Greater sciatic foramen, below piriformis" },
        { id: "rotators", text: "On the short lateral rotators, deep to gluteus maximus" },
        { id: "magnus", text: "On adductor magnus, deep to the long head of biceps femoris" },
        { id: "divides", text: "Divides into the tibial and common fibular nerves" },
      ],
      initialOrder: ["magnus", "divides", "foramen", "rotators"],
      correctOrder: ["foramen", "rotators", "magnus", "divides"],
      startLabel: "Proximal",
      endLabel: "Distal",
      hints: ["It starts by leaving the pelvis.", "It ends above the knee."],
      explanation:
        "Pelvis → greater sciatic foramen below piriformis → over the short rotators under gluteus maximus → posterior thigh on adductor magnus → division near the popliteal fossa.",
    },
    tags: tags(["nerve-courses"], ["nervous"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- E. Hamstrings
  {
    id: "d-ham-reveal",
    unit: "E. The hamstrings",
    title: "Reveal the hamstrings",
    required: true,
    objectiveIds: ["o5"],
    visual: scene([HIP, FEM, TIB, FIB, ...HAMSTRINGS, BFS, AM], thigh()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each muscle of the posterior compartment.",
      layers: [
        {
          id: "st",
          label: "Semitendinosus",
          text: "Semitendinosus arises from the ischial tuberosity (sharing a tendon with the long head of biceps) and ends in a long tendon on the upper medial tibia, with sartorius and gracilis — the pes anserinus.",
          visual: scene([HIP, FEM, TIB, FIB, ...HAMSTRINGS, BFS, AM], thigh(), {
            highlight: hl("primary", ST),
            guidedLabels: labels(ST),
          }),
        },
        {
          id: "sm",
          label: "Semimembranosus",
          text: "Semimembranosus lies deep to semitendinosus. It arises from the ischial tuberosity by a flat, membranous tendon and inserts on the back of the medial tibial condyle.",
          visual: scene([HIP, FEM, TIB, FIB, ...HAMSTRINGS, BFS, AM], thigh(), {
            opacity: { [ST]: 0.3 },
            highlight: hl("primary", SM),
            guidedLabels: labels(SM),
          }),
        },
        {
          id: "bf",
          label: "Biceps femoris",
          text: "Biceps femoris has a long head from the ischial tuberosity and a short head from the linea aspera of the femur. Both insert on the head of the fibula.",
          visual: scene([HIP, FEM, TIB, FIB, ...HAMSTRINGS, BFS, AM], thigh(), {
            highlight: hl("primary", BFL, BFS),
            guidedLabels: labels(BFL, BFS),
          }),
        },
        {
          id: "am",
          label: "Hamstring part of adductor magnus",
          text: "The part of adductor magnus that arises from the ischial tuberosity and inserts on the adductor tubercle behaves like a hamstring: it extends the hip and shares their nerve supply.",
          visual: scene([HIP, FEM, TIB, FIB, ...HAMSTRINGS, BFS, AM], thigh(), {
            opacity: { [ST]: 0.3, [SM]: 0.3 },
            highlight: hl("primary", AM),
            guidedLabels: labels(AM),
          }),
        },
        {
          id: "actions",
          label: "What they do",
          text: "The three true hamstrings — semitendinosus, semimembranosus and the long head of biceps — cross both joints: they extend the hip and flex the knee. The short head crosses only the knee.",
          visual: scene([HIP, FEM, TIB, FIB, ...HAMSTRINGS, BFS, AM], thigh(), {
            highlight: hl("primary", ...HAMSTRINGS),
            guidedLabels: labels(ST, SM, BFL),
          }),
        },
      ],
    },
    tags: tags(["muscle-attachments", "muscle-actions", "compartments"]),
    sourceIds: SRC,
  },
  {
    id: "d-ham-identify",
    unit: "E. The hamstrings",
    title: "Find semimembranosus",
    required: true,
    objectiveIds: ["o5"],
    visual: bare([HIP, FEM, TIB, FIB, ...HAMSTRINGS, BFS, AM, GRA], thigh()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Select semimembranosus.",
      target: SM,
      candidates: [SM, ST, BFL, GRA],
      wrongFeedback: {
        [ST]: "That is semitendinosus, the more superficial medial hamstring with a long, cord-like tendon.",
        [BFL]: "That is the long head of biceps femoris, the lateral hamstring.",
        [BFS]: "That is the short head of biceps femoris, from the femur.",
        [GRA]: "That is gracilis, a medial-compartment muscle.",
        [AM]: "That is adductor magnus, deep to the hamstrings.",
      },
      hints: ["It is a medial hamstring.", "It lies deep to its partner, with a broad tendon."],
      explanation:
        "Semimembranosus is the broad medial hamstring lying deep to semitendinosus; it inserts on the back of the medial tibial condyle.",
    },
    tags: tags(["identification"]),
    sourceIds: SRC,
  },
  {
    id: "d-ham-match",
    unit: "E. The hamstrings",
    title: "Match the insertions",
    required: true,
    objectiveIds: ["o5"],
    visual: scene([HIP, FEM, TIB, FIB, ...HAMSTRINGS, BFS, AM], thigh(), { labels: "selected" }),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each muscle with its insertion.",
      prompts: [
        { id: "st", text: "Semitendinosus" },
        { id: "sm", text: "Semimembranosus" },
        { id: "bf", text: "Biceps femoris" },
        { id: "am", text: "Adductor magnus (hamstring part)" },
      ],
      options: [
        { id: "pes", text: "Upper medial surface of the tibia (pes anserinus)" },
        { id: "condyle", text: "Back of the medial tibial condyle" },
        { id: "fibula", text: "Head of the fibula" },
        { id: "tubercle", text: "Adductor tubercle of the femur" },
        { id: "trochanter", text: "Greater trochanter" },
      ],
      answer: { st: "pes", sm: "condyle", bf: "fibula", am: "tubercle" },
      itemFeedback: {
        st: "Semitendinosus joins sartorius and gracilis at the pes anserinus.",
        bf: "Biceps is the lateral hamstring; its tendon reaches the fibular head.",
      },
      explanation:
        "Semitendinosus → pes anserinus; semimembranosus → back of the medial tibial condyle; biceps femoris → head of the fibula; hamstring part of adductor magnus → adductor tubercle.",
    },
    tags: tags(["muscle-attachments"]),
    sourceIds: SRC,
  },
  {
    id: "d-ham-check",
    unit: "E. The hamstrings",
    title: "Check: two joints",
    required: true,
    objectiveIds: ["o5"],
    visual: scene([HIP, FEM, TIB, FIB, ...HAMSTRINGS, BFS, AM], thigh(), { labels: "selected" }),
    activity: {
      template: "multi_choice",
      completion: "correct-or-solution",
      prompt:
        "Which of these muscles both extend the hip and flex the knee? Select all that apply.",
      options: [
        { id: "st", text: "Semitendinosus" },
        { id: "sm", text: "Semimembranosus" },
        { id: "bfl", text: "Biceps femoris, long head" },
        {
          id: "bfs",
          text: "Biceps femoris, short head",
          feedback: "The short head arises from the femur, so it crosses only the knee.",
        },
        {
          id: "am",
          text: "Adductor magnus, hamstring part",
          feedback: "It ends on the femur, so it crosses only the hip.",
        },
        {
          id: "qf",
          text: "Quadratus femoris",
          feedback: "Quadratus femoris is a short lateral rotator of the hip.",
        },
      ],
      correct: ["st", "sm", "bfl"],
      explanation:
        "Only the true hamstrings cross both the hip and the knee: semitendinosus, semimembranosus and the long head of biceps femoris.",
    },
    tags: tags(["muscle-actions"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- F. Nerves and function
  {
    id: "d-func-reveal",
    unit: "F. Nerves and function",
    title: "Which nerve, which job?",
    required: true,
    objectiveIds: ["o6"],
    visual: scene([...BONES, GMIN, TFL, SGN], side()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each nerve and the muscles it serves.",
      layers: [
        {
          id: "superior",
          label: "Superior gluteal nerve: the abductors",
          text: "The superior gluteal nerve (L4–S1) runs between gluteus medius and minimus and supplies both, then tensor fasciae latae. These are the hip abductors that keep the pelvis level when you stand on one leg.",
          visual: scene([...BONES, GMED, GMIN, TFL, SGN], side(), {
            opacity: { [GMED]: 0.25, [GMIN]: 0.45 },
            highlight: [...hl("primary", SGN), ...hl("secondary", GMIN, TFL)],
            guidedLabels: labels(SGN, TFL),
          }),
        },
        {
          id: "inferior",
          label: "Inferior gluteal nerve: the extensor",
          text: "The inferior gluteal nerve (L5–S2) supplies only gluteus maximus, the powerful hip extensor used to rise from a chair or climb. It is not modelled in 3D.",
          visual: scene([...BONES, GMAX], back(), {
            highlight: hl("primary", GMAX),
            guidedLabels: labels(GMAX),
          }),
        },
        {
          id: "tibial",
          label: "Tibial division: the hamstrings",
          text: "The tibial part of the sciatic nerve supplies semitendinosus, semimembranosus, the long head of biceps and the hamstring part of adductor magnus.",
          visual: scene([HIP, FEM, SCN, ...HAMSTRINGS, BFS, AM], thigh(), {
            highlight: hl("primary", ...HAMSTRINGS, AM),
            guidedLabels: labels(SCN, ST, BFL),
          }),
        },
        {
          id: "fibular",
          label: "Common fibular division: one muscle",
          text: "The common fibular part supplies just one thigh muscle: the short head of biceps femoris.",
          visual: scene([HIP, FEM, SCN, ...HAMSTRINGS, BFS, AM], thigh(), {
            opacity: { [BFL]: 0.3 },
            highlight: hl("primary", BFS),
            guidedLabels: labels(BFS),
          }),
        },
        {
          id: "skin",
          label: "Posterior femoral cutaneous nerve",
          text: "The posterior femoral cutaneous nerve (S1–S3) leaves below piriformis with the sciatic nerve, runs down superficial to it under the deep fascia and supplies the skin of the back of the thigh and the popliteal fossa.",
          visual: scene([HIP, FEM, SAC, SCN, PFCN, ...HAMSTRINGS], cam("posterior", [PFCN], 1.2), {
            highlight: hl("primary", PFCN),
            guidedLabels: labels(PFCN, SCN),
          }),
        },
      ],
    },
    tags: tags(["innervation", "nerve-courses"], ["nervous", "muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-func-sort",
    unit: "F. Nerves and function",
    title: "Sort muscles by nerve",
    required: true,
    objectiveIds: ["o6"],
    visual: scene([...BONES, GMAX, GMED, TFL, ...HAMSTRINGS, BFS], back([HIP, ST], 1.1), {
      labels: "selected",
    }),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each muscle by the nerve that supplies it.",
      categories: [
        { id: "superior", label: "Superior gluteal nerve" },
        { id: "inferior", label: "Inferior gluteal nerve" },
        { id: "tibial", label: "Sciatic: tibial division" },
        { id: "fibular", label: "Sciatic: common fibular division" },
      ],
      items: [
        { id: "gmed", text: "Gluteus medius" },
        { id: "tfl", text: "Tensor fasciae latae" },
        { id: "gmax", text: "Gluteus maximus" },
        { id: "st", text: "Semitendinosus" },
        { id: "bfl", text: "Biceps femoris, long head" },
        { id: "bfs", text: "Biceps femoris, short head" },
      ],
      answer: {
        gmed: "superior",
        tfl: "superior",
        gmax: "inferior",
        st: "tibial",
        bfl: "tibial",
        bfs: "fibular",
      },
      itemFeedback: {
        tfl: "Tensor fasciae latae is the third muscle of the superior gluteal nerve.",
        bfs: "The short head is the only thigh muscle of the common fibular division.",
        bfl: "The long head is a true hamstring: tibial division.",
      },
      explanation:
        "Superior gluteal: gluteus medius, minimus and tensor fasciae latae. Inferior gluteal: gluteus maximus. Tibial division: the true hamstrings. Common fibular division: the short head of biceps.",
    },
    tags: tags(["innervation"], ["nervous", "muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-func-walk",
    unit: "F. Nerves and function",
    title: "Check: keeping the pelvis level",
    required: true,
    objectiveIds: ["o6", "o7"],
    significance:
      "In walking, each limb spends part of every stride alone on the ground. The abductors of that limb hold the pelvis level over it.",
    visual: scene([...BONES, GMED, GMIN], back(), { guidedLabels: labels(GMED) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "As you lift your LEFT foot to step forward, which muscles stop the left side of your pelvis from dropping?",
      options: [
        { id: "right-abductors", text: "Right gluteus medius and minimus" },
        {
          id: "left-abductors",
          text: "Left gluteus medius and minimus",
          feedback:
            "The left limb is in the air. The muscles that work are on the limb that bears the weight.",
        },
        {
          id: "right-gmax",
          text: "Right gluteus maximus",
          feedback:
            "Gluteus maximus extends the hip; it is not the main stabiliser in level walking.",
        },
      ],
      correct: "right-abductors",
      explanation:
        "The abductors of the stance (right) limb pull on the pelvis from the greater trochanter and stop the unsupported left side from sagging. If they are weak, the unsupported side drops — the Trendelenburg sign you will meet in Apply.",
    },
    tags: tags(["functional-significance", "muscle-actions"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Interact

const INTERACT: StepDef[] = [
  {
    id: "i-unlabel-gmax",
    title: "Name the highlighted muscle (1)",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...BONES, GMAX, GMED, ITT, ...HAMSTRINGS], back([HIP, ST], 1.1), {
      highlight: hl("primary", GMAX),
    }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: GMAX,
      accepted: ["gluteus maximus", "gluteus maximus muscle", "glutaeus maximus"],
      wrongFeedback: {
        "gluteus medius":
          "Gluteus medius lies higher and deeper; this is the large superficial muscle.",
        "gluteus minimus": "Gluteus minimus is the deepest of the three gluteal muscles.",
      },
      hints: [
        "It is the largest muscle of the buttock.",
        "It is the most superficial gluteal muscle.",
      ],
      explanation:
        "Gluteus maximus — the superficial hip extensor, supplied by the inferior gluteal nerve.",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-unlabel-piriformis",
    title: "Name the highlighted muscle (2)",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, ...ROTATORS, SCN], deep(), { highlight: hl("primary", PIRI) }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: PIRI,
      accepted: ["piriformis", "piriformis muscle"],
      wrongFeedback: {
        "obturator internus":
          "Obturator internus leaves through the LESSER sciatic foramen, lower down.",
        "gemellus superior":
          "The gemelli lie below this muscle, either side of obturator internus.",
        "superior gemellus":
          "The gemelli lie below this muscle, either side of obturator internus.",
        "gluteus minimus": "Gluteus minimus lies above and in front, on the outer ilium.",
      },
      hints: [
        "It arises inside the pelvis, from the front of the sacrum.",
        "The sciatic nerve usually emerges just below it.",
      ],
      explanation: "Piriformis — the landmark muscle of the gluteal region.",
    },
    tags: tags(["identification", "foramina"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-label-deep",
    title: "Label the deep gluteal region",
    required: true,
    objectiveIds: ["o2", "o3", "o4"],
    visual: bare([...BONES, GMED, ...ROTATORS, SCN], deep()),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered marker its name. One label in the bank is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: QF },
        { id: "m2", ref: SCN },
        { id: "m3", ref: GMED },
        { id: "m4", ref: PIRI },
      ],
      labels: [
        { id: "piriformis", text: "Piriformis" },
        { id: "sciatic", text: "Sciatic nerve" },
        { id: "qf", text: "Quadratus femoris" },
        { id: "gmed", text: "Gluteus medius" },
        { id: "gmax", text: "Gluteus maximus" },
      ],
      answer: { m1: "qf", m2: "sciatic", m3: "gmed", m4: "piriformis" },
      hints: [
        "Start with the muscle that fills the greater sciatic foramen.",
        "The thick nerve emerges below it.",
      ],
      explanation:
        "Piriformis (4) with the sciatic nerve (2) emerging below it and descending over quadratus femoris (1); gluteus medius (3) lies above. Gluteus maximus has been removed.",
    },
    tags: tags(["identification", "relationships"], ["muscular", "nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-assemble-hamstrings",
    title: "Rebuild the hamstrings",
    required: true,
    objectiveIds: ["o5"],
    body: ["Selecting a muscle shows it in place. Deselect it to remove it again."],
    visual: scene([HIP, FEM, TIB, FIB, SCN], thigh(), { labels: "selected" }),
    activity: {
      template: "assemble_scene",
      completion: "correct-or-solution",
      prompt:
        "Select every true hamstring: the muscles that arise from the ischial tuberosity and cross both the hip and the knee.",
      candidates: [ST, SM, BFL, BFS, AM, GRA, GMAX],
      required: [ST, SM, BFL],
      itemFeedback: {
        [ST]: "Semitendinosus belongs: ischial tuberosity to the pes anserinus.",
        [SM]: "Semimembranosus belongs: ischial tuberosity to the medial tibial condyle.",
        [BFL]: "The long head of biceps belongs: ischial tuberosity to the fibular head.",
        [BFS]:
          "The short head of biceps does not belong: it arises from the femur and crosses only the knee.",
        [AM]: "Adductor magnus does not belong: its hamstring part ends on the femur, so it crosses only the hip.",
        [GRA]:
          "Gracilis does not belong: it arises from the pubis and is a medial-compartment muscle.",
        [GMAX]:
          "Gluteus maximus does not belong: it is a gluteal muscle that does not reach the leg bones.",
      },
      hints: ["There are three.", "Each one attaches to the ischial tuberosity and to a leg bone."],
      explanation:
        "The true hamstrings are semitendinosus, semimembranosus and the long head of biceps femoris.",
    },
    tags: tags(["reconstruction", "compartments"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-order-rotators",
    title: "Order the short rotators",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...BONES, ...ROTATORS], deep()),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt: "Order the short lateral rotators from superior to inferior.",
      items: [
        { id: "piriformis", text: "Piriformis" },
        { id: "gem-sup", text: "Superior gemellus" },
        { id: "oi", text: "Obturator internus" },
        { id: "gem-inf", text: "Inferior gemellus" },
        { id: "qf", text: "Quadratus femoris" },
      ],
      initialOrder: ["oi", "qf", "gem-sup", "piriformis", "gem-inf"],
      correctOrder: ["piriformis", "gem-sup", "oi", "gem-inf", "qf"],
      startLabel: "Superior",
      endLabel: "Inferior",
      hints: [
        "The muscle in the greater sciatic foramen is highest.",
        "The two gemelli sandwich obturator internus.",
      ],
      explanation:
        "From above down: piriformis, superior gemellus, obturator internus, inferior gemellus, quadratus femoris.",
    },
    tags: tags(["relationships", "layers"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-categorize-foramina",
    title: "Which foramen?",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("gluteal-foramina", false),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each structure by the sciatic foramen (or foramina) it passes through.",
      categories: [
        { id: "greater", label: "Greater foramen only" },
        { id: "lesser", label: "Lesser foramen only" },
        { id: "both", label: "Both foramina" },
      ],
      items: [
        { id: "piriformis", text: "Piriformis" },
        { id: "sciatic", text: "Sciatic nerve" },
        { id: "sgn", text: "Superior gluteal nerve" },
        { id: "oi", text: "Tendon of obturator internus" },
        { id: "pudendal", text: "Pudendal nerve" },
        { id: "ipa", text: "Internal pudendal artery" },
      ],
      answer: {
        piriformis: "greater",
        sciatic: "greater",
        sgn: "greater",
        oi: "lesser",
        pudendal: "both",
        ipa: "both",
      },
      itemFeedback: {
        oi: "Obturator internus arises inside the pelvis and leaves through the lesser foramen.",
        pudendal:
          "The pudendal nerve leaves through the greater foramen and re-enters through the lesser.",
        ipa: "The internal pudendal artery follows the pudendal nerve through both foramina.",
      },
      explanation:
        "Greater only: piriformis, the sciatic and superior gluteal nerves. Lesser only: the obturator internus tendon. Both: the pudendal nerve, internal pudendal vessels and nerve to obturator internus.",
    },
    tags: tags(["foramina"], ["nervous", "arterial", "muscular"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "i-orient-lateral",
    title: "Rotate to the side of the hip",
    required: true,
    objectiveIds: ["o1"],
    visual: bare([...BONES, GMAX, GMED, TFL, ITT], back()),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt:
        "You start behind the subject. Rotate until you are looking at the lateral side of the right hip.",
      target: "right-lateral",
      toleranceDeg: 30,
      targetDescription: "the lateral side of the right hip",
      hints: ["Lateral is away from the midline.", "Turn a quarter of the way round."],
      explanation:
        "The lateral side of the right hip faces the subject's right. From here tensor fasciae latae and the iliotibial tract face you.",
    },
    tags: tags(["orientation"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-identify-lateral",
    title: "Find the iliotibial tract",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...BONES, GMAX, GMED, TFL, ITT], side()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "From the lateral side, select the band of deep fascia that receives both gluteus maximus and tensor fasciae latae.",
      target: ITT,
      candidates: [ITT, TFL, GMAX, GMED],
      wrongFeedback: {
        [TFL]: "That is tensor fasciae latae, one of the two muscles that pull on the band.",
        [GMAX]: "That is gluteus maximus; most of its fibres insert into the band.",
        [GMED]: "That is gluteus medius, which inserts on the greater trochanter instead.",
      },
      hints: ["It runs down the whole lateral thigh.", "It ends on the lateral tibia."],
      explanation:
        "The iliotibial tract is the thickened lateral part of the fascia lata, running from the iliac crest to the lateral tibial condyle.",
    },
    tags: tags(["identification-multiple-views"], ["muscular", "connective"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-match-relations",
    title: "Match nerves and relationships",
    required: true,
    objectiveIds: ["o3", "o4", "o6"],
    visual: scene([...BONES, GMIN, ...ROTATORS, SCN, PFCN, PUD, SGN], deep(), {
      labels: "selected",
    }),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each nerve with the statement that describes it.",
      prompts: [
        { id: "sgn", text: "Superior gluteal nerve" },
        { id: "sciatic", text: "Sciatic nerve" },
        { id: "pfcn", text: "Posterior femoral cutaneous nerve" },
        { id: "pudendal", text: "Pudendal nerve" },
      ],
      options: [
        { id: "between", text: "Runs between gluteus medius and minimus" },
        { id: "biceps", text: "Lies deep to the long head of biceps femoris in the thigh" },
        { id: "skin", text: "Supplies the skin of the back of the thigh" },
        { id: "spine", text: "Crosses the sacrospinous ligament to reach the perineum" },
        { id: "gmax", text: "Supplies gluteus maximus" },
      ],
      answer: { sgn: "between", sciatic: "biceps", pfcn: "skin", pudendal: "spine" },
      explanation:
        "Superior gluteal: between medius and minimus. Sciatic: deep to biceps in the thigh. Posterior femoral cutaneous: skin of the back of the thigh. Pudendal: around the sacrospinous ligament into the perineum. Gluteus maximus belongs to the inferior gluteal nerve.",
    },
    tags: tags(["relationships", "nerve-courses"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-label-diagram",
    title: "Label the ligaments and foramina",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("gluteal-foramina", false),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered point its name. One label in the bank is not used.",
      surface: { kind: "diagram", diagramId: "gluteal-foramina" },
      anchors: [
        { id: "p1", ref: "lesser-foramen" },
        { id: "p2", ref: "sacrotuberous" },
        { id: "p3", ref: "greater-foramen" },
        { id: "p4", ref: "sacrospinous" },
      ],
      labels: [
        { id: "greater", text: "Greater sciatic foramen" },
        { id: "lesser", text: "Lesser sciatic foramen" },
        { id: "sacrospinous", text: "Sacrospinous ligament" },
        { id: "sacrotuberous", text: "Sacrotuberous ligament" },
        { id: "obturator", text: "Obturator foramen" },
      ],
      answer: { p1: "lesser", p2: "sacrotuberous", p3: "greater", p4: "sacrospinous" },
      hints: [
        "The shorter ligament runs to the ischial spine.",
        "The larger opening lies above that ligament.",
      ],
      explanation:
        "The sacrospinous ligament (4) separates the greater sciatic foramen (3) above from the lesser sciatic foramen (1) below; the sacrotuberous ligament (2) closes both behind. The obturator foramen is in the front of the hip bone.",
    },
    tags: tags(["foramina", "alternative-representations"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
];

// ============================================================================ Apply

const APPLY: StepDef[] = [
  {
    id: "a-injection",
    title: "A safe place for an injection",
    required: true,
    objectiveIds: ["o4", "o7"],
    significance:
      "Anatomy only: why one part of the buttock is chosen for intramuscular injections. It is not a procedure guide.",
    visual: {
      kind: "diagram",
      diagramId: "gluteal-quadrants",
      labels: false,
      revealAfter: ["sciatic-path"],
    },
    activity: {
      template: "identify_image_region",
      completion: "correct-or-solution",
      prompt:
        "The buttock is divided into quadrants by lines through the middle of the region. Select the quadrant where an injection into gluteal muscle is least likely to injure the sciatic nerve.",
      diagramId: "gluteal-quadrants",
      target: "superolateral",
      wrongFeedback: {
        inferomedial:
          "The sciatic nerve runs down through the lower, medial part of the buttock — the most dangerous quadrant.",
        inferolateral:
          "The sciatic nerve passes close to this quadrant as it curves down from the foramen.",
        superomedial:
          "This quadrant lies over the greater sciatic foramen, where the gluteal vessels and nerves emerge.",
      },
      hints: [
        "The sciatic nerve emerges near the middle of the lower buttock.",
        "Choose the quadrant furthest from its course.",
      ],
      explanation:
        "The upper outer (superolateral) quadrant lies over gluteus medius and minimus, well away from the sciatic nerve, which descends through the lower medial part of the buttock.",
    },
    tags: tags(["clinical", "surface-anatomy"], ["nervous", "muscular"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "a-surface-marking",
    title: "Where is the nerve under the skin?",
    required: true,
    objectiveIds: ["o1", "o4"],
    visual: scene([SKIN, HIP, FEM, SAC, SCN], back(), {
      opacity: { [SKIN]: 0.15 },
      guidedLabels: [
        { id: FEM, landmark: "greaterTrochanter" },
        { id: HIP, landmark: "ischialTuberosity" },
        { id: HIP, landmark: "iliacCrest" },
      ],
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "Using only landmarks you can feel, where would you expect the sciatic nerve as it descends behind the hip?",
      options: [
        {
          id: "midway",
          text: "About midway between the greater trochanter and the ischial tuberosity",
        },
        {
          id: "trochanter",
          text: "Directly over the greater trochanter",
          feedback:
            "The trochanter is lateral to the nerve; the nerve lies on the short rotators medial to it.",
        },
        {
          id: "crest",
          text: "Just below the iliac crest",
          feedback: "That is high in the buttock, over gluteus medius and minimus.",
        },
      ],
      correct: "midway",
      explanation:
        "The nerve descends between the two bony points, slightly nearer the ischial tuberosity — a key reason to keep away from the lower medial buttock.",
    },
    tags: tags(["surface-anatomy", "relationships"], ["nervous", "skeletal"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-trendelenburg-case",
    title: "Case: a lurching gait",
    required: true,
    objectiveIds: ["o6", "o7"],
    significance:
      "Anatomy only: the case links findings to the superior gluteal nerve and the hip abductors. It is not diagnostic or management training.",
    visual: bare(
      [...BONES, GMIN, TFL, ...ROTATORS, SGN, SCN, PFCN, NQF],
      cam("posterior", [PIRI, GMIN], 1.6),
      { opacity: { [GMIN]: 0.4 } },
    ),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind these findings.",
      case: {
        title: "A lurching gait",
        context:
          "A 62-year-old woman walks with a lurch after an operation on her right hip through the side of the buttock.",
        findings: [
          "Standing on her right leg, the LEFT side of her pelvis drops",
          "When walking she leans her trunk to the right each time she steps on the right leg",
          "Weak abduction of the right hip",
          "Sensation is normal",
        ],
      },
      questions: [
        {
          id: "nerve",
          template: "identify_3d",
          completion: "correct-or-solution",
          prompt: "Select the nerve whose injury best explains these findings.",
          target: SGN,
          candidates: [SGN, SCN, PFCN, NQF],
          wrongFeedback: {
            [SCN]:
              "The sciatic nerve supplies the hamstrings and everything below the knee — not the abductors.",
            [PFCN]: "The posterior femoral cutaneous nerve is sensory, and sensation is normal.",
            [NQF]: "The nerve to quadratus femoris supplies a lateral rotator, not the abductors.",
          },
          hints: ["Which nerve supplies the hip abductors?"],
          explanation:
            "The superior gluteal nerve supplies gluteus medius, gluteus minimus and tensor fasciae latae, and can be injured in lateral approaches to the hip.",
        },
        {
          id: "muscles",
          template: "multi_choice",
          completion: "correct-or-solution",
          prompt: "Weakness of which muscles explains the findings? Select all that apply.",
          options: [
            { id: "gmed", text: "Gluteus medius" },
            { id: "gmin", text: "Gluteus minimus" },
            { id: "tfl", text: "Tensor fasciae latae" },
            {
              id: "gmax",
              text: "Gluteus maximus",
              feedback: "Gluteus maximus (inferior gluteal nerve) extends the hip.",
            },
            {
              id: "pir",
              text: "Piriformis",
              feedback: "Piriformis is a lateral rotator with its own nerve.",
            },
          ],
          correct: ["gmed", "gmin", "tfl"],
          explanation: "All three are supplied by the superior gluteal nerve and abduct the hip.",
        },
        {
          id: "side",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why does the LEFT side of the pelvis drop when she stands on her RIGHT leg?",
          options: [
            {
              id: "stance",
              text: "The right abductors cannot hold the pelvis level over the right hip",
            },
            {
              id: "left",
              text: "Her left abductors are weak",
              feedback: "The left leg is off the ground; its muscles are not holding the pelvis.",
            },
            {
              id: "adductors",
              text: "Her right adductors are weak",
              feedback: "Adductor weakness would not tip the pelvis this way.",
            },
          ],
          correct: "stance",
          explanation:
            "This is a positive Trendelenburg sign on the right: the abductors of the stance limb fail, so the unsupported side sags.",
        },
        {
          id: "lean",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why does leaning her trunk to the right help?",
          options: [
            {
              id: "centre",
              text: "It moves her centre of gravity over the right hip, so the weak abductors have less to do",
            },
            {
              id: "stretch",
              text: "It stretches the injured nerve",
              feedback: "The lean is a mechanical compensation, not a treatment of the nerve.",
            },
            {
              id: "hamstrings",
              text: "It lets the hamstrings take over abduction",
              feedback: "The hamstrings extend the hip and flex the knee; they do not abduct.",
            },
          ],
          correct: "centre",
          explanation:
            "Shifting the body's weight over the stance hip shortens the lever the abductors must work against.",
        },
      ],
      explanation: "The hip abductors and their nerve explain both the sign and the gait.",
    },
    tags: tags(
      ["clinical", "nerve-injury", "functional-significance"],
      ["nervous", "muscular"],
      "advanced",
    ),
    sourceIds: SRC,
  },
  {
    id: "a-dislocation-case",
    title: "Case: after a dashboard injury",
    required: true,
    objectiveIds: ["o4", "o7"],
    significance:
      "Anatomy only: the case links findings to the sciatic nerve's position behind the hip. It is not diagnostic or management training.",
    visual: bare([...BONES, ...ROTATORS, SCN, PFCN, SGN, PUD], deep()),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind these findings.",
      case: {
        title: "After a dashboard injury",
        context:
          "A 28-year-old front-seat passenger's flexed right knee struck the dashboard in a crash. His right hip dislocated backwards and has been put back.",
        findings: [
          "He cannot lift (dorsiflex) his right foot",
          "Numbness over the lateral leg and the top of the foot",
          "Knee extension is strong",
          "Sensation over the medial leg is normal",
        ],
      },
      questions: [
        {
          id: "nerve",
          template: "identify_3d",
          completion: "correct-or-solution",
          prompt: "Select the nerve most likely stretched by the dislocated femoral head.",
          target: SCN,
          candidates: [SCN, PFCN, SGN, PUD],
          wrongFeedback: {
            [PFCN]:
              "The posterior femoral cutaneous nerve is purely sensory to the back of the thigh.",
            [SGN]: "The superior gluteal nerve lies above piriformis and supplies the abductors.",
            [PUD]: "The pudendal nerve turns medially into the perineum.",
          },
          hints: ["Which nerve lies directly behind the hip joint?"],
          explanation:
            "The sciatic nerve lies on the short rotators directly behind the hip joint, in the path of a head driven backwards.",
        },
        {
          id: "division",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Foot drop and numbness on the top of the foot point to which part of the nerve?",
          options: [
            { id: "fibular", text: "The common fibular division" },
            {
              id: "tibial",
              text: "The tibial division",
              feedback: "The tibial division supplies plantarflexors and the sole.",
            },
            {
              id: "pfcn",
              text: "The posterior femoral cutaneous branch",
              feedback: "It is a separate nerve supplying the back of the thigh.",
            },
          ],
          correct: "fibular",
          explanation:
            "The common fibular division supplies the dorsiflexors and the skin of the lateral leg and dorsum of the foot; it is the division most often affected after hip dislocation.",
        },
        {
          id: "spared",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why is sensation over the medial leg normal?",
          options: [
            {
              id: "saphenous",
              text: "It is supplied by the saphenous nerve, a branch of the femoral nerve",
            },
            {
              id: "tibial",
              text: "The tibial nerve supplies it and is intact",
              feedback: "The medial leg is not tibial territory.",
            },
            {
              id: "obturator",
              text: "The obturator nerve supplies it",
              feedback: "The obturator nerve supplies a patch of medial thigh, not the leg.",
            },
          ],
          correct: "saphenous",
          explanation:
            "The saphenous nerve (femoral, L3–L4) supplies the medial leg, so a sciatic lesion spares it — and knee extension, also femoral, stays strong.",
        },
      ],
      explanation: "The sciatic nerve's position behind the hip explains the injury.",
    },
    tags: tags(["clinical", "nerve-injury"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "a-variation",
    title: "Anatomical variation",
    required: true,
    objectiveIds: ["o3", "o4"],
    visual: scene([...BONES, ...ROTATORS, SCN], deep(), { guidedLabels: labels(PIRI) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "In some people the common fibular part of the sciatic nerve passes through piriformis instead of below it. What follows?",
      options: [
        {
          id: "variant",
          text: "It is a common variant; the nerve can be irritated where it pierces the muscle",
        },
        {
          id: "abnormal",
          text: "The person must have had an injury",
          feedback: "This is developmental variation, present from birth.",
        },
        {
          id: "different",
          text: "That nerve cannot be the sciatic nerve",
          feedback:
            "Nerves are identified by their roots, course and distribution, not by one relationship.",
        },
      ],
      correct: "variant",
      explanation:
        "The division can occur within the pelvis, with the common fibular part piercing or passing above piriformis. Most people with the variant have no symptoms; it is one proposed basis for buttock pain blamed on piriformis.",
    },
    tags: tags(["variation"], ["nervous", "muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-avulsion",
    title: "A sprinter's injury",
    required: true,
    objectiveIds: ["o5", "o7"],
    visual: scene([HIP, FEM, SCN, ...HAMSTRINGS, AM], back([HIP, ST], 1.1), {
      guidedLabels: [{ id: HIP, landmark: "ischialTuberosity" }],
      opacity: { [ST]: 0.4, [BFL]: 0.4, [SM]: 0.4 },
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "A 15-year-old sprinter feels a sudden pain under his buttock at the start of a race. Pulling on which bone could the hamstrings tear away a fragment?",
      options: [
        { id: "ischial", text: "The ischial tuberosity" },
        {
          id: "trochanter",
          text: "The greater trochanter",
          feedback:
            "The gluteal muscles and short rotators attach to the greater trochanter, not the hamstrings.",
        },
        {
          id: "fibula",
          text: "The head of the fibula",
          feedback: "Biceps inserts there, but the pain is under the buttock — at the origin.",
        },
      ],
      correct: "ischial",
      explanation:
        "The true hamstrings arise together from the ischial tuberosity. In adolescents a forceful contraction can avulse it; the sciatic nerve lies just lateral, so it can be involved.",
    },
    tags: tags(["clinical", "muscle-attachments"], ["muscular", "skeletal"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Test Yourself

const TEST: StepDef[] = [
  {
    id: "t-gmed",
    title: "Gluteus medius in 3D",
    neutralTitle: testTitle(1, "Gluteal muscles"),
    concept: "Gluteal muscles",
    reviewStepId: "d-glut-reveal",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...BONES, GMED, TFL, ...ROTATORS], side()),
    activity: {
      template: "identify_3d",
      completion: "submitted",
      prompt: "Select the muscle that keeps the pelvis level when the opposite foot is lifted.",
      target: GMED,
      candidates: [GMED, TFL, PIRI, QF],
      explanation: "Gluteus medius (with gluteus minimus deep to it) abducts the stance hip.",
    },
    tags: tags(["muscle-actions"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-name-sciatic",
    title: "Name the sciatic nerve",
    neutralTitle: testTitle(2, "Nerves"),
    concept: "The sciatic nerve",
    reviewStepId: "d-sci-reveal",
    required: true,
    objectiveIds: ["o4"],
    visual: bare([...BONES, ...ROTATORS, SCN, PFCN], deep(), { highlight: hl("primary", SCN) }),
    activity: {
      template: "unlabel_3d",
      completion: "submitted",
      prompt: "Type the name of the highlighted structure.",
      target: SCN,
      accepted: ["sciatic nerve", "sciatic", "ischiadic nerve"],
      explanation: "The sciatic nerve, emerging below piriformis.",
    },
    tags: tags(["nerve-courses"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-piriformis-sort",
    title: "Above and below piriformis",
    neutralTitle: testTitle(3, "Foramina"),
    concept: "Piriformis and the foramina",
    reviewStepId: "d-pir-reveal",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("gluteal-foramina", false),
    activity: {
      template: "categorize_items",
      completion: "submitted",
      prompt: "Sort each structure: does it leave the pelvis above or below piriformis?",
      categories: [
        { id: "above", label: "Above piriformis" },
        { id: "below", label: "Below piriformis" },
      ],
      items: [
        { id: "ign", text: "Inferior gluteal nerve" },
        { id: "sgv", text: "Superior gluteal vessels" },
        { id: "nqf", text: "Nerve to quadratus femoris" },
        { id: "sgn", text: "Superior gluteal nerve" },
        { id: "pfcn", text: "Posterior femoral cutaneous nerve" },
      ],
      answer: { ign: "below", sgv: "above", nqf: "below", sgn: "above", pfcn: "below" },
      explanation:
        "Only the superior gluteal nerve and vessels pass above piriformis; everything else passes below.",
    },
    tags: tags(["foramina"], ["nervous", "arterial"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-greater-foramen",
    title: "Greater sciatic foramen",
    neutralTitle: testTitle(4, "Foramina"),
    concept: "Piriformis and the foramina",
    reviewStepId: "d-pir-region",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("gluteal-foramina", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the greater sciatic foramen.",
      diagramId: "gluteal-foramina",
      target: "greater-sciatic-foramen",
      explanation:
        "The greater sciatic foramen lies above the sacrospinous ligament; piriformis passes through it.",
    },
    tags: tags(["foramina"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-hamstring-nerves",
    title: "Hamstring nerve supply",
    neutralTitle: testTitle(5, "Innervation"),
    concept: "Nerves and function",
    reviewStepId: "d-func-reveal",
    required: true,
    objectiveIds: ["o5", "o6"],
    visual: bare([HIP, FEM, ...HAMSTRINGS, BFS, AM], thigh()),
    activity: {
      template: "categorize_items",
      completion: "submitted",
      prompt: "Sort each muscle by the part of the sciatic nerve that supplies it.",
      categories: [
        { id: "tibial", label: "Tibial division" },
        { id: "fibular", label: "Common fibular division" },
      ],
      items: [
        { id: "sm", text: "Semimembranosus" },
        { id: "bfs", text: "Biceps femoris, short head" },
        { id: "am", text: "Adductor magnus, hamstring part" },
        { id: "st", text: "Semitendinosus" },
      ],
      answer: { sm: "tibial", bfs: "fibular", am: "tibial", st: "tibial" },
      explanation:
        "Everything is tibial division except the short head of biceps femoris (common fibular division).",
    },
    tags: tags(["innervation"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-label-thigh",
    title: "Label the posterior thigh",
    neutralTitle: testTitle(6, "Identification"),
    concept: "The hamstrings",
    reviewStepId: "d-ham-reveal",
    required: true,
    objectiveIds: ["o5"],
    visual: bare([HIP, FEM, TIB, FIB, ...HAMSTRINGS, BFS, AM, GRA], thigh()),
    activity: {
      template: "label_anchors",
      completion: "submitted",
      prompt: "Give each numbered marker its name. One label is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: BFL },
        { id: "m2", ref: GRA },
        { id: "m3", ref: ST },
        { id: "m4", ref: SM },
      ],
      labels: [
        { id: "bfl", text: "Biceps femoris, long head" },
        { id: "gracilis", text: "Gracilis" },
        { id: "st", text: "Semitendinosus" },
        { id: "sm", text: "Semimembranosus" },
        { id: "vl", text: "Vastus lateralis" },
      ],
      answer: { m1: "bfl", m2: "gracilis", m3: "st", m4: "sm" },
      explanation:
        "1 long head of biceps femoris, 2 gracilis, 3 semitendinosus, 4 semimembranosus. Vastus lateralis is not shown.",
    },
    tags: tags(["identification"], ["muscular"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-trendelenburg",
    title: "Trendelenburg sign",
    neutralTitle: testTitle(7, "Clinical anatomy"),
    concept: "Hip abductors and their nerve",
    reviewStepId: "a-trendelenburg-case",
    required: true,
    objectiveIds: ["o6", "o7"],
    visual: bare([...BONES, GMED, GMIN], back()),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt:
        "Standing on his LEFT leg, a patient's RIGHT pelvis drops. Which nerve is most likely injured?",
      options: [
        { id: "left-sgn", text: "Left superior gluteal nerve" },
        { id: "right-sgn", text: "Right superior gluteal nerve" },
        { id: "left-ign", text: "Left inferior gluteal nerve" },
        { id: "right-sciatic", text: "Right sciatic nerve" },
      ],
      correct: "left-sgn",
      explanation:
        "The stance (left) abductors fail to hold the pelvis, so the right side drops: the left superior gluteal nerve.",
    },
    tags: tags(["clinical", "nerve-injury"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-quadrant",
    title: "Injection quadrant",
    neutralTitle: testTitle(8, "Clinical anatomy"),
    concept: "Safe gluteal injection",
    reviewStepId: "a-injection",
    required: true,
    objectiveIds: ["o7"],
    visual: diagram("gluteal-quadrants", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the quadrant where an intramuscular injection is safest.",
      diagramId: "gluteal-quadrants",
      target: "superolateral",
      explanation:
        "The superolateral quadrant, away from the sciatic nerve in the lower medial buttock.",
    },
    tags: tags(["clinical", "surface-anatomy"], ["nervous"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-sgn-muscles",
    title: "Muscles of the superior gluteal nerve",
    neutralTitle: testTitle(9, "Innervation"),
    concept: "Nerves and function",
    reviewStepId: "d-func-reveal",
    required: true,
    objectiveIds: ["o2", "o6"],
    visual: bare([...BONES, GMAX, GMED, TFL], back()),
    activity: {
      template: "multi_choice",
      completion: "submitted",
      prompt: "Which muscles does the superior gluteal nerve supply? Select all that apply.",
      options: [
        { id: "gmed", text: "Gluteus medius" },
        { id: "gmax", text: "Gluteus maximus" },
        { id: "tfl", text: "Tensor fasciae latae" },
        { id: "pir", text: "Piriformis" },
        { id: "gmin", text: "Gluteus minimus" },
        { id: "qf", text: "Quadratus femoris" },
      ],
      correct: ["gmed", "tfl", "gmin"],
      explanation:
        "Gluteus medius, gluteus minimus and tensor fasciae latae. Gluteus maximus has the inferior gluteal nerve; piriformis and quadratus femoris have their own nerves.",
    },
    tags: tags(["innervation"], ["nervous", "muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-sciatic-lesion",
    title: "Sciatic nerve lesion",
    neutralTitle: testTitle(10, "Clinical anatomy"),
    concept: "Sciatic nerve injury",
    reviewStepId: "a-dislocation-case",
    required: true,
    objectiveIds: ["o4", "o7"],
    visual: bare([HIP, FEM, SCN, ...HAMSTRINGS], thigh()),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt:
        "After complete division of the sciatic nerve in the upper thigh, which movement stays strong?",
      options: [
        { id: "knee-ext", text: "Knee extension" },
        { id: "knee-flex", text: "Knee flexion" },
        { id: "dorsi", text: "Ankle dorsiflexion" },
        { id: "plantar", text: "Ankle plantarflexion" },
      ],
      correct: "knee-ext",
      explanation:
        "Knee extension is quadriceps (femoral nerve). The hamstrings and every muscle below the knee depend on the sciatic nerve.",
    },
    tags: tags(["clinical", "nerve-injury"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-landmarks",
    title: "Surface landmarks",
    neutralTitle: testTitle(11, "Orientation"),
    concept: "Landmarks of the region",
    reviewStepId: "d-orient-tour",
    required: true,
    objectiveIds: ["o1"],
    visual: bare([SKIN, ...BONES], back(), { opacity: { [SKIN]: 0.15 } }),
    activity: {
      template: "match_pairs",
      completion: "submitted",
      prompt: "Match each palpable landmark with what it tells you.",
      prompts: [
        { id: "crest", text: "Iliac crest" },
        { id: "trochanter", text: "Greater trochanter" },
        { id: "tuberosity", text: "Ischial tuberosity" },
      ],
      options: [
        { id: "upper", text: "The upper limit of the gluteal region" },
        { id: "abductors", text: "Where gluteus medius and minimus insert" },
        { id: "sitting", text: "Takes your weight when sitting; hamstrings arise here" },
        { id: "adductor", text: "Where adductor longus arises" },
      ],
      answer: { crest: "upper", trochanter: "abductors", tuberosity: "sitting" },
      explanation:
        "Iliac crest: upper limit. Greater trochanter: gluteus medius and minimus insert. Ischial tuberosity: sitting bone and hamstring origin. Adductor longus arises near the pubic tubercle.",
    },
    tags: tags(["landmarks"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ module

export const GLUTEAL_POSTERIOR_THIGH_MODULE: ModuleDef = {
  id: "gluteal-posterior-thigh",
  title: "Gluteal region and posterior thigh",
  description:
    "Gluteal muscles in layers, piriformis and the sciatic foramina, the sciatic nerve's course, the hamstrings, and how their nerves explain gait and injury.",
  status: "published",
  version: "1.0.0",
  stepIdMigrations: {},
  difficulty: "intermediate",
  side: "right",
  estimatedMinutes: 50,
  preparation: "Revise the bones of the pelvis and femur in Free Anatomy Exploration first.",
  objectives: [
    {
      id: "o1",
      text: "Orient the gluteal region and posterior thigh using palpable landmarks: the iliac crest, greater trochanter and ischial tuberosity.",
    },
    {
      id: "o2",
      text: "Identify the gluteal muscles in layers with their main attachments and actions.",
    },
    {
      id: "o3",
      text: "Explain piriformis as the key to the region, the sciatic foramina and what passes above and below it.",
    },
    {
      id: "o4",
      text: "Trace the sciatic nerve from the greater sciatic foramen to its division above the knee.",
    },
    {
      id: "o5",
      text: "Identify the hamstrings with their attachments and actions, and distinguish the true hamstrings.",
    },
    {
      id: "o6",
      text: "Relate the gluteal nerves and the sciatic divisions to the muscles they supply and to gait.",
    },
    {
      id: "o7",
      text: "Apply the anatomy to gluteal injections, superior gluteal and sciatic nerve injury.",
    },
  ],
  stages: [
    { key: "discover", summary: "Six guided units, from landmarks to function.", steps: DISCOVER },
    {
      key: "interact",
      summary: "Name, label, rebuild, order and sort — with less help.",
      steps: INTERACT,
    },
    { key: "apply", summary: "Surface anatomy, two cases and a sports injury.", steps: APPLY },
    { key: "test", summary: "Eleven retrieval items. Nothing is scored or stored.", steps: TEST },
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
      stepIds: ["d-orient-check", "d-orient-tour"],
    },
    landmarks: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-orient-tour", "a-surface-marking", "t-landmarks"],
    },
    surfaces: {
      status: "not-applicable",
      reason:
        "A regional module; bony surfaces of the hip bone and femur are taught in the hip joint module.",
    },
    boundaries: {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-pir-reveal", "d-pir-region", "i-label-diagram"],
      note: "Boundaries of the sciatic foramina, taught with a schematic (the ligaments are not modelled).",
    },
    compartments: {
      status: "covered",
      objectiveIds: ["o5"],
      stepIds: ["d-ham-reveal", "i-assemble-hamstrings"],
      note: "The posterior compartment of the thigh; the three thigh compartments are compared in the adductor canal module.",
    },
    "identification-multiple-views": {
      status: "covered",
      objectiveIds: ["o2"],
      stepIds: ["i-identify-lateral", "d-glut-identify", "t-gmed"],
    },
    relationships: {
      status: "covered",
      objectiveIds: ["o3", "o4"],
      stepIds: ["d-pir-sort", "i-match-relations", "i-order-rotators", "a-surface-marking"],
    },
    "nerve-courses": {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-sci-reveal", "d-sci-order", "d-pir-pudendal"],
    },
    "vessel-courses": {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-pir-reveal", "d-pir-sort"],
      note: "Gluteal vessels by their exit above or below piriformis; the gluteal arteries are not modelled (veins shown).",
    },
    "muscle-attachments": {
      status: "covered",
      objectiveIds: ["o2", "o5"],
      stepIds: ["d-glut-reveal", "d-ham-match", "a-avulsion"],
    },
    "muscle-actions": {
      status: "covered",
      objectiveIds: ["o2", "o5", "o6"],
      stepIds: ["d-glut-reveal", "d-ham-check", "d-func-walk"],
    },
    innervation: {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-func-reveal", "d-func-sort", "t-sgn-muscles", "t-hamstring-nerves"],
    },
    "arterial-supply": {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-pir-sort", "i-categorize-foramina"],
      note: "Superior and inferior gluteal and internal pudendal arteries, taught in text and schematic only.",
    },
    "venous-drainage": {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-pir-reveal"],
      note: "Superior and inferior gluteal veins shown in 3D.",
    },
    "lymphatic-drainage": {
      status: "not-applicable",
      reason:
        "Lymph from the buttock drains to the superficial inguinal nodes, covered in the femoral triangle module.",
    },
    "joint-anatomy": {
      status: "not-applicable",
      reason: "The hip joint has its own module in this pathway.",
    },
    "functional-significance": {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-func-walk", "d-func-reveal", "a-trendelenburg-case"],
    },
    "clinical-significance": {
      status: "covered",
      objectiveIds: ["o7"],
      stepIds: ["a-injection", "a-trendelenburg-case", "a-dislocation-case", "t-trendelenburg"],
    },
    "independent-retrieval": {
      status: "covered",
      objectiveIds: ["o1", "o2", "o3", "o4", "o5", "o6", "o7"],
      stepIds: TEST.map((t) => t.id),
    },
    "alternative-representations": {
      status: "covered",
      objectiveIds: ["o3", "o7"],
      stepIds: ["d-pir-region", "i-label-diagram", "a-injection"],
    },
  },
  sceneStructures: [
    SKIN,
    HIP,
    FEM,
    SAC,
    TIB,
    FIB,
    GMAX,
    GMED,
    GMIN,
    TFL,
    ITT,
    PIRI,
    GEMS,
    OI,
    GEMI,
    QF,
    BFL,
    BFS,
    ST,
    SM,
    AM,
    GRA,
    SCN,
    PFCN,
    SGN,
    PUD,
    NQF,
    TN,
    CFN,
    SGV,
    IGV,
  ],
  viewAnchors: GLUTEAL_POSTERIOR_THIGH_ANCHORS,
  prefetch: [
    "/models/anatomy/body-frame.bin.gz",
    "/models/anatomy/lower-limb-r-frame.bin.gz",
    "/models/anatomy/lower-limb-r-muscle.bin.gz",
    "/models/anatomy/lower-limb-r-vessels.bin.gz",
    "/models/anatomy/nerves/lower-limb-r.bin.gz",
    "/models/anatomy/nerves/trunk.bin.gz",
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
      ...STANDARD_REVIEW_NOTES,
      "Check especially: the order of the short rotators, the posterior hip dislocation case (common fibular division), and the injection-quadrant wording.",
    ],
  },
};
