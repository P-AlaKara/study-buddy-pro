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
import { ADDUCTOR_CANAL_MEDIAL_THIGH_ANCHORS } from "./adductor-canal-medial-thigh.anchors";

/**
 * Lower Limb → Adductor canal and medial thigh (right side).
 *
 * Written for Medley from standard anatomical knowledge consistent with the cited references and
 * published ahead of expert review (see pathways/README.md → "Review status").
 *
 * 3D: BodyParts3D 4.0 + Z-Anatomy nerves (obturator nerve and both divisions, saphenous nerve).
 * Not modelled in 3D and therefore taught with Medley schematics or in text: the intermuscular
 * septa and fascia lata, the vasto-adductor membrane, the nerve to vastus medialis, the
 * obturator canal and the obturator artery.
 */

const HIP = "FMA16585";
const FEM = "FMA9611";
const TIB = "FMA24476";
const PAT = "FMA24485";
const SKIN = "FMA7163";
const PSO = "FMA18060";
const PEC = "FMA22440";
const AL = "FMA22441";
const AB = "FMA22442";
const AM = "FMA22443";
const GRA = "FMA43882";
const OE = "FMA22299"; // obturator externus
const SAR = "FMA22353";
const VM = "FMA22432";
const RF = "FMA22430";
const VL = "FMA22431";
const VI = "FMA22433";
const ST = "FMA22357";
const SM = "FMA22438";
const BFL = "FMA45887";
const FA = "FMA70248";
const FV = "FMA21185";
const POPA = "FMA77155";
const POPV = "FMA44327";
const DGA = "FMA22506"; // descending genicular artery
const GSV = "FMA21376";
const FN = "medley:femoral-nerve";
const SAPH = "medley:saphenous-nerve";
const ON = "medley:obturator-nerve";
const ONA = "medley:anterior-branch-of-obturator-nerve";
const ONP = "medley:posterior-branch-of-obturator-nerve";

const BONES = [HIP, FEM];
const ADDUCTORS = [PEC, AL, AB, AM, GRA];
const QUADS = [RF, VM, VL, VI];
const CANAL_WALLS = [SAR, VM, AL, AM];
const SRC = ["moore-coa", "gray-anatomy", "bodyparts3d", "z-anatomy", "medley-pathway-notes"];
const SRC_DIAGRAM = ["moore-coa", "gray-anatomy", "medley-schematics", "medley-pathway-notes"];
const tags = tagger("lower-limb/medial-thigh");

/** Whole thigh from the front. */
const front = (margin = 1.15) => cam("anterior", [AL, VM], margin);
/** Medial side of the thigh (the subject's left looks at the right thigh's medial surface). */
const medial = (margin = 1.15) => cam("left-lateral", [AL, GRA], margin);
/** The canal from the front and medial side. */
const canal = (margin = 1.15) => cam("oblique", [VM, AL], margin);
/** The upper medial thigh, where the obturator nerve divides. */
const upper = (margin = 1.6) => cam("anterior", [AB, PEC], margin);

// ============================================================================ Discover

const DISCOVER: StepDef[] = [
  // ---------------------------------------------------------------- A. Three compartments
  {
    id: "d-orient-tour",
    unit: "A. Three compartments",
    title: "The medial side of the thigh",
    required: true,
    objectiveIds: ["o1"],
    body: [
      "The thigh has three muscle compartments. This module explores the medial one and the canal that carries the femoral vessels from the femoral triangle to the back of the knee. Every view shows the right side.",
    ],
    visual: scene([SKIN, ...BONES, PAT, TIB], front(), { opacity: { [SKIN]: 0.18 } }),
    activity: {
      template: "guided_camera_step",
      completion: "confirm",
      prompt: "Visit each camera stop, then confirm you have your bearings.",
      confirmLabel: "I know where I am",
      stops: [
        {
          id: "bones",
          title: "The femur",
          text: "The femur runs obliquely from the hip to the knee, so the thigh is wider above than below. The adductor tubercle, a small bump just above the medial side of the knee, marks the lower end of the adductor muscles.",
          scene: {
            show: [SKIN, ...BONES, PAT, TIB],
            opacity: { [SKIN]: 0.15 },
            labels: "guided",
            guidedLabels: [{ id: FEM }, { id: FEM, landmark: "adductorTubercle" }],
            camera: front(),
          },
        },
        {
          id: "medial",
          title: "From the medial side",
          text: "Seen from the medial side, the adductors fill the inner thigh between the quadriceps in front and the hamstrings behind. Sartorius spirals across them.",
          scene: {
            show: [...BONES, TIB, ...ADDUCTORS, SAR, VM, ST, SM],
            labels: "guided",
            guidedLabels: labels(GRA, SAR, VM),
            camera: medial(),
          },
        },
        {
          id: "groups",
          title: "Three groups of muscles",
          text: "From the front: quadriceps (anterior compartment), adductors (medial compartment, highlighted) and, out of sight behind, the hamstrings (posterior compartment).",
          scene: {
            show: [...BONES, ...QUADS, SAR, ...ADDUCTORS],
            labels: "guided",
            highlight: hl("primary", AL, AB, AM, GRA, PEC),
            guidedLabels: labels(AL, RF),
            camera: front(),
          },
        },
      ],
    },
    tags: tags(["orientation", "landmarks"], ["skeletal", "muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-comp-reveal",
    unit: "A. Three compartments",
    title: "Divide the thigh",
    required: true,
    objectiveIds: ["o1"],
    body: [
      "The fascia lata wraps the thigh. Intermuscular septa run from it to the linea aspera on the back of the femur and divide the thigh into compartments, each with its own nerve.",
    ],
    visual: diagram("thigh-compartments", true),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the septa and each compartment.",
      layers: [
        {
          id: "septa",
          label: "Fascia lata and septa",
          text: "Seen in cross-section: the medial and lateral intermuscular septa (and a thinner posterior one) pass from the fascia lata to the linea aspera. None of these fascial layers is modelled in 3D.",
          visual: diagram("thigh-compartments", true, [
            "lateral-intermuscular-septum",
            "medial-intermuscular-septum",
          ]),
        },
        {
          id: "anterior",
          label: "Anterior compartment: femoral nerve",
          text: "Quadriceps femoris and sartorius extend the knee (sartorius flexes it) and are supplied by the femoral nerve.",
          visual: scene([...BONES, ...QUADS, SAR, ...ADDUCTORS], front(), {
            highlight: hl("primary", ...QUADS, SAR),
            guidedLabels: labels(RF, VM, SAR),
          }),
        },
        {
          id: "medial",
          label: "Medial compartment: obturator nerve",
          text: "Pectineus, the three adductors, gracilis and obturator externus adduct the thigh and are supplied mainly by the obturator nerve.",
          visual: scene([...BONES, ...QUADS, SAR, ...ADDUCTORS], front(), {
            highlight: hl("primary", ...ADDUCTORS),
            guidedLabels: labels(AL, GRA),
          }),
        },
        {
          id: "posterior",
          label: "Posterior compartment: sciatic nerve",
          text: "The hamstrings extend the hip and flex the knee and are supplied by the sciatic nerve (gluteal region and posterior thigh module).",
          visual: scene([...BONES, ...ADDUCTORS, ST, SM, BFL], cam("posterior", [ST, AM], 1.15), {
            highlight: hl("primary", ST, SM, BFL),
            guidedLabels: labels(ST, BFL),
          }),
        },
      ],
    },
    tags: tags(["compartments", "innervation"], ["muscular", "connective", "nervous"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-comp-region",
    unit: "A. Three compartments",
    title: "Find the medial compartment",
    required: true,
    objectiveIds: ["o1"],
    visual: diagram("thigh-compartments", false),
    activity: {
      template: "identify_image_region",
      completion: "correct-or-solution",
      prompt: "This section of the right thigh is seen from below. Select the medial compartment.",
      diagramId: "thigh-compartments",
      target: "medial-compartment",
      wrongFeedback: {
        "anterior-compartment": "That is the anterior compartment, around the front of the femur.",
        "posterior-compartment": "That is the posterior compartment, behind the femur.",
        "medial-intermuscular-septum":
          "That is the medial intermuscular septum, the wall between the anterior and medial compartments.",
        "lateral-intermuscular-septum": "That is the lateral intermuscular septum.",
      },
      hints: [
        "Check the orientation key: medial is on the right.",
        "It lies behind the medial intermuscular septum.",
      ],
      explanation:
        "The medial compartment lies medial and posterior to the medial intermuscular septum, between the anterior and posterior compartments.",
    },
    tags: tags(["compartments", "alternative-representations"], ["connective"]),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- B. Adductors in layers
  {
    id: "d-add-reveal",
    unit: "B. The adductor muscles",
    title: "Peel the adductors",
    required: true,
    objectiveIds: ["o2", "o3"],
    visual: scene([...BONES, ...ADDUCTORS, OE], front()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the medial compartment from front to back.",
      layers: [
        {
          id: "anterior",
          label: "Anterior layer: pectineus and adductor longus",
          text: "Pectineus (from the pectineal line of the pubis) and adductor longus (from the body of the pubis, by a strong tendon just below the pubic tubercle) form the front layer. Both insert on the back of the femur.",
          visual: scene([...BONES, ...ADDUCTORS], front(), {
            highlight: hl("primary", PEC, AL),
            guidedLabels: labels(PEC, AL),
          }),
        },
        {
          id: "middle",
          label: "Middle layer: adductor brevis",
          text: "Remove adductor longus and adductor brevis appears, from the body and inferior ramus of the pubis to the upper linea aspera.",
          visual: scene([...BONES, PEC, AB, AM, GRA], front(), {
            highlight: hl("primary", AB),
            guidedLabels: labels(AB, PEC),
          }),
        },
        {
          id: "posterior",
          label: "Posterior layer: adductor magnus",
          text: "Adductor magnus is the largest and deepest, a broad sheet from the ischiopubic ramus and ischial tuberosity to the whole linea aspera and the adductor tubercle.",
          visual: scene([...BONES, AM, GRA], front(), {
            highlight: hl("primary", AM),
            guidedLabels: labels(AM),
          }),
        },
        {
          id: "gracilis",
          label: "Most medial: gracilis",
          text: "Gracilis is a long, strap-like muscle on the medial edge, from the pubis to the upper medial tibia (pes anserinus). It is the only adductor that crosses the knee.",
          visual: scene([...BONES, TIB, ...ADDUCTORS], medial(), {
            highlight: hl("primary", GRA),
            guidedLabels: labels(GRA, AM),
          }),
        },
        {
          id: "oe",
          label: "Deep, at the hip: obturator externus",
          text: "Obturator externus covers the outer surface of the obturator membrane and winds behind the femoral neck to the trochanteric fossa. It laterally rotates the hip.",
          visual: scene([...BONES, OE, PSO], upper(), {
            highlight: hl("primary", OE),
            guidedLabels: labels(OE),
          }),
        },
      ],
    },
    tags: tags(["layers", "muscle-attachments"]),
    sourceIds: SRC,
  },
  {
    id: "d-add-identify",
    unit: "B. The adductor muscles",
    title: "Find adductor brevis",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...BONES, PEC, AB, AM, GRA], front()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Adductor longus has been removed. Select adductor brevis.",
      target: AB,
      candidates: [AB, PEC, AM, GRA],
      wrongFeedback: {
        [PEC]: "That is pectineus, higher up, from the pectineal line of the pubis.",
        [AM]: "That is adductor magnus, the deepest and largest adductor.",
        [GRA]: "That is gracilis, the long strap on the medial edge.",
      },
      hints: ["It is the middle layer.", "It is shorter than the muscle that lay in front of it."],
      explanation:
        "Adductor brevis lies behind pectineus and adductor longus and in front of adductor magnus.",
    },
    tags: tags(["identification", "layers"]),
    sourceIds: SRC,
  },
  {
    id: "d-add-check",
    unit: "B. The adductor muscles",
    title: "Check: crossing the knee",
    required: true,
    objectiveIds: ["o2", "o3"],
    visual: scene([...BONES, TIB, ...ADDUCTORS], medial(), { labels: "selected" }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Which muscle of the medial compartment also acts on the knee?",
      options: [
        { id: "gracilis", text: "Gracilis" },
        {
          id: "magnus",
          text: "Adductor magnus",
          feedback:
            "Adductor magnus reaches the adductor tubercle of the femur, above the knee joint.",
        },
        {
          id: "longus",
          text: "Adductor longus",
          feedback: "Adductor longus inserts on the linea aspera of the femur.",
        },
      ],
      correct: "gracilis",
      explanation:
        "Gracilis inserts on the upper medial tibia with sartorius and semitendinosus, so it helps flex and medially rotate the knee as well as adduct the hip.",
    },
    tags: tags(["muscle-actions", "muscle-attachments"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- C. Adductor magnus and the hiatus
  {
    id: "d-magnus-reveal",
    unit: "C. Adductor magnus and the hiatus",
    title: "Two muscles in one",
    required: true,
    objectiveIds: ["o3"],
    visual: scene([...BONES, TIB, AM], medial()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the two parts of adductor magnus and the gap between them.",
      layers: [
        {
          id: "adductor-part",
          label: "Adductor part",
          text: "The upper, adductor part arises from the ischiopubic ramus and fans out to the whole length of the linea aspera. It adducts the thigh and is supplied by the obturator nerve. (Its uppermost band is sometimes named adductor minimus.)",
          visual: scene([...BONES, TIB, AM], cam("posterior", [AM], 1.2), {
            highlight: hl("primary", AM),
            guidedLabels: labels(AM),
          }),
        },
        {
          id: "hamstring-part",
          label: "Hamstring part",
          text: "The vertical hamstring part arises from the ischial tuberosity and inserts on the adductor tubercle. It extends the hip and is supplied by the tibial part of the sciatic nerve.",
          visual: scene([...BONES, TIB, AM], medial(), {
            opacity: { [AM]: 0.45 },
            highlight: hl("primary", AM),
            guidedLabels: [{ id: FEM, landmark: "adductorTubercle" }, { id: AM }],
          }),
        },
        {
          id: "hiatus",
          label: "The adductor hiatus",
          text: "Between the two insertions, just above the adductor tubercle, a gap — the adductor hiatus — lets the femoral vessels pass from the front of the thigh into the popliteal fossa, where they become the popliteal artery and vein.",
          visual: scene(
            [...BONES, TIB, AM, FA, FV, POPA, POPV],
            cam("posterior", [AM, POPA], 1.2),
            {
              highlight: hl("primary", FA, POPA),
              guidedLabels: labels(POPA, FA, AM),
            },
          ),
        },
      ],
    },
    tags: tags(["muscle-attachments", "innervation"], ["muscular", "nervous"]),
    sourceIds: SRC,
  },
  {
    id: "d-magnus-match",
    unit: "C. Adductor magnus and the hiatus",
    title: "Match the parts",
    required: true,
    objectiveIds: ["o3"],
    visual: scene([...BONES, TIB, AM, FA, POPA], medial(), { labels: "selected" }),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each feature of adductor magnus with its description.",
      prompts: [
        { id: "adductor", text: "Adductor part" },
        { id: "hamstring", text: "Hamstring part" },
        { id: "hiatus", text: "Adductor hiatus" },
        { id: "tubercle", text: "Adductor tubercle" },
      ],
      options: [
        {
          id: "obturator",
          text: "Supplied by the obturator nerve; inserts along the linea aspera",
        },
        { id: "tibial", text: "Supplied by the tibial part of the sciatic nerve; extends the hip" },
        { id: "vessels", text: "Transmits the femoral vessels to the popliteal fossa" },
        { id: "bone", text: "Bony insertion of the hamstring part" },
        { id: "saphenous", text: "Transmits the saphenous nerve" },
      ],
      answer: { adductor: "obturator", hamstring: "tibial", hiatus: "vessels", tubercle: "bone" },
      itemFeedback: {
        hiatus: "The saphenous nerve does NOT pass through the hiatus; only the vessels do.",
      },
      explanation:
        "Adductor part: obturator nerve, linea aspera. Hamstring part: tibial nerve, adductor tubercle, extends the hip. The hiatus between them carries the femoral vessels.",
    },
    tags: tags(["muscle-attachments", "innervation"], ["muscular", "nervous"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- D. Obturator nerve
  {
    id: "d-obt-reveal",
    unit: "D. The obturator nerve",
    title: "Follow the obturator nerve",
    required: true,
    objectiveIds: ["o4"],
    deepDives: [
      {
        structureId: ON,
        sections: ["rootValues", "course", "branches", "motorDistribution", "sensoryDistribution"],
      },
    ],
    visual: scene([...BONES, PSO, ON], upper()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the obturator nerve's course and divisions.",
      layers: [
        {
          id: "course",
          label: "Into the thigh",
          text: "The obturator nerve (L2–L4) emerges from the medial border of psoas major, runs along the side wall of the pelvis and leaves through the obturator canal at the top of the obturator foramen.",
          visual: scene([...BONES, PSO, ON, OE], upper(), {
            highlight: hl("primary", ON),
            guidedLabels: labels(ON, PSO),
          }),
        },
        {
          id: "divisions",
          label: "Two divisions around adductor brevis",
          text: "It splits into an anterior and a posterior division that straddle adductor brevis: the anterior division in front of it, the posterior division behind it.",
          visual: scene([...BONES, ON, ONA, ONP, AB, OE], upper(), {
            highlight: [...hl("primary", ONA, ONP), ...hl("secondary", AB)],
            guidedLabels: labels(ONA, ONP, AB),
          }),
        },
        {
          id: "anterior",
          label: "Anterior division",
          text: "Descending between adductor longus and adductor brevis, it supplies adductor longus, adductor brevis and gracilis (and sometimes pectineus), then ends as a cutaneous branch to the skin of the medial thigh.",
          visual: scene([...BONES, ONA, AL, AB, GRA], front(), {
            opacity: { [AL]: 0.35 },
            highlight: [...hl("primary", ONA), ...hl("secondary", AB, GRA)],
            guidedLabels: labels(ONA, GRA),
          }),
        },
        {
          id: "posterior",
          label: "Posterior division",
          text: "It pierces obturator externus and descends between adductor brevis and adductor magnus, supplying obturator externus and the adductor part of adductor magnus.",
          visual: scene([...BONES, ONP, AB, AM, OE], front(), {
            opacity: { [AB]: 0.35 },
            highlight: [...hl("primary", ONP), ...hl("secondary", AM, OE)],
            guidedLabels: labels(ONP, AM),
          }),
        },
      ],
    },
    tags: tags(["nerve-courses", "innervation"], ["nervous", "muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-obt-identify",
    unit: "D. The obturator nerve",
    title: "Find the posterior division",
    required: true,
    objectiveIds: ["o4"],
    visual: bare([...BONES, ONA, ONP, AB, AM, FN, SAPH], front(), { opacity: { [AB]: 0.35 } }),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "Adductor brevis is shown faint. Select the division of the obturator nerve that runs BEHIND it.",
      target: ONP,
      candidates: [ONP, ONA, FN, SAPH],
      wrongFeedback: {
        [ONA]: "That is the anterior division, in front of adductor brevis.",
        [FN]: "That is the femoral nerve, in the anterior compartment.",
        [SAPH]: "That is the saphenous nerve, a branch of the femoral nerve.",
      },
      hints: [
        "Both divisions start just below the obturator canal.",
        "Look for the one lying on adductor magnus.",
      ],
      explanation:
        "The posterior division lies on adductor magnus, behind adductor brevis; the anterior division lies in front of brevis.",
    },
    tags: tags(["nerve-courses", "identification"], ["nervous"]),
    sourceIds: SRC,
  },
  {
    id: "d-obt-order",
    unit: "D. The obturator nerve",
    title: "Stack the layers",
    required: true,
    objectiveIds: ["o2", "o4"],
    visual: scene([...BONES, AL, ONA, AB, ONP, AM], upper(1.9), { labels: "selected" }),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt: "In the upper medial thigh, order these from anterior to posterior.",
      items: [
        { id: "al", text: "Adductor longus" },
        { id: "ant", text: "Anterior division of the obturator nerve" },
        { id: "ab", text: "Adductor brevis" },
        { id: "post", text: "Posterior division of the obturator nerve" },
        { id: "am", text: "Adductor magnus" },
      ],
      initialOrder: ["ab", "am", "ant", "al", "post"],
      correctOrder: ["al", "ant", "ab", "post", "am"],
      startLabel: "Anterior",
      endLabel: "Posterior",
      hints: ["Muscles and nerve divisions alternate.", "Adductor brevis is in the middle."],
      explanation:
        "Adductor longus, anterior division, adductor brevis, posterior division, adductor magnus — the divisions are named by their relation to adductor brevis.",
    },
    tags: tags(["relationships", "layers"], ["nervous", "muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-obt-sort",
    unit: "D. The obturator nerve",
    title: "Sort by nerve supply",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([...BONES, ...ADDUCTORS, SAR, VM], front(), { labels: "selected" }),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each muscle by its nerve supply.",
      categories: [
        { id: "obturator", label: "Obturator nerve only" },
        { id: "femoral", label: "Femoral nerve only" },
        { id: "dual", label: "Two nerves" },
      ],
      items: [
        { id: "al", text: "Adductor longus" },
        { id: "gracilis", text: "Gracilis" },
        { id: "oe", text: "Obturator externus" },
        { id: "sartorius", text: "Sartorius" },
        { id: "pectineus", text: "Pectineus" },
        { id: "magnus", text: "Adductor magnus" },
      ],
      answer: {
        al: "obturator",
        gracilis: "obturator",
        oe: "obturator",
        sartorius: "femoral",
        pectineus: "dual",
        magnus: "dual",
      },
      itemFeedback: {
        pectineus:
          "Pectineus is usually supplied by the femoral nerve, often with a branch of the obturator.",
        magnus:
          "Adductor magnus: obturator nerve (adductor part) and tibial nerve (hamstring part).",
        sartorius: "Sartorius is an anterior-compartment muscle: femoral nerve.",
      },
      explanation:
        "Obturator only: adductor longus and brevis, gracilis, obturator externus. Femoral: sartorius (and quadriceps). Two nerves: pectineus (femoral ± obturator) and adductor magnus (obturator + tibial).",
    },
    tags: tags(["innervation"], ["nervous", "muscular"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- E. Adductor canal
  {
    id: "d-canal-reveal",
    unit: "E. The adductor canal",
    title: "Build the adductor canal",
    required: true,
    objectiveIds: ["o5"],
    body: [
      "The adductor (subsartorial) canal is a tunnel about 15 cm long in the middle third of the thigh. It runs from the apex of the femoral triangle to the adductor hiatus.",
    ],
    visual: scene([...BONES, ...CANAL_WALLS, FA, FV], canal()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the walls of the canal, then its contents.",
      layers: [
        {
          id: "lateral",
          label: "Lateral wall: vastus medialis",
          text: "Vastus medialis bulges forwards on the lateral side of the canal.",
          visual: scene([...BONES, VM, AL, AM, FA, FV], canal(), {
            highlight: hl("primary", VM),
            guidedLabels: labels(VM),
          }),
        },
        {
          id: "posterior",
          label: "Posterior (medial) wall: adductors",
          text: "Behind, the canal rests on adductor longus above and adductor magnus below.",
          visual: scene([...BONES, VM, AL, AM, FA, FV], canal(), {
            highlight: hl("primary", AL, AM),
            guidedLabels: labels(AL, AM),
          }),
        },
        {
          id: "roof",
          label: "Roof: sartorius and the vasto-adductor membrane",
          text: "In front, sartorius covers the canal. Deep to sartorius, a tough sheet — the vasto-adductor membrane — bridges from vastus medialis to the adductors. The membrane is shown in the section.",
          visual: diagram("adductor-canal", true, ["sartorius", "vasto-adductor-membrane"]),
        },
        {
          id: "contents",
          label: "Contents",
          text: "Inside run the femoral artery, the femoral vein (behind the artery) and the saphenous nerve, with the nerve to vastus medialis in the upper part. The descending genicular artery branches off near the lower end.",
          visual: scene([...BONES, VM, AL, AM, FA, FV, SAPH, DGA], canal(), {
            highlight: hl("primary", FA, FV, SAPH),
            guidedLabels: labels(FA, SAPH),
          }),
        },
        {
          id: "covered",
          label: "Covered by sartorius",
          text: "Put sartorius back and the contents disappear beneath it — the reason this is also called the subsartorial canal.",
          visual: scene([...BONES, ...CANAL_WALLS, FA, FV, SAPH], canal(), {
            highlight: hl("primary", SAR),
            guidedLabels: labels(SAR, VM),
          }),
        },
      ],
    },
    tags: tags(["boundaries", "contents"], ["muscular", "arterial", "venous", "nervous"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-canal-region",
    unit: "E. The adductor canal",
    title: "Find the lateral wall",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("adductor-canal", false),
    activity: {
      template: "identify_image_region",
      completion: "correct-or-solution",
      prompt: "In this section through the canal, select the muscle forming its lateral wall.",
      diagramId: "adductor-canal",
      target: "vastus-medialis",
      wrongFeedback: {
        sartorius: "That is sartorius, which forms the roof.",
        "adductor-longus": "That is adductor longus, the posterior wall.",
        "adductor-magnus": "That is adductor magnus, the posterior wall lower down.",
        "vasto-adductor-membrane": "That is the vasto-adductor membrane, part of the roof.",
        "canal-space": "That is the canal itself; select its lateral wall.",
      },
      hints: ["Lateral is on the left in this view from below.", "It is one of the quadriceps."],
      explanation: "Vastus medialis forms the lateral wall of the adductor canal.",
    },
    tags: tags(["boundaries", "alternative-representations"], ["muscular"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-canal-identify",
    unit: "E. The adductor canal",
    title: "Find the saphenous nerve",
    required: true,
    objectiveIds: ["o5", "o6"],
    visual: bare([...BONES, VM, AL, AM, FA, FV, SAPH, DGA], canal()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Sartorius has been removed. Select the saphenous nerve inside the canal.",
      target: SAPH,
      candidates: [SAPH, FA, FV, DGA],
      wrongFeedback: {
        [FA]: "That is the femoral artery, the largest content.",
        [FV]: "That is the femoral vein, behind the artery.",
        [DGA]: "That is the descending genicular artery, a branch near the lower end of the canal.",
      },
      hints: [
        "It is the thin nerve accompanying the artery.",
        "It crosses in front of the artery.",
      ],
      explanation:
        "The saphenous nerve, the longest cutaneous branch of the femoral nerve, runs through the canal crossing in front of the femoral artery from lateral to medial.",
    },
    tags: tags(["contents", "identification"], ["nervous"]),
    sourceIds: SRC,
  },
  {
    id: "d-canal-sort",
    unit: "E. The adductor canal",
    title: "Walls or contents?",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("adductor-canal", false),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each structure: does it form a wall of the adductor canal or run inside it?",
      categories: [
        { id: "wall", label: "Forms a wall or the roof" },
        { id: "content", label: "Runs inside the canal" },
      ],
      items: [
        { id: "sartorius", text: "Sartorius" },
        { id: "vm", text: "Vastus medialis" },
        { id: "al", text: "Adductor longus" },
        { id: "fa", text: "Femoral artery" },
        { id: "fv", text: "Femoral vein" },
        { id: "saph", text: "Saphenous nerve" },
        { id: "ntvm", text: "Nerve to vastus medialis" },
      ],
      answer: {
        sartorius: "wall",
        vm: "wall",
        al: "wall",
        fa: "content",
        fv: "content",
        saph: "content",
        ntvm: "content",
      },
      itemFeedback: {
        ntvm: "The nerve to vastus medialis runs in the upper canal before entering its muscle.",
        sartorius: "Sartorius forms the roof.",
      },
      explanation:
        "Walls: sartorius (roof, with the vasto-adductor membrane), vastus medialis (lateral), adductor longus and magnus (posterior). Contents: femoral artery and vein, saphenous nerve, nerve to vastus medialis.",
    },
    tags: tags(["boundaries", "contents"], ["muscular", "nervous", "arterial"]),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- F. Through and beyond
  {
    id: "d-course-reveal",
    unit: "F. Through the canal and beyond",
    title: "Where the contents go",
    required: true,
    objectiveIds: ["o6"],
    deepDives: [{ structureId: FA, sections: ["course", "branches"] }],
    visual: scene([...BONES, TIB, AM, FA, POPA], medial()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Follow each content out of the canal.",
      layers: [
        {
          id: "artery",
          label: "Femoral artery → popliteal artery",
          text: "The femoral artery leaves the canal through the adductor hiatus and becomes the popliteal artery behind the knee. Just before, it gives the descending genicular artery to the knee.",
          visual: scene([...BONES, TIB, AM, FA, POPA, DGA], medial(), {
            highlight: hl("primary", FA, POPA),
            guidedLabels: labels(FA, POPA, DGA),
          }),
        },
        {
          id: "vein",
          label: "Popliteal vein → femoral vein",
          text: "Blood returns the other way: the popliteal vein passes up through the hiatus to become the femoral vein, which lies behind the artery in the canal.",
          visual: scene(
            [...BONES, TIB, AM, FA, FV, POPA, POPV],
            cam("posterior", [AM, POPA], 1.2),
            {
              highlight: hl("primary", FV, POPV),
              guidedLabels: labels(FV, POPV),
            },
          ),
        },
        {
          id: "saphenous",
          label: "Saphenous nerve → medial leg",
          text: "The saphenous nerve does not pass through the hiatus. It leaves the lower end of the canal, emerges between sartorius and gracilis at the medial side of the knee and runs down the leg with the great saphenous vein.",
          visual: scene(
            [...BONES, TIB, SAR, GRA, SAPH, GSV],
            cam("left-lateral", [SAR, GRA], 1.1),
            {
              highlight: hl("primary", SAPH),
              guidedLabels: labels(SAPH, GSV, SAR),
            },
          ),
        },
      ],
    },
    tags: tags(["vessel-courses", "nerve-courses"], ["arterial", "venous", "nervous"]),
    sourceIds: SRC,
  },
  {
    id: "d-course-check",
    unit: "F. Through the canal and beyond",
    title: "Check: the odd one out",
    required: true,
    objectiveIds: ["o5", "o6"],
    visual: scene([...BONES, TIB, AM, FA, FV, SAPH, POPA], medial(), {
      guidedLabels: labels(AM),
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Which content of the adductor canal does NOT pass through the adductor hiatus?",
      options: [
        { id: "saphenous", text: "Saphenous nerve" },
        {
          id: "artery",
          text: "Femoral artery",
          feedback: "The femoral artery passes through the hiatus to become the popliteal artery.",
        },
        {
          id: "vein",
          text: "Femoral vein",
          feedback:
            "The vein passes through the hiatus (as the popliteal vein, travelling upwards).",
        },
      ],
      correct: "saphenous",
      explanation:
        "The saphenous nerve stays in front: it leaves the canal's lower end and becomes superficial on the medial side of the knee.",
    },
    tags: tags(["nerve-courses", "relationships"], ["nervous"]),
    sourceIds: SRC,
  },
  {
    id: "d-groin-check",
    unit: "F. Through the canal and beyond",
    title: "Check: the tendon you can feel",
    required: true,
    objectiveIds: ["o3", "o7"],
    significance:
      "The adductors steady the pelvis on the thigh and pull the swinging limb back towards the midline — and their strong upper tendons are commonly strained in sport.",
    visual: scene([SKIN, ...BONES, PEC, AL, GRA, SAR], cam("anterior", [AL, PEC], 1.5), {
      opacity: { [SKIN]: 0.15 },
      guidedLabels: [{ id: HIP, landmark: "pubicTubercle" }],
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "Resist adduction of the thigh and a taut cord stands out just below the pubic tubercle. Whose tendon is it?",
      options: [
        { id: "al", text: "Adductor longus" },
        {
          id: "gracilis",
          text: "Gracilis",
          feedback: "Gracilis has a thin, flat origin further medially along the pubic arch.",
        },
        {
          id: "sartorius",
          text: "Sartorius",
          feedback: "Sartorius begins at the ASIS, far lateral to the pubic tubercle.",
        },
      ],
      correct: "al",
      explanation:
        "Adductor longus arises by a strong, rounded tendon just below the pubic tubercle — easy to feel and a common site of groin strain.",
    },
    tags: tags(["landmarks", "functional-significance"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Interact

const INTERACT: StepDef[] = [
  {
    id: "i-unlabel-gracilis",
    title: "Name the highlighted muscle (1)",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...BONES, TIB, ...ADDUCTORS, SAR, VM], medial(), {
      highlight: hl("primary", GRA),
    }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: GRA,
      accepted: ["gracilis", "gracilis muscle"],
      wrongFeedback: {
        sartorius:
          "Sartorius starts at the ASIS and crosses the thigh obliquely; this muscle starts at the pubis.",
        "adductor longus": "Adductor longus ends on the femur; this muscle reaches the tibia.",
        semitendinosus: "Semitendinosus is a hamstring, behind this muscle.",
      },
      hints: ["It is the most medial muscle of the thigh.", "Its name means 'slender'."],
      explanation: "Gracilis — the only adductor that crosses the knee.",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-unlabel-magnus",
    title: "Name the highlighted muscle (2)",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, TIB, AL, AB, AM, GRA, ST, SM], cam("posterior", [AM], 1.2), {
      highlight: hl("primary", AM),
      opacity: { [ST]: 0.3, [SM]: 0.3 },
    }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: AM,
      accepted: ["adductor magnus", "adductor magnus muscle"],
      wrongFeedback: {
        "adductor brevis": "Adductor brevis is shorter and lies in front of this muscle.",
        "adductor longus": "Adductor longus is the front layer.",
        semimembranosus: "Semimembranosus is the faint hamstring in front of you.",
      },
      hints: ["It is the largest muscle of the medial compartment.", "It has two parts."],
      explanation: "Adductor magnus — adductor part (obturator) and hamstring part (tibial).",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-label-adductors",
    title: "Label the medial compartment",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...BONES, ...ADDUCTORS, SAR, VM], front()),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered marker its name. One label in the bank is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: GRA },
        { id: "m2", ref: PEC },
        { id: "m3", ref: AL },
        { id: "m4", ref: SAR },
      ],
      labels: [
        { id: "pectineus", text: "Pectineus" },
        { id: "al", text: "Adductor longus" },
        { id: "gracilis", text: "Gracilis" },
        { id: "sartorius", text: "Sartorius" },
        { id: "ab", text: "Adductor brevis" },
      ],
      answer: { m1: "gracilis", m2: "pectineus", m3: "al", m4: "sartorius" },
      hints: ["Work from the top down.", "One muscle crosses the others obliquely."],
      explanation:
        "Pectineus (2) and adductor longus (3) form the front layer; gracilis (1) is most medial; sartorius (4) crosses obliquely. Adductor brevis lies hidden behind adductor longus.",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-assemble-canal",
    title: "Rebuild the canal walls",
    required: true,
    objectiveIds: ["o5"],
    body: ["Selecting a muscle shows it in place. Deselect it to remove it again."],
    visual: scene([...BONES, FA, FV, SAPH], canal(), { labels: "selected" }),
    activity: {
      template: "assemble_scene",
      completion: "correct-or-solution",
      prompt:
        "Rebuild the adductor canal around its contents: select every muscle that forms its roof or one of its walls.",
      candidates: [SAR, VM, AL, AM, GRA, RF, PEC, AB],
      required: [SAR, VM, AL, AM],
      itemFeedback: {
        [SAR]: "Sartorius belongs: it is the roof.",
        [VM]: "Vastus medialis belongs: it is the lateral wall.",
        [AL]: "Adductor longus belongs: the posterior wall above.",
        [AM]: "Adductor magnus belongs: the posterior wall below.",
        [GRA]: "Gracilis does not belong: it lies further medial, outside the canal.",
        [RF]: "Rectus femoris does not belong: it lies in the middle of the front of the thigh.",
        [PEC]:
          "Pectineus does not belong: it is in the floor of the femoral triangle, above the canal.",
        [AB]: "Adductor brevis does not belong: it lies behind adductor longus, higher up.",
      },
      hints: ["One muscle forms the roof.", "There are four in total."],
      explanation:
        "Roof: sartorius. Lateral wall: vastus medialis. Posterior wall: adductor longus and adductor magnus.",
    },
    tags: tags(["boundaries", "reconstruction"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-order-artery",
    title: "Follow the main artery",
    required: true,
    objectiveIds: ["o6"],
    visual: scene([...BONES, TIB, AM, SAR, FA, POPA], medial(), { labels: "selected" }),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt: "Order the main artery's journey through the thigh, from proximal to distal.",
      items: [
        { id: "ligament", text: "Passes deep to the inguinal ligament" },
        { id: "triangle", text: "Descends through the femoral triangle" },
        { id: "canal", text: "Runs in the adductor canal under sartorius" },
        { id: "hiatus", text: "Passes through the adductor hiatus" },
        { id: "popliteal", text: "Continues as the popliteal artery" },
      ],
      initialOrder: ["canal", "popliteal", "ligament", "hiatus", "triangle"],
      correctOrder: ["ligament", "triangle", "canal", "hiatus", "popliteal"],
      startLabel: "Proximal",
      endLabel: "Distal",
      hints: ["The femoral triangle comes before the canal.", "The hiatus is in adductor magnus."],
      explanation:
        "External iliac → femoral artery beneath the inguinal ligament → femoral triangle → adductor canal → adductor hiatus → popliteal artery.",
    },
    tags: tags(["vessel-courses"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-categorize-compartment",
    title: "Sort by compartment",
    required: true,
    objectiveIds: ["o1"],
    visual: diagram("thigh-compartments", false),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each muscle into its compartment of the thigh.",
      categories: [
        { id: "anterior", label: "Anterior" },
        { id: "medial", label: "Medial" },
        { id: "posterior", label: "Posterior" },
      ],
      items: [
        { id: "vm", text: "Vastus medialis" },
        { id: "sartorius", text: "Sartorius" },
        { id: "gracilis", text: "Gracilis" },
        { id: "ab", text: "Adductor brevis" },
        { id: "sm", text: "Semimembranosus" },
        { id: "bf", text: "Biceps femoris" },
      ],
      answer: {
        vm: "anterior",
        sartorius: "anterior",
        gracilis: "medial",
        ab: "medial",
        sm: "posterior",
        bf: "posterior",
      },
      itemFeedback: {
        sartorius:
          "Sartorius crosses the medial thigh but belongs to the anterior compartment (femoral nerve).",
        gracilis:
          "Gracilis reaches the tibia but is a medial-compartment muscle (obturator nerve).",
      },
      explanation:
        "Anterior (femoral nerve): quadriceps and sartorius. Medial (obturator nerve): adductors and gracilis. Posterior (sciatic nerve): hamstrings.",
    },
    tags: tags(["compartments"], ["muscular"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "i-orient-medial",
    title: "Rotate to the medial side",
    required: true,
    objectiveIds: ["o1"],
    visual: bare([...BONES, TIB, ...ADDUCTORS, SAR, ...QUADS], front()),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt: "Rotate until you are looking at the medial side of the right thigh.",
      target: "left-lateral",
      toleranceDeg: 30,
      targetDescription: "the medial side of the right thigh",
      hints: [
        "Medial faces the other thigh.",
        "Turn a quarter of the way, so gracilis is nearest to you.",
      ],
      explanation:
        "The medial surface of the right thigh faces the subject's left, so you view it from that side. Gracilis is now nearest.",
    },
    tags: tags(["orientation"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-identify-medial",
    title: "Find sartorius from the medial side",
    required: true,
    objectiveIds: ["o5"],
    visual: bare([...BONES, TIB, ...ADDUCTORS, SAR, VM, ST], medial()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "From this medial view, select the muscle that forms the roof of the adductor canal.",
      target: SAR,
      candidates: [SAR, GRA, VM, ST],
      wrongFeedback: {
        [GRA]: "That is gracilis, further back on the medial edge.",
        [VM]: "That is vastus medialis, the lateral wall.",
        [ST]: "That is semitendinosus, a hamstring.",
      },
      hints: ["The roof muscle crosses the thigh obliquely.", "It starts at the ASIS."],
      explanation: "Sartorius spirals across the front of the medial thigh and roofs the canal.",
    },
    tags: tags(["identification-multiple-views", "boundaries"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-match-canal",
    title: "Match the relationships",
    required: true,
    objectiveIds: ["o5", "o6"],
    visual: scene([...BONES, ...CANAL_WALLS, FA, FV, SAPH], canal(), {
      opacity: { [SAR]: 0.3 },
      labels: "selected",
    }),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each structure with its relationship in the adductor canal.",
      prompts: [
        { id: "sartorius", text: "Sartorius" },
        { id: "vm", text: "Vastus medialis" },
        { id: "vein", text: "Femoral vein" },
        { id: "saphenous", text: "Saphenous nerve" },
      ],
      options: [
        { id: "roof", text: "Forms the roof" },
        { id: "lateral", text: "Forms the lateral wall" },
        { id: "behind", text: "Lies behind the femoral artery" },
        { id: "crosses", text: "Crosses in front of the artery from lateral to medial" },
        { id: "hiatus", text: "Forms the adductor hiatus" },
      ],
      answer: { sartorius: "roof", vm: "lateral", vein: "behind", saphenous: "crosses" },
      explanation:
        "Sartorius roofs the canal; vastus medialis is its lateral wall; the vein lies behind the artery; the saphenous nerve crosses in front of the artery. The hiatus is a gap in adductor magnus.",
    },
    tags: tags(["relationships"], ["muscular", "nervous", "venous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-label-section",
    title: "Label the section",
    required: true,
    objectiveIds: ["o1"],
    visual: diagram("thigh-compartments", false),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered point its name. One label in the bank is not used.",
      surface: { kind: "diagram", diagramId: "thigh-compartments" },
      anchors: [
        { id: "p1", ref: "medial" },
        { id: "p2", ref: "medial-septum" },
        { id: "p3", ref: "posterior" },
        { id: "p4", ref: "anterior" },
      ],
      labels: [
        { id: "anterior", text: "Anterior compartment" },
        { id: "medial", text: "Medial compartment" },
        { id: "posterior", text: "Posterior compartment" },
        { id: "septum", text: "Medial intermuscular septum" },
        { id: "lateral", text: "Lateral compartment" },
      ],
      answer: { p1: "medial", p2: "septum", p3: "posterior", p4: "anterior" },
      hints: [
        "The thigh has no lateral compartment.",
        "The septum separates the anterior from the medial compartment.",
      ],
      explanation:
        "The anterior (4), medial (1) and posterior (3) compartments; the medial intermuscular septum (2) separates anterior from medial. The thigh has no separate lateral compartment.",
    },
    tags: tags(["compartments", "alternative-representations"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
];

// ============================================================================ Apply

const APPLY: StepDef[] = [
  {
    id: "a-hiatus",
    title: "Through the hiatus",
    required: true,
    objectiveIds: ["o6"],
    body: ["Look at the lower thigh from behind. Rotate if you need to."],
    visual: bare([...BONES, TIB, AM, FA, FV, POPA, POPV, DGA], cam("posterior", [AM, POPA], 1.2)),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "The femoral artery changes its name as it passes through the adductor hiatus. Select the artery it becomes.",
      target: POPA,
      candidates: [POPA, POPV, FA, DGA],
      wrongFeedback: {
        [POPV]: "That is the popliteal vein, which becomes the femoral vein going the other way.",
        [FA]: "That is the femoral artery itself, above the hiatus.",
        [DGA]: "That is the descending genicular artery, a branch given off in the canal.",
      },
      hints: [
        "Follow the artery down through the gap in adductor magnus.",
        "It runs behind the knee.",
      ],
      explanation:
        "Below the hiatus the femoral artery becomes the popliteal artery, the deepest structure in the popliteal fossa.",
    },
    tags: tags(["vessel-courses", "relationships"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-saphenous-vein",
    title: "A nerve beside a vein",
    required: true,
    objectiveIds: ["o6", "o7"],
    visual: scene([...BONES, TIB, SAR, GRA, SAPH, GSV], cam("left-lateral", [SAR, GRA], 1.1), {
      guidedLabels: labels(GSV),
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "During surgery on the great saphenous vein below the knee, the patient later notices numbness over the medial leg. Which nerve was injured?",
      options: [
        { id: "saphenous", text: "Saphenous nerve" },
        {
          id: "obturator",
          text: "Obturator nerve",
          feedback: "The obturator nerve's skin territory is the medial thigh, above the knee.",
        },
        {
          id: "sural",
          text: "Sural nerve",
          feedback: "The sural nerve runs with the small saphenous vein on the back of the leg.",
        },
      ],
      correct: "saphenous",
      explanation:
        "Below the knee the saphenous nerve runs alongside the great saphenous vein, so it is at risk when the vein is stripped or harvested.",
    },
    tags: tags(["clinical", "relationships"], ["nervous", "venous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-obturator-case",
    title: "Case: a leg that swings outwards",
    required: true,
    objectiveIds: ["o4", "o7"],
    significance:
      "Anatomy only: the case links findings to the obturator nerve. It is not diagnostic or management training.",
    visual: bare([...BONES, PSO, ON, FN, SAPH, FA], upper(1.9)),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind these findings.",
      case: {
        title: "A leg that swings outwards",
        context:
          "After an operation to remove lymph nodes from the side wall of her pelvis, a 58-year-old woman finds it hard to cross her right leg over the left.",
        findings: [
          "Weak adduction of the right thigh",
          "The right leg swings outwards when she walks",
          "A patch of numbness on the inner side of the right thigh",
          "Knee extension and the patellar reflex are normal",
        ],
      },
      questions: [
        {
          id: "nerve",
          template: "identify_3d",
          completion: "correct-or-solution",
          prompt: "Select the nerve most likely injured on the pelvic wall.",
          target: ON,
          candidates: [ON, FN, SAPH, FA],
          wrongFeedback: {
            [FN]: "Knee extension and the patellar reflex are normal, so the femoral nerve is working.",
            [SAPH]: "The saphenous nerve is sensory to the medial leg, below the knee.",
            [FA]: "That is the femoral artery, not a nerve.",
          },
          hints: ["Which nerve runs along the side wall of the pelvis to the medial thigh?"],
          explanation:
            "The obturator nerve runs on the lateral pelvic wall, close to the nodes, to the obturator canal.",
        },
        {
          id: "paralysed",
          template: "multi_choice",
          completion: "correct-or-solution",
          prompt: "Which muscles depend entirely on this nerve? Select all that apply.",
          options: [
            { id: "al", text: "Adductor longus" },
            { id: "ab", text: "Adductor brevis" },
            { id: "gracilis", text: "Gracilis" },
            {
              id: "pectineus",
              text: "Pectineus",
              feedback: "Pectineus is usually supplied by the femoral nerve as well.",
            },
            {
              id: "magnus",
              text: "Adductor magnus",
              feedback: "Its hamstring part has the tibial nerve.",
            },
          ],
          correct: ["al", "ab", "gracilis"],
          explanation:
            "Adductor longus, adductor brevis and gracilis (and obturator externus) rely on the obturator nerve alone.",
        },
        {
          id: "residual",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why is adduction weak rather than absent?",
          options: [
            {
              id: "dual",
              text: "Adductor magnus (tibial nerve) and pectineus (femoral nerve) can still adduct",
            },
            {
              id: "quadriceps",
              text: "Quadriceps takes over adduction",
              feedback: "Quadriceps extends the knee; it does not adduct the hip.",
            },
            {
              id: "regrowth",
              text: "The nerve has already regrown",
              feedback: "The residual movement is explained by other nerves, not recovery.",
            },
          ],
          correct: "dual",
          explanation:
            "Muscles with a second nerve supply keep some adduction: the hamstring part of adductor magnus and pectineus.",
        },
        {
          id: "skin",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Which branch explains the numb patch?",
          options: [
            { id: "cutaneous", text: "The cutaneous branch of the anterior division" },
            {
              id: "saphenous",
              text: "The saphenous nerve",
              feedback: "The saphenous nerve supplies the medial leg, below the knee.",
            },
            {
              id: "lfcn",
              text: "The lateral femoral cutaneous nerve",
              feedback: "That nerve supplies the lateral thigh.",
            },
          ],
          correct: "cutaneous",
          explanation:
            "The anterior division ends as a cutaneous branch to a variable patch of skin on the medial thigh.",
        },
      ],
      explanation: "The obturator nerve's course and distribution explain every finding.",
    },
    tags: tags(["clinical", "nerve-injury"], ["nervous", "muscular"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "a-block-case",
    title: "Case: numbing the knee",
    required: true,
    objectiveIds: ["o5", "o7"],
    significance:
      "Anatomy only: why an injection into the canal numbs the medial leg but spares most of quadriceps. It is not a procedure guide.",
    visual: bare([...BONES, VM, AL, AM, FA, FV, SAPH, DGA], canal()),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind this anaesthetic technique.",
      case: {
        title: "Numbing the knee",
        context:
          "Before knee surgery, an anaesthetist injects local anaesthetic into the right adductor canal, beside the femoral artery, under ultrasound.",
        findings: [
          "Numbness over the medial side of the leg",
          "Quadriceps strength is largely preserved",
        ],
      },
      questions: [
        {
          id: "nerve",
          template: "identify_3d",
          completion: "correct-or-solution",
          prompt: "Select the sensory nerve reliably reached in the canal.",
          target: SAPH,
          candidates: [SAPH, FA, FV, DGA],
          wrongFeedback: {
            [FA]: "That is the femoral artery, the landmark the injection is placed beside.",
            [FV]: "That is the femoral vein.",
            [DGA]: "That is the descending genicular artery.",
          },
          explanation:
            "The saphenous nerve runs with the artery in the canal; anaesthetising it numbs the medial leg.",
        },
        {
          id: "quadriceps",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why is quadriceps largely spared?",
          options: [
            {
              id: "branches",
              text: "Most motor branches of the femoral nerve have left it in the femoral triangle, above the canal",
            },
            {
              id: "obturator",
              text: "Quadriceps is supplied by the obturator nerve",
              feedback: "Quadriceps is supplied by the femoral nerve.",
            },
            {
              id: "sartorius",
              text: "Sartorius protects the motor nerves",
              feedback: "Sartorius is the roof; the reason is where the motor branches arise.",
            },
          ],
          correct: "branches",
          explanation:
            "The femoral nerve divides soon after entering the thigh. Only the saphenous nerve and the nerve to vastus medialis continue into the canal, so most motor supply escapes.",
        },
        {
          id: "vm",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Which muscle may still be slightly weakened, and why?",
          options: [
            {
              id: "vm",
              text: "Vastus medialis, because its nerve runs in the upper canal",
            },
            {
              id: "gracilis",
              text: "Gracilis, because the obturator nerve runs in the canal",
              feedback: "The obturator nerve is not in the adductor canal.",
            },
            {
              id: "biceps",
              text: "Biceps femoris, because the sciatic nerve runs in the canal",
              feedback: "The sciatic nerve is in the posterior compartment.",
            },
          ],
          correct: "vm",
          explanation:
            "The nerve to vastus medialis accompanies the saphenous nerve in the upper canal and can be reached by the injection.",
        },
      ],
      explanation: "Knowing what runs in the canal explains both the effect and its limits.",
    },
    tags: tags(["clinical", "contents"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "a-groin-strain",
    title: "A footballer's groin",
    required: true,
    objectiveIds: ["o3", "o7"],
    visual: scene([...BONES, PEC, AL, AB, GRA, SAR], cam("anterior", [AL, PEC], 1.5), {
      guidedLabels: [{ id: HIP, landmark: "pubicTubercle" }],
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "A footballer feels sharp pain high in the inner thigh when he strikes the ball across his body. Pain is worst just below the pubic tubercle. Which muscle is most likely strained?",
      options: [
        { id: "al", text: "Adductor longus" },
        {
          id: "sartorius",
          text: "Sartorius",
          feedback: "Sartorius arises at the ASIS, lateral to the groin.",
        },
        {
          id: "magnus",
          text: "Adductor magnus",
          feedback:
            "Adductor magnus arises further back, from the ischiopubic ramus and tuberosity.",
        },
      ],
      correct: "al",
      explanation:
        "Kicking across the body uses the adductors forcefully; adductor longus, with its tendon just below the pubic tubercle, is the commonest to be strained.",
    },
    tags: tags(["clinical", "muscle-attachments"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-variation",
    title: "Anatomical variation",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([...BONES, PSO, ON, PEC], upper(1.9), { guidedLabels: labels(ON, PEC) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "In some people an accessory obturator nerve crosses the superior pubic ramus, instead of passing through the obturator canal, and supplies pectineus. What should you conclude?",
      options: [
        {
          id: "variant",
          text: "Nerve supply can vary; pectineus may have an extra source of innervation",
        },
        {
          id: "abnormal",
          text: "The person has a nerve disease",
          feedback: "It is a normal developmental variant.",
        },
        {
          id: "femoral",
          text: "Pectineus can never be supplied by the femoral nerve in that person",
          feedback: "The femoral nerve usually still contributes.",
        },
      ],
      correct: "variant",
      explanation:
        "An accessory obturator nerve occurs in a minority of people. Pectineus already commonly has two nerves; variants like this add a third pathway.",
    },
    tags: tags(["variation", "innervation"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Test Yourself

const TEST: StepDef[] = [
  {
    id: "t-brevis",
    title: "Adductor brevis in 3D",
    neutralTitle: testTitle(1, "Medial compartment"),
    concept: "The adductor muscles",
    reviewStepId: "d-add-reveal",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...BONES, PEC, AB, AM, GRA], front()),
    activity: {
      template: "identify_3d",
      completion: "submitted",
      prompt: "Select the muscle that lies between the two divisions of the obturator nerve.",
      target: AB,
      candidates: [AB, PEC, AM, GRA],
      explanation: "Adductor brevis, with the anterior division in front and the posterior behind.",
    },
    tags: tags(["layers"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-name-vm",
    title: "Name vastus medialis",
    neutralTitle: testTitle(2, "Canal walls"),
    concept: "The adductor canal",
    reviewStepId: "d-canal-reveal",
    required: true,
    objectiveIds: ["o5"],
    visual: bare([...BONES, VM, AL, AM, FA, FV], canal(), { highlight: hl("primary", VM) }),
    activity: {
      template: "unlabel_3d",
      completion: "submitted",
      prompt: "Type the name of the highlighted muscle.",
      target: VM,
      accepted: ["vastus medialis", "vastus medialis muscle"],
      explanation: "Vastus medialis, the lateral wall of the adductor canal.",
    },
    tags: tags(["boundaries"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-compartments",
    title: "Compartments",
    neutralTitle: testTitle(3, "Compartments"),
    concept: "Compartments of the thigh",
    reviewStepId: "d-comp-reveal",
    required: true,
    objectiveIds: ["o1"],
    visual: diagram("thigh-compartments", false),
    activity: {
      template: "categorize_items",
      completion: "submitted",
      prompt: "Sort each muscle into its compartment.",
      categories: [
        { id: "anterior", label: "Anterior" },
        { id: "medial", label: "Medial" },
        { id: "posterior", label: "Posterior" },
      ],
      items: [
        { id: "pectineus", text: "Pectineus" },
        { id: "rf", text: "Rectus femoris" },
        { id: "st", text: "Semitendinosus" },
        { id: "al", text: "Adductor longus" },
        { id: "sartorius", text: "Sartorius" },
      ],
      answer: {
        pectineus: "medial",
        rf: "anterior",
        st: "posterior",
        al: "medial",
        sartorius: "anterior",
      },
      explanation:
        "Anterior: rectus femoris, sartorius. Medial: pectineus, adductor longus. Posterior: semitendinosus.",
    },
    tags: tags(["compartments"], ["muscular"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-canal-region",
    title: "Saphenous nerve in section",
    neutralTitle: testTitle(4, "Canal contents"),
    concept: "The adductor canal",
    reviewStepId: "d-canal-reveal",
    required: true,
    objectiveIds: ["o5", "o6"],
    visual: diagram("adductor-canal", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the saphenous nerve.",
      diagramId: "adductor-canal",
      target: "saphenous-nerve",
      explanation: "The saphenous nerve lies in front of the femoral artery in the canal.",
    },
    tags: tags(["contents"], ["nervous"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-layers",
    title: "Layers and divisions",
    neutralTitle: testTitle(5, "Layers"),
    concept: "The obturator nerve",
    reviewStepId: "d-obt-reveal",
    required: true,
    objectiveIds: ["o2", "o4"],
    visual: bare([...BONES, AL, AB, AM], upper()),
    activity: {
      template: "order_items",
      completion: "submitted",
      prompt: "Order these from anterior to posterior in the upper medial thigh.",
      items: [
        { id: "am", text: "Adductor magnus" },
        { id: "ant", text: "Anterior division of the obturator nerve" },
        { id: "post", text: "Posterior division of the obturator nerve" },
        { id: "ab", text: "Adductor brevis" },
        { id: "al", text: "Adductor longus" },
      ],
      initialOrder: ["am", "ant", "post", "ab", "al"],
      correctOrder: ["al", "ant", "ab", "post", "am"],
      startLabel: "Anterior",
      endLabel: "Posterior",
      explanation:
        "Adductor longus, anterior division, adductor brevis, posterior division, adductor magnus.",
    },
    tags: tags(["layers", "relationships"], ["nervous", "muscular"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-walls",
    title: "Walls of the canal",
    neutralTitle: testTitle(6, "Canal walls"),
    concept: "The adductor canal",
    reviewStepId: "d-canal-reveal",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("adductor-canal", false),
    activity: {
      template: "match_pairs",
      completion: "submitted",
      prompt: "Match each part of the adductor canal with what forms it.",
      prompts: [
        { id: "roof", text: "Roof" },
        { id: "lateral", text: "Lateral wall" },
        { id: "posterior", text: "Posterior wall" },
        { id: "exit", text: "Lower opening" },
      ],
      options: [
        { id: "sartorius", text: "Sartorius and the vasto-adductor membrane" },
        { id: "vm", text: "Vastus medialis" },
        { id: "adductors", text: "Adductor longus and adductor magnus" },
        { id: "hiatus", text: "Adductor hiatus" },
        { id: "gracilis", text: "Gracilis" },
      ],
      answer: { roof: "sartorius", lateral: "vm", posterior: "adductors", exit: "hiatus" },
      explanation:
        "Roof: sartorius and the vasto-adductor membrane. Lateral: vastus medialis. Posterior: adductor longus and magnus. The vessels leave through the adductor hiatus.",
    },
    tags: tags(["boundaries"], ["muscular"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-contents",
    title: "Contents of the canal",
    neutralTitle: testTitle(7, "Canal contents"),
    concept: "The adductor canal",
    reviewStepId: "d-canal-sort",
    required: true,
    objectiveIds: ["o5"],
    visual: bare([...BONES, ...CANAL_WALLS], canal()),
    activity: {
      template: "multi_choice",
      completion: "submitted",
      prompt: "Which of these run in the adductor canal? Select all that apply.",
      options: [
        { id: "fa", text: "Femoral artery" },
        { id: "on", text: "Obturator nerve" },
        { id: "saph", text: "Saphenous nerve" },
        { id: "gsv", text: "Great saphenous vein" },
        { id: "fv", text: "Femoral vein" },
        { id: "fn", text: "Trunk of the femoral nerve" },
      ],
      correct: ["fa", "saph", "fv"],
      explanation:
        "The femoral artery and vein and the saphenous nerve (plus the nerve to vastus medialis). The great saphenous vein is superficial; the obturator nerve is in the medial compartment; the femoral nerve divides in the femoral triangle.",
    },
    tags: tags(["contents"], ["arterial", "venous", "nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-obturator-injury",
    title: "Obturator nerve injury",
    neutralTitle: testTitle(8, "Clinical anatomy"),
    concept: "Obturator nerve injury",
    reviewStepId: "a-obturator-case",
    required: true,
    objectiveIds: ["o4", "o7"],
    visual: bare([...BONES, ...ADDUCTORS], front()),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "Which pair of findings fits an obturator nerve injury?",
      options: [
        { id: "a", text: "Weak hip adduction and numbness of the medial thigh" },
        { id: "b", text: "Weak knee extension and numbness of the medial leg" },
        { id: "c", text: "Weak hip abduction and a pelvis that drops" },
        { id: "d", text: "Weak knee flexion and numbness of the sole" },
      ],
      correct: "a",
      explanation:
        "The obturator nerve supplies the adductors and a patch of medial thigh skin. Knee extension and the medial leg belong to the femoral nerve.",
    },
    tags: tags(["clinical", "nerve-injury"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-label-canal",
    title: "Label the canal",
    neutralTitle: testTitle(9, "Identification"),
    concept: "The adductor canal",
    reviewStepId: "d-canal-reveal",
    required: true,
    objectiveIds: ["o5", "o6"],
    visual: bare([...BONES, VM, AL, AM, FA, FV, SAPH], canal()),
    activity: {
      template: "label_anchors",
      completion: "submitted",
      prompt: "Give each numbered marker its name. One label is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: SAPH },
        { id: "m2", ref: VM },
        { id: "m3", ref: FA },
        { id: "m4", ref: AM },
      ],
      labels: [
        { id: "saph", text: "Saphenous nerve" },
        { id: "vm", text: "Vastus medialis" },
        { id: "fa", text: "Femoral artery" },
        { id: "am", text: "Adductor magnus" },
        { id: "on", text: "Obturator nerve" },
      ],
      answer: { m1: "saph", m2: "vm", m3: "fa", m4: "am" },
      explanation:
        "1 saphenous nerve, 2 vastus medialis, 3 femoral artery, 4 adductor magnus. The obturator nerve is not in the canal.",
    },
    tags: tags(["identification", "contents"], ["muscular", "nervous", "arterial"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-hiatus",
    title: "Adductor hiatus",
    neutralTitle: testTitle(10, "Course"),
    concept: "Through the canal and beyond",
    reviewStepId: "d-course-reveal",
    required: true,
    objectiveIds: ["o3", "o6"],
    visual: bare([...BONES, TIB, AM], medial()),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "What passes through the adductor hiatus?",
      options: [
        { id: "vessels", text: "The femoral artery and vein" },
        { id: "saphenous", text: "The saphenous nerve" },
        { id: "obturator", text: "The posterior division of the obturator nerve" },
        { id: "gsv", text: "The great saphenous vein" },
      ],
      correct: "vessels",
      explanation:
        "The femoral vessels pass through the hiatus between the two parts of adductor magnus to become the popliteal vessels.",
    },
    tags: tags(["vessel-courses"], ["arterial", "venous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-tubercle",
    title: "Adductor tubercle",
    neutralTitle: testTitle(11, "Attachments"),
    concept: "Adductor magnus and the hiatus",
    reviewStepId: "d-magnus-reveal",
    required: true,
    objectiveIds: ["o1", "o3"],
    visual: bare([SKIN, ...BONES, PAT, TIB], medial(), { opacity: { [SKIN]: 0.15 } }),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "What attaches to the adductor tubercle of the femur?",
      options: [
        { id: "magnus", text: "The hamstring part of adductor magnus" },
        { id: "longus", text: "Adductor longus" },
        { id: "gracilis", text: "Gracilis" },
        { id: "sartorius", text: "Sartorius" },
      ],
      correct: "magnus",
      explanation:
        "The hamstring part of adductor magnus inserts on the adductor tubercle; the hiatus lies just above.",
    },
    tags: tags(["muscle-attachments", "landmarks"], ["muscular", "skeletal"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ module

export const ADDUCTOR_CANAL_MEDIAL_THIGH_MODULE: ModuleDef = {
  id: "adductor-canal-medial-thigh",
  title: "Adductor canal and medial thigh",
  description:
    "The compartments of the thigh, the adductor muscles in layers, the obturator nerve, and the adductor canal that carries the femoral vessels and saphenous nerve towards the knee.",
  status: "published",
  version: "1.0.0",
  stepIdMigrations: {},
  difficulty: "intermediate",
  side: "right",
  estimatedMinutes: 50,
  preparation: "The femoral triangle module leads directly into this one.",
  objectives: [
    {
      id: "o1",
      text: "Place the medial compartment among the three compartments of the thigh and their nerves.",
    },
    { id: "o2", text: "Identify the muscles of the medial compartment in their layers." },
    {
      id: "o3",
      text: "Describe the attachments and actions of the adductors, including the two parts of adductor magnus and the adductor hiatus.",
    },
    {
      id: "o4",
      text: "Trace the obturator nerve and its two divisions, and the muscles and skin they supply.",
    },
    { id: "o5", text: "Describe the boundaries and contents of the adductor canal." },
    {
      id: "o6",
      text: "Follow the femoral vessels and saphenous nerve through and beyond the adductor canal.",
    },
    {
      id: "o7",
      text: "Apply the anatomy to groin strain, obturator nerve injury and the adductor canal block.",
    },
  ],
  stages: [
    {
      key: "discover",
      summary: "Six guided units, from compartments to the hiatus.",
      steps: DISCOVER,
    },
    {
      key: "interact",
      summary: "Name, label, rebuild, order and sort — with less help.",
      steps: INTERACT,
    },
    { key: "apply", summary: "Spatial reasoning, two cases and a sports injury.", steps: APPLY },
    { key: "test", summary: "Eleven retrieval items. Nothing is scored or stored.", steps: TEST },
  ],
  coverage: {
    orientation: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-orient-tour", "i-orient-medial"],
    },
    terminology: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-comp-reveal", "i-label-section"],
    },
    landmarks: {
      status: "covered",
      objectiveIds: ["o1", "o3"],
      stepIds: ["d-orient-tour", "d-groin-check", "t-tubercle"],
    },
    surfaces: {
      status: "not-applicable",
      reason: "A regional module; the surfaces of the femur are taught in the hip joint module.",
    },
    boundaries: {
      status: "covered",
      objectiveIds: ["o5"],
      stepIds: ["d-canal-reveal", "d-canal-region", "i-assemble-canal", "t-walls"],
    },
    compartments: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-comp-reveal", "d-comp-region", "i-categorize-compartment", "t-compartments"],
      note: "Intermuscular septa are taught with a schematic (no 3D geometry).",
    },
    "identification-multiple-views": {
      status: "covered",
      objectiveIds: ["o2", "o5"],
      stepIds: ["i-identify-medial", "i-unlabel-magnus", "a-hiatus"],
    },
    relationships: {
      status: "covered",
      objectiveIds: ["o4", "o5", "o6"],
      stepIds: ["d-obt-order", "i-match-canal", "d-course-check"],
    },
    "nerve-courses": {
      status: "covered",
      objectiveIds: ["o4", "o6"],
      stepIds: ["d-obt-reveal", "d-course-reveal"],
    },
    "vessel-courses": {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-course-reveal", "i-order-artery", "a-hiatus"],
    },
    "muscle-attachments": {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-add-reveal", "d-magnus-reveal", "d-magnus-match"],
    },
    "muscle-actions": {
      status: "covered",
      objectiveIds: ["o2", "o3"],
      stepIds: ["d-add-check", "d-magnus-reveal"],
    },
    innervation: {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-obt-reveal", "d-obt-sort", "d-comp-reveal"],
    },
    "arterial-supply": {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-course-reveal", "i-order-artery"],
      note: "The obturator artery and the deep femoral artery's perforating branches are not modelled; taught in text.",
    },
    "venous-drainage": {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-course-reveal", "a-saphenous-vein"],
    },
    "lymphatic-drainage": {
      status: "not-applicable",
      reason:
        "Lymph from the medial thigh drains to the inguinal nodes, covered in the femoral triangle module.",
    },
    "joint-anatomy": {
      status: "not-applicable",
      reason: "The hip and knee joints have their own modules in this pathway.",
    },
    "functional-significance": {
      status: "covered",
      objectiveIds: ["o3", "o4"],
      stepIds: ["d-groin-check", "d-add-check", "a-obturator-case"],
    },
    "clinical-significance": {
      status: "covered",
      objectiveIds: ["o7"],
      stepIds: ["a-obturator-case", "a-block-case", "a-groin-strain", "t-obturator-injury"],
    },
    "independent-retrieval": {
      status: "covered",
      objectiveIds: ["o1", "o2", "o3", "o4", "o5", "o6", "o7"],
      stepIds: TEST.map((t) => t.id),
    },
    "alternative-representations": {
      status: "covered",
      objectiveIds: ["o1", "o5"],
      stepIds: ["d-comp-region", "d-canal-region", "i-label-section", "t-canal-region"],
    },
  },
  sceneStructures: [
    SKIN,
    HIP,
    FEM,
    TIB,
    PAT,
    PSO,
    PEC,
    AL,
    AB,
    AM,
    GRA,
    OE,
    SAR,
    VM,
    RF,
    VL,
    VI,
    ST,
    SM,
    BFL,
    FA,
    FV,
    POPA,
    POPV,
    DGA,
    GSV,
    FN,
    SAPH,
    ON,
    ONA,
    ONP,
  ],
  viewAnchors: ADDUCTOR_CANAL_MEDIAL_THIGH_ANCHORS,
  prefetch: [
    "/models/anatomy/abdomen-muscle.bin.gz",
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
      "Check especially: dual innervation statements (pectineus, adductor magnus), the adductor canal block case and the accessory obturator nerve wording.",
    ],
  },
};
