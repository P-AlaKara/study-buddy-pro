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
import { POPLITEAL_FOSSA_KNEE_ANCHORS } from "./popliteal-fossa-knee.anchors";

/**
 * Lower Limb → Popliteal fossa and knee joint (right side).
 *
 * Written for Medley from standard anatomical knowledge consistent with the cited references and
 * published ahead of expert review (see pathways/README.md → "Review status").
 *
 * 3D: BodyParts3D 4.0 + Z-Anatomy nerves. BodyParts3D has no menisci, cruciate or collateral
 * ligaments, joint capsule, patellar ligament or popliteal fascia: these are taught with Medley
 * schematics. The popliteal vessels, genicular arteries and the nerves of the fossa are modelled.
 */

const FEM = "FMA9611";
const TIB = "FMA24476";
const FIB = "FMA24479";
const PAT = "FMA24485";
const SKIN = "FMA7163";
const BFL = "FMA45887";
const BFS = "FMA45890";
const ST = "FMA22357";
const SM = "FMA22438";
const GRA = "FMA43882";
const SAR = "FMA22353";
const GM = "FMA45956"; // medial head of gastrocnemius
const GL = "FMA45959"; // lateral head of gastrocnemius
const PLANT = "FMA22543";
const POP = "FMA22590"; // popliteus
const SOL = "FMA22542";
const AM = "FMA22443";
const RF = "FMA22430";
const VM = "FMA22432";
const VL = "FMA22431";
const ITT = "FMA51048";
const POPA = "FMA77155";
const POPV = "FMA44327";
const SSV = "FMA44333"; // small saphenous vein
const SMG = "FMA22586"; // medial superior genicular artery (right)
const SLG = "FMA22588"; // lateral superior genicular artery (right)
const IMG = "FMA43889"; // inferior medial genicular artery
const ILG = "FMA43888"; // inferior lateral genicular artery
const TN = "medley:tibial-nerve";
const CFN = "medley:common-fibular-nerve";
const SCN = "medley:sciatic-nerve";
const MSCN = "medley:medial-sural-cutaneous-nerve";
const SURAL = "medley:sural-nerve";

const BONES = [FEM, TIB, FIB, PAT];
const BOUNDARIES = [BFL, BFS, SM, ST, GM, GL, PLANT];
const CONTENTS = [TN, CFN, POPV, POPA];
const GENICULAR = [SMG, SLG, IMG, ILG];
const SRC = ["moore-coa", "gray-anatomy", "bodyparts3d", "z-anatomy", "medley-pathway-notes"];
const SRC_DIAGRAM = ["moore-coa", "gray-anatomy", "medley-schematics", "medley-pathway-notes"];
const tags = tagger("lower-limb/popliteal-fossa-knee");

/** The fossa from behind. */
const back = (margin = 2.4) => cam("posterior", [POPA, POP], margin);
/** The knee from the front. */
const front = (margin = 3) => cam("anterior", [PAT, POP], margin);
/** The knee from the lateral side. */
const side = (margin = 3) => cam("right-lateral", [PAT, POP], margin);
const KNEE = [FEM, TIB, FIB];

// ============================================================================ Discover

const DISCOVER: StepDef[] = [
  // ---------------------------------------------------------------- A. Orientation
  {
    id: "d-orient-tour",
    unit: "A. Regional orientation",
    title: "Around the knee",
    required: true,
    objectiveIds: ["o1"],
    body: [
      "The knee joins thigh and leg; behind it lies a diamond-shaped space, the popliteal fossa. Every view shows the right side.",
    ],
    deepDives: [
      { structureId: "medley:knee-joint", sections: ["classification", "articularSurfaces"] },
    ],
    visual: scene([SKIN, ...BONES], front(), { opacity: { [SKIN]: 0.15 } }),
    activity: {
      template: "guided_camera_step",
      completion: "confirm",
      prompt: "Visit each camera stop, then confirm you have your bearings.",
      confirmLabel: "I know my way around",
      stops: [
        {
          id: "front",
          title: "From the front",
          text: "The patella sits in front of the lower femur. Below, the tibia carries the body's weight; the slender fibula lies laterally and does not reach the knee joint.",
          scene: {
            show: [SKIN, ...BONES],
            opacity: { [SKIN]: 0.12 },
            labels: "guided",
            guidedLabels: labels(PAT, TIB, FIB),
            camera: front(),
          },
        },
        {
          id: "side",
          title: "From the side",
          text: "The head of the fibula is easy to feel just below the lateral side of the knee — a landmark for the common fibular nerve, which winds round the neck just below it.",
          scene: {
            show: [SKIN, ...BONES],
            opacity: { [SKIN]: 0.12 },
            labels: "guided",
            guidedLabels: [{ id: FIB, landmark: "headOfFibula" }, { id: PAT }],
            camera: side(),
          },
        },
        {
          id: "back",
          title: "From behind",
          text: "Behind the knee, muscles converge from above and below to frame the popliteal fossa.",
          scene: {
            show: [...BONES, ...BOUNDARIES],
            labels: "guided",
            guidedLabels: labels(BFL, SM, GM),
            camera: back(),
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
    title: "Turn to the back of the knee",
    required: true,
    objectiveIds: ["o1"],
    visual: bare([...BONES, ...BOUNDARIES, RF, VM, VL], front()),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt: "Rotate the model until you are looking at the back of the right knee.",
      target: "posterior",
      toleranceDeg: 30,
      targetDescription: "the back of the right knee",
      hints: ["Turn the model half-way round."],
      explanation:
        "From behind, the hamstrings above and the two heads of gastrocnemius below frame the fossa.",
    },
    tags: tags(["orientation"]),
    sourceIds: SRC,
  },
  {
    id: "d-orient-check",
    unit: "A. Regional orientation",
    title: "Check: which side is the fibula?",
    required: true,
    objectiveIds: ["o1"],
    visual: bare(KNEE, back()),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Looking at the back of the right knee, on which side of your screen is the fibula?",
      options: [
        { id: "right", text: "Your right" },
        {
          id: "left",
          text: "Your left",
          feedback:
            "That is where it would be from the front. From behind, you face the same way as the subject.",
        },
      ],
      correct: "right",
      explanation:
        "The fibula is lateral. From behind, the subject's right side — and so the lateral side of the right knee — is on your right.",
    },
    tags: tags(["orientation", "terminology"], ["skeletal"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- B. Boundaries
  {
    id: "d-bound-reveal",
    unit: "B. Boundaries, roof and floor",
    title: "Frame the diamond",
    required: true,
    objectiveIds: ["o2"],
    visual: scene([...KNEE, ...BOUNDARIES], back()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each boundary, then the roof and the floor.",
      layers: [
        {
          id: "superolateral",
          label: "Superolateral: biceps femoris",
          text: "Biceps femoris runs down to the head of the fibula and bounds the fossa above and laterally.",
          visual: scene([...KNEE, ...BOUNDARIES], back(), {
            highlight: hl("primary", BFL, BFS),
            guidedLabels: labels(BFL),
          }),
        },
        {
          id: "superomedial",
          label: "Superomedial: semimembranosus",
          text: "Semimembranosus, with semitendinosus lying on it, bounds the fossa above and medially.",
          visual: scene([...KNEE, ...BOUNDARIES], back(), {
            highlight: hl("primary", SM, ST),
            guidedLabels: labels(SM),
          }),
        },
        {
          id: "inferior",
          label: "Inferior: the heads of gastrocnemius",
          text: "Below, the medial and lateral heads of gastrocnemius (with plantaris on the lateral side) close the diamond.",
          visual: scene([...KNEE, ...BOUNDARIES], back(), {
            highlight: hl("primary", GM, GL, PLANT),
            guidedLabels: labels(GM, GL, PLANT),
          }),
        },
        {
          id: "roof",
          label: "Roof: skin and popliteal fascia",
          text: "The roof is skin, superficial fascia — with the small saphenous vein and branches of the posterior femoral cutaneous nerve — and the tough popliteal fascia (not modelled).",
          visual: scene([SKIN, ...KNEE, ...BOUNDARIES, SSV], back(), {
            opacity: { [SKIN]: 0.25 },
            highlight: hl("secondary", SSV),
            guidedLabels: labels(SSV),
          }),
        },
        {
          id: "floor",
          label: "Floor: femur, capsule and popliteus",
          text: "The floor is the popliteal surface of the femur, the back of the knee joint capsule (the oblique popliteal ligament, not modelled) and popliteus.",
          visual: scene([...KNEE, POP], back(), {
            highlight: hl("primary", POP),
            guidedLabels: labels(POP, FEM),
          }),
        },
      ],
    },
    tags: tags(["boundaries"], ["muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-bound-identify",
    unit: "B. Boundaries, roof and floor",
    title: "Find the inferolateral boundary",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...KNEE, ...BOUNDARIES], back()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Select the muscle that forms the inferolateral boundary of the popliteal fossa.",
      target: GL,
      candidates: [GL, GM, BFL, SM],
      wrongFeedback: {
        [GM]: "That is the medial head of gastrocnemius — the inferoMEDIAL boundary.",
        [BFL]: "That is biceps femoris — the superolateral boundary.",
        [SM]: "That is semimembranosus — the superomedial boundary.",
        [PLANT]: "That is plantaris, which helps the lateral head of gastrocnemius.",
      },
      hints: [
        "The lower boundaries belong to one calf muscle.",
        "Lateral is on your right from behind.",
      ],
      explanation:
        "The lateral head of gastrocnemius (with plantaris) forms the inferolateral boundary.",
    },
    tags: tags(["boundaries", "identification"]),
    sourceIds: SRC,
  },
  {
    id: "d-bound-match",
    unit: "B. Boundaries, roof and floor",
    title: "Match the boundaries",
    required: true,
    objectiveIds: ["o2"],
    visual: scene([...KNEE, ...BOUNDARIES], back(), { labels: "selected" }),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each part of the popliteal fossa with what forms it.",
      prompts: [
        { id: "sl", text: "Superolateral boundary" },
        { id: "sm", text: "Superomedial boundary" },
        { id: "inferior", text: "Inferior boundaries" },
        { id: "floor", text: "Floor" },
      ],
      options: [
        { id: "biceps", text: "Biceps femoris" },
        { id: "semimembranosus", text: "Semimembranosus (and semitendinosus)" },
        { id: "gastrocnemius", text: "The two heads of gastrocnemius" },
        { id: "floor", text: "Femur, joint capsule and popliteus" },
        { id: "fascia", text: "Popliteal fascia" },
      ],
      answer: { sl: "biceps", sm: "semimembranosus", inferior: "gastrocnemius", floor: "floor" },
      itemFeedback: { floor: "The popliteal fascia is the roof, not the floor." },
      explanation:
        "Superolateral: biceps. Superomedial: semimembranosus and semitendinosus. Inferior: the heads of gastrocnemius (and plantaris). Floor: femur, capsule, popliteus. Roof: popliteal fascia.",
    },
    tags: tags(["boundaries"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- C. Contents
  {
    id: "d-cont-reveal",
    unit: "C. Contents of the fossa",
    title: "Reveal the contents",
    required: true,
    objectiveIds: ["o3"],
    body: ["Reveal the contents from superficial to deep."],
    deepDives: [
      { structureId: TN, sections: ["origin", "course", "branches"] },
      { structureId: CFN, sections: ["origin", "course", "branches"] },
    ],
    visual: scene([...KNEE, GM, GL], back()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each content in turn.",
      layers: [
        {
          id: "tibial",
          label: "Tibial nerve: most superficial",
          text: "The tibial nerve runs straight down the middle of the fossa, the most superficial of the three main contents. It gives branches to the calf muscles and the medial sural cutaneous nerve.",
          visual: scene([...KNEE, GM, GL, SCN, TN, MSCN], back(), {
            highlight: hl("primary", TN),
            guidedLabels: labels(TN),
          }),
        },
        {
          id: "fibular",
          label: "Common fibular nerve: along biceps",
          text: "The common fibular nerve follows the medial border of biceps femoris out of the fossa towards the neck of the fibula.",
          visual: scene([...KNEE, GM, GL, BFL, SCN, TN, CFN], back(), {
            opacity: { [BFL]: 0.45 },
            highlight: hl("primary", CFN),
            guidedLabels: labels(CFN, BFL),
          }),
        },
        {
          id: "vein",
          label: "Popliteal vein: in the middle",
          text: "Deep to the tibial nerve lies the popliteal vein. It receives the small saphenous vein, which pierces the roof.",
          visual: scene([...KNEE, GM, GL, TN, POPV, SSV], back(), {
            opacity: { [TN]: 0.4 },
            highlight: hl("primary", POPV),
            guidedLabels: labels(POPV, SSV),
          }),
        },
        {
          id: "artery",
          label: "Popliteal artery: deepest",
          text: "Deepest of all, the popliteal artery lies on the floor — on the femur and the joint capsule — from the adductor hiatus to the lower border of popliteus.",
          visual: scene([...KNEE, POP, POPA, POPV], back(), {
            opacity: { [POPV]: 0.35 },
            highlight: hl("primary", POPA),
            guidedLabels: labels(POPA, POP),
          }),
        },
        {
          id: "nodes",
          label: "Lymph nodes and fat",
          text: "Fat fills the remaining space, with a few popliteal lymph nodes around the vessels that receive lymph from the lateral foot and back of the leg (not modelled).",
          visual: scene([...KNEE, GM, GL, ...CONTENTS, SSV], back(), {
            highlight: hl("secondary", POPV, SSV),
            guidedLabels: labels(SSV),
          }),
        },
      ],
    },
    tags: tags(
      ["contents", "nerve-courses", "vessel-courses"],
      ["nervous", "arterial", "venous", "lymphatic"],
    ),
    sourceIds: SRC,
  },
  {
    id: "d-cont-order",
    unit: "C. Contents of the fossa",
    title: "Order the contents",
    required: true,
    objectiveIds: ["o3"],
    visual: scene([...KNEE, GM, GL, TN, POPV, POPA], back(), { labels: "selected" }),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt: "Order the contents in the middle of the fossa from superficial to deep.",
      items: [
        { id: "nerve", text: "Tibial nerve" },
        { id: "vein", text: "Popliteal vein" },
        { id: "artery", text: "Popliteal artery" },
        { id: "floor", text: "Femur and joint capsule (the floor)" },
      ],
      initialOrder: ["artery", "floor", "nerve", "vein"],
      correctOrder: ["nerve", "vein", "artery", "floor"],
      startLabel: "Superficial",
      endLabel: "Deep",
      hints: ["The artery lies on the floor.", "The nerve is closest to the skin."],
      explanation:
        "Nerve, vein, artery, then the floor — so the artery is the hardest of the three to feel.",
    },
    tags: tags(["contents", "relationships"], ["nervous", "arterial", "venous"]),
    sourceIds: SRC,
  },
  {
    id: "d-cont-identify",
    unit: "C. Contents of the fossa",
    title: "Find the common fibular nerve",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...KNEE, GM, GL, BFL, ...CONTENTS], back(1.4), { opacity: { [BFL]: 0.45 } }),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Select the common fibular nerve.",
      target: CFN,
      candidates: [CFN, TN, POPV, POPA],
      wrongFeedback: {
        [TN]: "That is the tibial nerve, running straight down the middle.",
        [POPV]: "That is the popliteal vein.",
        [POPA]: "That is the popliteal artery, the deepest content.",
        [SCN]: "That is the sciatic nerve, above its division.",
      },
      hints: ["It heads laterally.", "It hugs the medial border of biceps femoris."],
      explanation:
        "The common fibular nerve follows biceps femoris laterally out of the fossa towards the neck of the fibula.",
    },
    tags: tags(["contents", "identification"], ["nervous"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- D. Knee joint
  {
    id: "d-joint-reveal",
    unit: "D. The knee joint",
    title: "Bones and menisci",
    required: true,
    objectiveIds: ["o4"],
    deepDives: [{ structureId: "medley:knee-joint", sections: ["articularSurfaces", "capsule"] }],
    visual: scene(BONES, front()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the parts of the joint.",
      layers: [
        {
          id: "tibiofemoral",
          label: "Tibiofemoral articulations",
          text: "The rounded femoral condyles rest on the flat tibial condyles — a poor bony fit, so the knee depends on menisci, ligaments and muscles for stability.",
          visual: scene(BONES, front(), {
            highlight: hl("secondary", FEM, TIB),
            guidedLabels: labels(FEM, TIB),
          }),
        },
        {
          id: "patellofemoral",
          label: "Patellofemoral articulation",
          text: "The patella, a sesamoid bone in the quadriceps tendon, glides on the front of the femur.",
          visual: scene(BONES, side(), {
            highlight: hl("primary", PAT),
            guidedLabels: labels(PAT, FEM),
          }),
        },
        {
          id: "menisci",
          label: "The menisci",
          text: "Two crescents of fibrocartilage deepen the tibial surfaces. The medial meniscus is C-shaped and attached to the capsule and medial collateral ligament; the lateral is nearly circular and more mobile. Neither is modelled in 3D.",
          visual: diagram("tibial-plateau", true, ["medial-meniscus", "lateral-meniscus"]),
        },
        {
          id: "fibula",
          label: "Not the fibula",
          text: "The fibula articulates only with the tibia, below the knee joint.",
          visual: scene(BONES, side(), {
            highlight: hl("secondary", FIB),
            guidedLabels: [{ id: FIB, landmark: "headOfFibula" }],
          }),
        },
      ],
    },
    tags: tags(["joint-anatomy", "surfaces"], ["skeletal", "connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-joint-region",
    unit: "D. The knee joint",
    title: "Find the medial meniscus",
    required: true,
    objectiveIds: ["o4"],
    visual: diagram("tibial-plateau", false),
    activity: {
      template: "identify_image_region",
      completion: "correct-or-solution",
      prompt: "Looking down on the right tibia, select the medial meniscus.",
      diagramId: "tibial-plateau",
      target: "medial-meniscus",
      wrongFeedback: {
        "lateral-meniscus":
          "That is the lateral meniscus — nearly circular. Check the orientation key.",
        "acl-attachment": "That is where the anterior cruciate ligament attaches.",
        "pcl-attachment": "That is where the posterior cruciate ligament attaches.",
      },
      hints: ["Medial is on the left in this view from above.", "It is C-shaped and wider behind."],
      explanation: "The medial meniscus is the larger, C-shaped one, wider posteriorly.",
    },
    tags: tags(["joint-anatomy", "alternative-representations"], ["connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-joint-check",
    unit: "D. The knee joint",
    title: "Check: the bones of the joint",
    required: true,
    objectiveIds: ["o4"],
    visual: scene(BONES, front(), { labels: "selected" }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Which bone shown does NOT take part in the knee joint?",
      options: [
        { id: "fibula", text: "Fibula" },
        { id: "patella", text: "Patella", feedback: "The patella articulates with the femur." },
        { id: "tibia", text: "Tibia", feedback: "The tibia carries the femoral condyles." },
      ],
      correct: "fibula",
      explanation:
        "The knee is femur, tibia and patella. The fibula lies below it, joined to the tibia.",
    },
    tags: tags(["joint-anatomy"], ["skeletal"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- E. Ligaments
  {
    id: "d-lig-reveal",
    unit: "E. Ligaments",
    title: "Four main ligaments",
    required: true,
    objectiveIds: ["o4"],
    deepDives: [{ structureId: "medley:knee-joint", sections: ["ligaments", "stability"] }],
    visual: diagram("knee-ligaments", true),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each ligament.",
      layers: [
        {
          id: "acl",
          label: "Anterior cruciate ligament",
          text: "From the front of the tibial intercondylar area, up and back to the inner side of the lateral femoral condyle. It stops the tibia sliding forwards on the femur.",
          visual: diagram("knee-ligaments", true, ["acl"]),
        },
        {
          id: "pcl",
          label: "Posterior cruciate ligament",
          text: "From the back of the tibia, up and forwards to the inner side of the medial femoral condyle. Stronger, it stops the tibia sliding backwards.",
          visual: diagram("knee-ligaments", true, ["pcl"]),
        },
        {
          id: "mcl",
          label: "Medial (tibial) collateral ligament",
          text: "A broad, flat band from the medial epicondyle of the femur to the tibia, blended with the capsule and the medial meniscus. It resists the knee being bent inwards (valgus).",
          visual: diagram("knee-ligaments", true, ["mcl"]),
        },
        {
          id: "lcl",
          label: "Lateral (fibular) collateral ligament",
          text: "A round cord from the lateral epicondyle to the head of the fibula, separate from the capsule and lateral meniscus. It resists the knee being bent outwards (varus).",
          visual: diagram("knee-ligaments", true, ["lcl"]),
        },
      ],
    },
    tags: tags(["joint-anatomy", "ligaments"], ["connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-lig-match",
    unit: "E. Ligaments",
    title: "Match the ligaments",
    required: true,
    objectiveIds: ["o4"],
    visual: diagram("knee-ligaments", false),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each ligament with the movement it prevents.",
      prompts: [
        { id: "acl", text: "Anterior cruciate" },
        { id: "pcl", text: "Posterior cruciate" },
        { id: "mcl", text: "Medial collateral" },
        { id: "lcl", text: "Lateral collateral" },
      ],
      options: [
        { id: "forward", text: "Tibia sliding forwards on the femur" },
        { id: "backward", text: "Tibia sliding backwards on the femur" },
        { id: "valgus", text: "Knee bending inwards (valgus)" },
        { id: "varus", text: "Knee bending outwards (varus)" },
        { id: "flexion", text: "Flexion beyond a right angle" },
      ],
      answer: { acl: "forward", pcl: "backward", mcl: "valgus", lcl: "varus" },
      explanation:
        "ACL: anterior translation of the tibia. PCL: posterior translation. MCL: valgus. LCL: varus. Flexion is limited by the soft tissues behind the knee.",
    },
    tags: tags(["ligaments"], ["connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-lig-check",
    unit: "E. Ligaments",
    title: "Check: the vulnerable meniscus",
    required: true,
    objectiveIds: ["o4", "o7"],
    visual: diagram("tibial-plateau", true, ["medial-meniscus", "mcl"]),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Why is the medial meniscus torn more often than the lateral meniscus?",
      options: [
        {
          id: "attached",
          text: "It is firmly attached to the capsule and medial collateral ligament, so it cannot move out of the way",
        },
        {
          id: "thin",
          text: "It is thinner than the lateral meniscus",
          feedback: "Its vulnerability comes from its attachments, not its thickness.",
        },
        {
          id: "nerve",
          text: "It has no nerve supply",
          feedback: "Nerve supply does not determine which meniscus tears.",
        },
      ],
      correct: "attached",
      explanation:
        "The lateral meniscus is mobile and separate from the lateral collateral ligament (popliteus pulls it back), whereas the tethered medial meniscus gets trapped in twisting injuries.",
    },
    tags: tags(["ligaments", "clinical"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- F. Movements and arteries
  {
    id: "d-move-reveal",
    unit: "F. Movement and blood supply",
    title: "Moving, locking and feeding the knee",
    required: true,
    objectiveIds: ["o5", "o6"],
    deepDives: [
      { structureId: "medley:knee-joint", sections: ["movements", "musclesProducingMovements"] },
    ],
    visual: scene([...BONES, RF, VM, VL], front()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the movers, the locking mechanism and the arteries.",
      layers: [
        {
          id: "extension",
          label: "Extension: quadriceps (femoral nerve)",
          text: "Quadriceps femoris extends the knee through the patella and patellar ligament.",
          visual: scene([...BONES, RF, VM, VL], cam("anterior", [RF, VM, VL], 1.05), {
            highlight: hl("primary", RF, VM, VL),
            guidedLabels: labels(RF, VM, VL),
          }),
        },
        {
          id: "flexion",
          label: "Flexion: hamstrings and gastrocnemius",
          text: "The hamstrings (sciatic nerve) are the main flexors, helped by gastrocnemius, sartorius, gracilis and popliteus.",
          visual: scene([...KNEE, BFL, SM, ST, GM, GL], back(), {
            highlight: hl("primary", BFL, SM, ST, GM, GL),
            guidedLabels: labels(BFL, ST, GM),
          }),
        },
        {
          id: "locking",
          label: "Locking and unlocking",
          text: "At the end of extension the femur rotates medially on the tibia, tightening the ligaments so you can stand without effort. To bend the knee again, popliteus unlocks it by rotating the femur laterally.",
          visual: scene([...KNEE, POP, GM, GL], back(), {
            opacity: { [GM]: 0.3, [GL]: 0.3 },
            highlight: hl("primary", POP),
            guidedLabels: labels(POP),
          }),
        },
        {
          id: "arteries",
          label: "The genicular anastomosis",
          text: "The popliteal artery gives superior, middle and inferior genicular arteries that link around the knee with branches from above and below — a collateral network.",
          visual: scene([...KNEE, PAT, POPA, ...GENICULAR], cam("posterior", [POPA], 1.2), {
            highlight: hl("primary", ...GENICULAR),
            // The mesh is named "Right medial superior genicular artery"; drop the side.
            guidedLabels: [
              ...labels(POPA),
              { id: SMG, text: "Medial superior genicular artery" },
              ...labels(ILG),
            ],
          }),
        },
      ],
    },
    tags: tags(
      ["muscle-actions", "arterial-supply", "functional-significance"],
      ["muscular", "arterial"],
    ),
    sourceIds: SRC,
  },
  {
    id: "d-move-identify",
    unit: "F. Movement and blood supply",
    title: "Find the key that unlocks",
    required: true,
    objectiveIds: ["o5"],
    visual: bare([...KNEE, POP, SOL, PLANT, SM, GM, GL], back(), {
      opacity: { [GM]: 0.3, [GL]: 0.3 },
    }),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "The heads of gastrocnemius are faint. Select the muscle that unlocks the extended knee.",
      target: POP,
      candidates: [POP, SOL, PLANT, SM],
      wrongFeedback: {
        [SOL]: "That is soleus, a plantarflexor of the ankle.",
        [PLANT]: "That is plantaris, a small muscle with a long tendon.",
        [SM]: "That is semimembranosus, a hamstring.",
      },
      hints: [
        "It lies in the floor of the fossa.",
        "It runs obliquely from the lateral femoral condyle to the tibia.",
      ],
      explanation:
        "Popliteus, in the floor of the fossa, rotates the femur laterally on the fixed tibia to unlock the knee.",
    },
    tags: tags(["muscle-actions", "identification"]),
    sourceIds: SRC,
  },
  {
    id: "d-anastomosis-check",
    unit: "F. Movement and blood supply",
    title: "Check: a slow blockage",
    required: true,
    objectiveIds: ["o6"],
    visual: scene([...KNEE, POPA, ...GENICULAR], cam("posterior", [POPA], 1.2), {
      guidedLabels: labels(POPA),
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "If the popliteal artery narrows slowly over years, how can blood still reach the leg?",
      options: [
        {
          id: "anastomosis",
          text: "Through the genicular anastomosis, which enlarges to bypass the blockage",
        },
        {
          id: "vein",
          text: "Through the popliteal vein",
          feedback: "Veins carry blood back to the heart.",
        },
        {
          id: "none",
          text: "It cannot — the leg depends on one artery",
          feedback: "Collateral networks around joints can open up when an artery narrows slowly.",
        },
      ],
      correct: "anastomosis",
      explanation:
        "Branches around the knee connect the femoral and popliteal arteries above with the tibial arteries below; they can enlarge over time. A sudden blockage gives them no time.",
    },
    tags: tags(["arterial-supply", "functional-significance"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Interact

const INTERACT: StepDef[] = [
  {
    id: "i-unlabel-popliteus",
    title: "Name the highlighted muscle (1)",
    required: true,
    objectiveIds: ["o2", "o5"],
    visual: bare([...KNEE, POP, SOL, GM, GL], back(), {
      opacity: { [GM]: 0.3, [GL]: 0.3 },
      highlight: hl("primary", POP),
    }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: POP,
      accepted: ["popliteus", "popliteus muscle"],
      wrongFeedback: {
        soleus: "Soleus lies below this muscle, in the calf.",
        plantaris: "Plantaris is a thin muscle beside the lateral head of gastrocnemius.",
      },
      hints: ["It shares its name with the fossa.", "It unlocks the knee."],
      explanation: "Popliteus — part of the floor of the fossa.",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-unlabel-tibial",
    title: "Name the highlighted nerve",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...KNEE, GM, GL, BFL, ...CONTENTS], back(1.4), {
      opacity: { [BFL]: 0.45 },
      highlight: hl("primary", TN),
    }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted structure.",
      target: TN,
      accepted: ["tibial nerve", "tibial"],
      wrongFeedback: {
        "sciatic nerve": "The sciatic nerve has already divided above the fossa.",
        "common fibular nerve": "The common fibular nerve heads laterally along biceps.",
        "common peroneal nerve":
          "The common fibular (peroneal) nerve heads laterally along biceps.",
      },
      hints: ["It runs straight down the middle.", "It continues into the calf."],
      explanation: "The tibial nerve — the most superficial of the main contents.",
    },
    tags: tags(["contents", "identification"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-label-fossa",
    title: "Label the fossa",
    required: true,
    objectiveIds: ["o2", "o3"],
    visual: bare([...KNEE, BFL, SM, ST, GM, GL, TN, CFN, SSV], back(), {
      opacity: { [BFL]: 0.45 },
    }),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered marker its name. One label in the bank is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: CFN },
        { id: "m2", ref: GM },
        { id: "m3", ref: TN },
        { id: "m4", ref: BFL },
      ],
      labels: [
        { id: "cfn", text: "Common fibular nerve" },
        { id: "gm", text: "Medial head of gastrocnemius" },
        { id: "tn", text: "Tibial nerve" },
        { id: "bf", text: "Biceps femoris" },
        { id: "sural", text: "Sural nerve" },
      ],
      answer: { m1: "cfn", m2: "gm", m3: "tn", m4: "bf" },
      hints: [
        "Lateral is on your right.",
        "One nerve stays in the midline; the other follows a muscle.",
      ],
      explanation:
        "Biceps femoris (4) with the common fibular nerve (1) along its medial border; the tibial nerve (3) in the midline; the medial head of gastrocnemius (2) below. The sural nerve forms lower in the calf.",
    },
    tags: tags(
      ["identification", "contents", "boundaries"],
      ["nervous", "muscular"],
      "intermediate",
    ),
    sourceIds: SRC,
  },
  {
    id: "i-assemble-boundaries",
    title: "Rebuild the boundaries",
    required: true,
    objectiveIds: ["o2"],
    body: ["Selecting a muscle shows it in place. Deselect it to remove it again."],
    visual: scene([...KNEE, ...CONTENTS], back(), { labels: "selected" }),
    activity: {
      template: "assemble_scene",
      completion: "correct-or-solution",
      prompt: "Select the four muscles whose borders frame the popliteal fossa.",
      candidates: [BFL, SM, GM, GL, SOL, POP, GRA, SAR],
      required: [BFL, SM, GM, GL],
      itemFeedback: {
        [BFL]: "Biceps femoris belongs: superolateral.",
        [SM]: "Semimembranosus belongs: superomedial.",
        [GM]: "The medial head of gastrocnemius belongs: inferomedial.",
        [GL]: "The lateral head of gastrocnemius belongs: inferolateral.",
        [SOL]: "Soleus does not belong: it lies below the fossa, deep to gastrocnemius.",
        [POP]: "Popliteus does not belong: it is part of the floor, not a boundary.",
        [GRA]: "Gracilis does not belong: it passes medial to the fossa to the pes anserinus.",
        [SAR]: "Sartorius does not belong: it passes medial to the fossa to the pes anserinus.",
      },
      hints: ["Two come from above, two from below.", "The lower two are heads of one muscle."],
      explanation:
        "Biceps femoris and semimembranosus above; the medial and lateral heads of gastrocnemius below.",
    },
    tags: tags(["boundaries", "reconstruction"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-order-artery",
    title: "Follow the popliteal artery",
    required: true,
    objectiveIds: ["o6"],
    visual: scene([...KNEE, POP, POPA, AM], cam("posterior", [POPA], 1.2), { labels: "selected" }),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt: "Order the popliteal artery's course from proximal to distal.",
      items: [
        { id: "hiatus", text: "Begins at the adductor hiatus" },
        { id: "femur", text: "Lies on the popliteal surface of the femur" },
        { id: "capsule", text: "Lies on the back of the knee joint capsule" },
        { id: "popliteus", text: "Lies on popliteus" },
        { id: "divides", text: "Divides into anterior and posterior tibial arteries" },
      ],
      initialOrder: ["popliteus", "hiatus", "divides", "capsule", "femur"],
      correctOrder: ["hiatus", "femur", "capsule", "popliteus", "divides"],
      startLabel: "Proximal",
      endLabel: "Distal",
      hints: [
        "The floor of the fossa has three parts from above down.",
        "It ends at the lower border of popliteus.",
      ],
      explanation:
        "From the adductor hiatus it crosses the floor — femur, capsule, popliteus — and divides at the lower border of popliteus.",
    },
    tags: tags(["vessel-courses"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-categorize-movers",
    title: "Extend, flex or unlock?",
    required: true,
    objectiveIds: ["o5"],
    visual: scene([...BONES, RF, VM, SM, GM, GRA, POP], side(), { labels: "selected" }),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each muscle by what it does at the knee.",
      categories: [
        { id: "extends", label: "Extends" },
        { id: "flexes", label: "Flexes" },
        { id: "unlocks", label: "Unlocks" },
      ],
      items: [
        { id: "rf", text: "Rectus femoris" },
        { id: "vm", text: "Vastus medialis" },
        { id: "sm", text: "Semimembranosus" },
        { id: "gastrocnemius", text: "Gastrocnemius" },
        { id: "gracilis", text: "Gracilis" },
        { id: "popliteus", text: "Popliteus" },
      ],
      answer: {
        rf: "extends",
        vm: "extends",
        sm: "flexes",
        gastrocnemius: "flexes",
        gracilis: "flexes",
        popliteus: "unlocks",
      },
      itemFeedback: {
        gastrocnemius:
          "Gastrocnemius arises above the knee from the femoral condyles, so it helps flex the knee.",
        popliteus: "Popliteus also weakly flexes, but its signature job is unlocking.",
      },
      explanation:
        "Extensors: quadriceps. Flexors: hamstrings, gastrocnemius, gracilis (and sartorius). Unlocking: popliteus.",
    },
    tags: tags(["muscle-actions"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-orient-lateral",
    title: "Rotate to the lateral side",
    required: true,
    objectiveIds: ["o1"],
    visual: bare([...BONES, BFL, GL, CFN], back()),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt: "Rotate until you are looking at the lateral side of the right knee.",
      target: "right-lateral",
      toleranceDeg: 30,
      targetDescription: "the lateral side of the right knee",
      hints: [
        "Lateral is away from the midline.",
        "From behind, turn a quarter of the way to your right.",
      ],
      explanation: "From the lateral side the head of the fibula and biceps femoris face you.",
    },
    tags: tags(["orientation"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-identify-lateral",
    title: "Find the nerve at the fibula",
    required: true,
    objectiveIds: ["o1", "o3"],
    visual: bare([...BONES, BFL, GL, ITT, CFN], side()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "From the lateral side, select the nerve that winds round the neck of the fibula.",
      target: CFN,
      candidates: [CFN, BFL, GL, ITT],
      wrongFeedback: {
        [BFL]: "That is biceps femoris; the nerve runs along its medial (back) border.",
        [GL]: "That is the lateral head of gastrocnemius.",
        [ITT]: "That is the iliotibial tract, ending on the lateral tibia in front.",
      },
      hints: ["It is thin.", "Follow biceps down to the head of the fibula, then look just below."],
      explanation:
        "The common fibular nerve lies against the neck of the fibula, just under the skin — very exposed to injury.",
    },
    tags: tags(["identification-multiple-views", "nerve-courses"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-match-relations",
    title: "Match the relationships",
    required: true,
    objectiveIds: ["o2", "o3"],
    visual: scene([...KNEE, BFL, SM, GM, GL, POP, ...CONTENTS, SSV], back(), {
      labels: "selected",
    }),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each structure with its relationship in the popliteal fossa.",
      prompts: [
        { id: "ssv", text: "Small saphenous vein" },
        { id: "tibial", text: "Tibial nerve" },
        { id: "cfn", text: "Common fibular nerve" },
        { id: "artery", text: "Popliteal artery" },
      ],
      options: [
        { id: "roof", text: "Pierces the roof to join the popliteal vein" },
        { id: "superficial", text: "Most superficial content, in the midline" },
        { id: "biceps", text: "Follows the medial border of biceps femoris" },
        { id: "floor", text: "Lies on the floor, deepest of all" },
        { id: "boundary", text: "Forms the inferomedial boundary" },
      ],
      answer: { ssv: "roof", tibial: "superficial", cfn: "biceps", artery: "floor" },
      explanation:
        "The small saphenous vein pierces the roof; the tibial nerve is most superficial; the common fibular nerve follows biceps; the popliteal artery lies deepest on the floor. The inferomedial boundary is the medial head of gastrocnemius.",
    },
    tags: tags(["relationships"], ["nervous", "arterial", "venous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-label-plateau",
    title: "Label the tibial plateau",
    required: true,
    objectiveIds: ["o4"],
    visual: diagram("tibial-plateau", false),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered point its name. One label in the bank is not used.",
      surface: { kind: "diagram", diagramId: "tibial-plateau" },
      anchors: [
        { id: "p1", ref: "pcl" },
        { id: "p2", ref: "lateral-meniscus" },
        { id: "p3", ref: "acl" },
        { id: "p4", ref: "medial-meniscus" },
      ],
      labels: [
        { id: "acl", text: "Anterior cruciate ligament attachment" },
        { id: "pcl", text: "Posterior cruciate ligament attachment" },
        { id: "mm", text: "Medial meniscus" },
        { id: "lm", text: "Lateral meniscus" },
        { id: "lcl", text: "Lateral collateral ligament" },
      ],
      answer: { p1: "pcl", p2: "lm", p3: "acl", p4: "mm" },
      hints: [
        "Anterior is at the top; medial on the left.",
        "The cruciates are named by their tibial attachment.",
      ],
      explanation:
        "Medial meniscus (4), lateral meniscus (2), ACL in front (3), PCL behind (1). The lateral collateral ligament attaches to the fibula, not the tibial plateau.",
    },
    tags: tags(["joint-anatomy", "alternative-representations"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
];

// ============================================================================ Apply

const APPLY: StepDef[] = [
  {
    id: "a-fibular-case",
    title: "Case: a cast that was too tight",
    required: true,
    objectiveIds: ["o3", "o7"],
    significance:
      "Anatomy only: the case links findings to the common fibular nerve at the neck of the fibula. It is not diagnostic or management training.",
    visual: bare([...BONES, BFL, GL, CFN, TN, SURAL], side(), { opacity: { [GL]: 0.45 } }),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind these findings.",
      case: {
        title: "A cast that was too tight",
        context:
          "A 35-year-old man had a long-leg plaster cast on his right leg. When it is removed, his foot slaps on the ground as he walks.",
        findings: [
          "He cannot dorsiflex the ankle or extend the toes",
          "He cannot evert the foot",
          "Numbness over the lower lateral leg and the top of the foot",
          "Plantarflexion and inversion are normal",
        ],
      },
      questions: [
        {
          id: "nerve",
          template: "identify_3d",
          completion: "correct-or-solution",
          prompt: "Select the nerve compressed against the fibula.",
          target: CFN,
          candidates: [CFN, TN, SURAL, BFL],
          wrongFeedback: {
            [TN]: "Plantarflexion is normal, so the tibial nerve is working.",
            [SURAL]: "The sural nerve is sensory to the lateral foot; it cannot cause weakness.",
            [BFL]: "That is biceps femoris, a muscle.",
          },
          hints: ["Which nerve lies on bone just under the skin at the knee?"],
          explanation:
            "The common fibular nerve winds round the neck of the fibula with only skin over it, where a cast edge can compress it.",
        },
        {
          id: "muscles",
          template: "multi_choice",
          completion: "correct-or-solution",
          prompt: "Which muscles are weak? Select all that apply.",
          options: [
            { id: "ta", text: "Tibialis anterior" },
            { id: "edl", text: "Extensor digitorum longus" },
            { id: "fl", text: "Fibularis longus" },
            { id: "fb", text: "Fibularis brevis" },
            {
              id: "gastrocnemius",
              text: "Gastrocnemius",
              feedback: "Gastrocnemius (tibial nerve) plantarflexes, which is normal.",
            },
            {
              id: "tp",
              text: "Tibialis posterior",
              feedback: "Tibialis posterior (tibial nerve) inverts, which is normal.",
            },
          ],
          correct: ["ta", "edl", "fl", "fb"],
          explanation:
            "The deep fibular nerve supplies the dorsiflexors (anterior compartment); the superficial fibular nerve supplies the everters (lateral compartment).",
        },
        {
          id: "gait",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "How will he adapt his walking to stop his toes catching?",
          options: [
            { id: "high", text: "Lift the knee higher than usual (a high-stepping gait)" },
            {
              id: "waddle",
              text: "Lean his trunk over the stance hip",
              feedback: "That is the compensation for weak hip abductors.",
            },
            {
              id: "toes",
              text: "Walk on his toes",
              feedback:
                "He cannot lift the front of the foot, so walking on his toes is not the adaptation.",
            },
          ],
          correct: "high",
          explanation:
            "With foot drop the toes hang down in swing, so the hip and knee flex more to clear them — a high-stepping gait — and the foot slaps down.",
        },
      ],
      explanation: "The fibular neck is the commonest site of common fibular nerve injury.",
    },
    tags: tags(["clinical", "nerve-injury"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "a-triad-case",
    title: "Case: a twisting tackle",
    required: true,
    objectiveIds: ["o4", "o7"],
    significance:
      "Anatomy only: how one injury can damage three linked structures. It is not diagnostic or management training.",
    visual: diagram("tibial-plateau", false),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind this injury.",
      case: {
        title: "A twisting tackle",
        context:
          "A 22-year-old footballer's right foot is planted when an opponent strikes the outside of his knee. The knee is forced inwards and twisted.",
        findings: [
          "Pain and tenderness on the medial side of the knee",
          "The tibia can be pulled forwards on the femur more than on the other side",
          "A swollen knee within hours",
        ],
      },
      questions: [
        {
          id: "collateral",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt:
            "A blow to the outside forces the knee into valgus. Which collateral ligament is stretched?",
          options: [
            { id: "mcl", text: "Medial collateral ligament" },
            {
              id: "lcl",
              text: "Lateral collateral ligament",
              feedback:
                "Valgus opens the MEDIAL side of the joint; the lateral side is compressed.",
            },
          ],
          correct: "mcl",
          explanation:
            "Forcing the knee inwards opens the medial joint line and stretches the medial collateral ligament.",
        },
        {
          id: "meniscus",
          template: "identify_image_region",
          completion: "correct-or-solution",
          prompt: "Select the structure attached to that ligament that is often torn with it.",
          diagramId: "tibial-plateau",
          target: "medial-meniscus",
          wrongFeedback: {
            "lateral-meniscus": "The lateral meniscus is not attached to a collateral ligament.",
            "acl-attachment":
              "The ACL is injured too, but it is not attached to the medial collateral ligament.",
          },
          explanation:
            "The medial meniscus is anchored to the medial collateral ligament and capsule.",
        },
        {
          id: "cruciate",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "The tibia slides forwards too far. Which ligament has torn?",
          options: [
            { id: "acl", text: "Anterior cruciate ligament" },
            {
              id: "pcl",
              text: "Posterior cruciate ligament",
              feedback: "The PCL stops the tibia sliding BACKWARDS.",
            },
          ],
          correct: "acl",
          explanation:
            "The ACL normally stops the tibia moving forwards on the femur. Together these three injuries are often called the 'unhappy triad'.",
        },
      ],
      explanation: "Linked attachments explain why one injury damages several structures.",
    },
    tags: tags(["clinical", "ligaments"], ["connective"], "advanced"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "a-pulse",
    title: "Feeling the popliteal pulse",
    required: true,
    objectiveIds: ["o3", "o6"],
    visual: scene([...KNEE, GM, GL, BFL, SM, ...CONTENTS], back(), { guidedLabels: labels(TN) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "The popliteal pulse is often hard to feel. Why is it easiest with the knee slightly bent?",
      options: [
        {
          id: "fascia",
          text: "Bending relaxes the popliteal fascia, so you can press the deep artery against the femur",
        },
        {
          id: "superficial",
          text: "Bending brings the artery to the surface",
          feedback: "The artery stays deepest; bending only slackens the roof over it.",
        },
        {
          id: "vein",
          text: "Bending empties the vein, which otherwise hides the pulse",
          feedback: "The vein is not the main obstacle — the tight roof is.",
        },
      ],
      correct: "fascia",
      explanation:
        "The artery is the deepest content, on the floor. With the knee flexed the popliteal fascia slackens, letting you press it against the bone.",
    },
    tags: tags(["surface-anatomy", "relationships"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-dislocation",
    title: "A dislocated knee",
    required: true,
    objectiveIds: ["o6", "o7"],
    visual: bare([...KNEE, POP, POPA, AM, SOL], cam("posterior", [POPA], 1.2)),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "After a knee dislocation, the foot is cold and pale. Select the structure most likely injured.",
      target: POPA,
      candidates: [POPA, POP, AM, SOL],
      wrongFeedback: {
        [POP]: "That is popliteus, a muscle in the floor.",
        [AM]: "That is adductor magnus; the artery passes through its hiatus.",
        [SOL]: "That is soleus; the artery's branches pass under its arch.",
      },
      hints: [
        "A cold foot means its blood supply has failed.",
        "Find the vessel lying directly on the bones of the knee.",
      ],
      explanation:
        "The popliteal artery lies directly on the femur and capsule and is tethered at the adductor hiatus above and the soleal arch below, so it is easily torn when the knee dislocates.",
    },
    tags: tags(["clinical", "vessel-courses"], ["arterial"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "a-variation",
    title: "Anatomical variation",
    required: true,
    objectiveIds: ["o2"],
    visual: scene([...KNEE, GL, GM], back(), { guidedLabels: labels(GL) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "An X-ray shows a small, smooth, round bone behind the lateral femoral condyle, within the lateral head of gastrocnemius. What is it most likely to be?",
      options: [
        { id: "fabella", text: "A fabella — a sesamoid bone present in many people" },
        {
          id: "fracture",
          text: "A fracture fragment",
          feedback: "A fracture fragment has sharp edges; this is smooth and rounded.",
        },
        {
          id: "patella",
          text: "A displaced patella",
          feedback: "The patella is in front of the knee and much larger.",
        },
      ],
      correct: "fabella",
      explanation:
        "The fabella is a common sesamoid bone in the lateral head of gastrocnemius. Knowing normal variants avoids mistaking them for injury.",
    },
    tags: tags(["variation"], ["skeletal", "muscular"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Test Yourself

const TEST: StepDef[] = [
  {
    id: "t-inferomedial",
    title: "Inferomedial boundary",
    neutralTitle: testTitle(1, "Boundaries"),
    concept: "Boundaries of the fossa",
    reviewStepId: "d-bound-reveal",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...KNEE, ...BOUNDARIES], back()),
    activity: {
      template: "identify_3d",
      completion: "submitted",
      prompt: "Select the muscle that forms the inferomedial boundary of the popliteal fossa.",
      target: GM,
      candidates: [GM, GL, SM, BFL],
      explanation: "The medial head of gastrocnemius.",
    },
    tags: tags(["boundaries"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-name-cfn",
    title: "Name the common fibular nerve",
    neutralTitle: testTitle(2, "Contents"),
    concept: "Contents of the fossa",
    reviewStepId: "d-cont-reveal",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...KNEE, GM, GL, BFL, ...CONTENTS], back(1.4), {
      opacity: { [BFL]: 0.45 },
      highlight: hl("primary", CFN),
    }),
    activity: {
      template: "unlabel_3d",
      completion: "submitted",
      prompt: "Type the name of the highlighted structure.",
      target: CFN,
      accepted: [
        "common fibular nerve",
        "common peroneal nerve",
        "common fibular",
        "common peroneal",
      ],
      explanation: "The common fibular (common peroneal) nerve, following biceps femoris.",
    },
    tags: tags(["contents"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-order",
    title: "Superficial to deep",
    neutralTitle: testTitle(3, "Arrangement"),
    concept: "Contents of the fossa",
    reviewStepId: "d-cont-order",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...KNEE, GM, GL], back()),
    activity: {
      template: "order_items",
      completion: "submitted",
      prompt: "Order the main contents from superficial to deep.",
      items: [
        { id: "artery", text: "Popliteal artery" },
        { id: "nerve", text: "Tibial nerve" },
        { id: "vein", text: "Popliteal vein" },
      ],
      initialOrder: ["artery", "nerve", "vein"],
      correctOrder: ["nerve", "vein", "artery"],
      startLabel: "Superficial",
      endLabel: "Deep",
      explanation: "Tibial nerve, popliteal vein, popliteal artery.",
    },
    tags: tags(["contents", "relationships"], ["nervous", "arterial", "venous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-lateral-meniscus",
    title: "Lateral meniscus",
    neutralTitle: testTitle(4, "Joint structure"),
    concept: "The knee joint",
    reviewStepId: "d-joint-reveal",
    required: true,
    objectiveIds: ["o4"],
    visual: diagram("tibial-plateau", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the lateral meniscus.",
      diagramId: "tibial-plateau",
      target: "lateral-meniscus",
      explanation: "The lateral meniscus is the nearly circular one on the lateral condyle.",
    },
    tags: tags(["joint-anatomy"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-ligaments",
    title: "Ligament functions",
    neutralTitle: testTitle(5, "Ligaments"),
    concept: "Ligaments",
    reviewStepId: "d-lig-reveal",
    required: true,
    objectiveIds: ["o4"],
    visual: diagram("knee-ligaments", false),
    activity: {
      template: "match_pairs",
      completion: "submitted",
      prompt: "Match each test with the ligament it examines.",
      prompts: [
        { id: "anterior-drawer", text: "Pulling the tibia forwards" },
        { id: "posterior-drawer", text: "Pushing the tibia backwards" },
        { id: "valgus", text: "Forcing the knee inwards (valgus)" },
        { id: "varus", text: "Forcing the knee outwards (varus)" },
      ],
      options: [
        { id: "acl", text: "Anterior cruciate" },
        { id: "pcl", text: "Posterior cruciate" },
        { id: "mcl", text: "Medial collateral" },
        { id: "lcl", text: "Lateral collateral" },
        { id: "patellar", text: "Patellar ligament" },
      ],
      answer: { "anterior-drawer": "acl", "posterior-drawer": "pcl", valgus: "mcl", varus: "lcl" },
      explanation: "Forwards: ACL. Backwards: PCL. Valgus: MCL. Varus: LCL.",
    },
    tags: tags(["ligaments"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-movers",
    title: "Knee movers",
    neutralTitle: testTitle(6, "Movements"),
    concept: "Movement and blood supply",
    reviewStepId: "d-move-reveal",
    required: true,
    objectiveIds: ["o5"],
    visual: bare(BONES, front()),
    activity: {
      template: "categorize_items",
      completion: "submitted",
      prompt: "Sort each muscle by what it does at the knee.",
      categories: [
        { id: "extends", label: "Extends" },
        { id: "flexes", label: "Flexes" },
        { id: "unlocks", label: "Unlocks" },
      ],
      items: [
        { id: "bf", text: "Biceps femoris" },
        { id: "popliteus", text: "Popliteus" },
        { id: "vl", text: "Vastus lateralis" },
        { id: "st", text: "Semitendinosus" },
      ],
      answer: { bf: "flexes", popliteus: "unlocks", vl: "extends", st: "flexes" },
      explanation: "Hamstrings flex; quadriceps extends; popliteus unlocks.",
    },
    tags: tags(["muscle-actions"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-fibular-injury",
    title: "Fibular neck injury",
    neutralTitle: testTitle(7, "Clinical anatomy"),
    concept: "Common fibular nerve injury",
    reviewStepId: "a-fibular-case",
    required: true,
    objectiveIds: ["o7"],
    visual: bare(BONES, side()),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "A fracture of the neck of the fibula is most likely to cause…",
      options: [
        { id: "drop", text: "Foot drop and numbness over the top of the foot" },
        { id: "plantar", text: "Weak plantarflexion and numbness of the sole" },
        { id: "quads", text: "Weak knee extension and numbness of the medial leg" },
        { id: "hamstrings", text: "Weak knee flexion and numbness of the back of the thigh" },
      ],
      correct: "drop",
      explanation:
        "The common fibular nerve winds round the fibular neck; its injury causes foot drop and numbness of the lateral leg and dorsum of the foot.",
    },
    tags: tags(["clinical", "nerve-injury"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-label-boundaries",
    title: "Label the boundaries",
    neutralTitle: testTitle(8, "Identification"),
    concept: "Boundaries of the fossa",
    reviewStepId: "d-bound-reveal",
    required: true,
    objectiveIds: ["o2"],
    visual: bare([...KNEE, BFL, SM, ST, GM, GL], back()),
    activity: {
      template: "label_anchors",
      completion: "submitted",
      prompt: "Give each numbered marker its name. One label is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: GL },
        { id: "m2", ref: SM },
        { id: "m3", ref: BFL },
        { id: "m4", ref: GM },
      ],
      labels: [
        { id: "gl", text: "Lateral head of gastrocnemius" },
        { id: "sm", text: "Semimembranosus" },
        { id: "bf", text: "Biceps femoris" },
        { id: "gm", text: "Medial head of gastrocnemius" },
        { id: "popliteus", text: "Popliteus" },
      ],
      answer: { m1: "gl", m2: "sm", m3: "bf", m4: "gm" },
      explanation:
        "1 lateral head of gastrocnemius, 2 semimembranosus, 3 biceps femoris, 4 medial head of gastrocnemius. Popliteus lies in the floor.",
    },
    tags: tags(["boundaries", "identification"], ["muscular"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-pcl",
    title: "Posterior cruciate ligament",
    neutralTitle: testTitle(9, "Ligaments"),
    concept: "Ligaments",
    reviewStepId: "d-lig-reveal",
    required: true,
    objectiveIds: ["o4"],
    visual: diagram("knee-ligaments", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the posterior cruciate ligament.",
      diagramId: "knee-ligaments",
      target: "pcl",
      explanation:
        "The PCL runs from the back of the tibia up and forwards to the medial femoral condyle.",
    },
    tags: tags(["ligaments"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-artery",
    title: "Popliteal artery",
    neutralTitle: testTitle(10, "Blood supply"),
    concept: "Movement and blood supply",
    reviewStepId: "d-move-reveal",
    required: true,
    objectiveIds: ["o6"],
    visual: bare(KNEE, back()),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "Where does the popliteal artery end, and what does it become?",
      options: [
        {
          id: "popliteus",
          text: "At the lower border of popliteus, dividing into the anterior and posterior tibial arteries",
        },
        { id: "hiatus", text: "At the adductor hiatus, becoming the femoral artery" },
        { id: "ankle", text: "At the ankle, becoming the dorsalis pedis artery" },
        { id: "knee", text: "At the knee joint line, becoming the genicular arteries" },
      ],
      correct: "popliteus",
      explanation:
        "It ends at the lower border of popliteus by dividing into the anterior and posterior tibial arteries; the genicular arteries are its branches.",
    },
    tags: tags(["vessel-courses", "arterial-supply"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-landmark",
    title: "Head of the fibula",
    neutralTitle: testTitle(11, "Landmarks"),
    concept: "Regional orientation",
    reviewStepId: "d-orient-tour",
    required: true,
    objectiveIds: ["o1"],
    visual: bare([SKIN, ...BONES], side(), { opacity: { [SKIN]: 0.15 } }),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "Just below the head of the fibula you can roll which structure against the bone?",
      options: [
        { id: "cfn", text: "Common fibular nerve" },
        { id: "tibial", text: "Tibial nerve" },
        { id: "artery", text: "Popliteal artery" },
        { id: "saphenous", text: "Saphenous nerve" },
      ],
      correct: "cfn",
      explanation:
        "The common fibular nerve winds round the neck of the fibula, just below its head.",
    },
    tags: tags(["landmarks"], ["nervous", "skeletal"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ module

export const POPLITEAL_FOSSA_KNEE_MODULE: ModuleDef = {
  id: "popliteal-fossa-knee",
  title: "Popliteal fossa and knee joint",
  description:
    "The diamond behind the knee — its boundaries and neurovascular contents — and the knee joint itself: menisci, ligaments, locking and the arteries around it.",
  status: "published",
  version: "1.0.0",
  stepIdMigrations: {},
  difficulty: "intermediate",
  side: "right",
  estimatedMinutes: 55,
  preparation: "The posterior thigh and adductor canal modules lead into the popliteal fossa.",
  objectives: [
    {
      id: "o1",
      text: "Orient the knee and popliteal fossa using landmarks such as the patella and the head of the fibula.",
    },
    { id: "o2", text: "Identify the boundaries, roof and floor of the popliteal fossa." },
    { id: "o3", text: "Identify the contents of the fossa and their superficial-to-deep order." },
    { id: "o4", text: "Describe the knee joint's articulations, menisci and main ligaments." },
    { id: "o5", text: "Explain how the knee is moved, locked and unlocked." },
    { id: "o6", text: "Describe the popliteal artery's course and the genicular anastomosis." },
    {
      id: "o7",
      text: "Apply the anatomy to common fibular nerve injury, ligament and meniscal tears and knee dislocation.",
    },
  ],
  stages: [
    { key: "discover", summary: "Six guided units, from the fossa to the joint.", steps: DISCOVER },
    {
      key: "interact",
      summary: "Name, label, rebuild, order and sort — with less help.",
      steps: INTERACT,
    },
    { key: "apply", summary: "Two injuries, a pulse, an emergency and a variant.", steps: APPLY },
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
      stepIds: ["d-orient-check", "d-bound-reveal"],
    },
    landmarks: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-orient-tour", "i-identify-lateral", "t-landmark"],
    },
    surfaces: {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-joint-reveal", "d-joint-check"],
    },
    boundaries: {
      status: "covered",
      objectiveIds: ["o2"],
      stepIds: [
        "d-bound-reveal",
        "d-bound-identify",
        "i-assemble-boundaries",
        "t-label-boundaries",
      ],
    },
    compartments: {
      status: "not-applicable",
      reason:
        "The fossa is a space between compartments; the leg compartments have their own module.",
    },
    "identification-multiple-views": {
      status: "covered",
      objectiveIds: ["o1", "o3"],
      stepIds: ["i-identify-lateral", "d-cont-identify", "a-fibular-case"],
    },
    relationships: {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-cont-order", "i-match-relations", "a-pulse"],
    },
    "nerve-courses": {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-cont-reveal", "i-identify-lateral"],
    },
    "vessel-courses": {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-cont-reveal", "i-order-artery", "t-artery"],
    },
    "muscle-attachments": {
      status: "covered",
      objectiveIds: ["o2"],
      stepIds: ["d-bound-reveal", "d-bound-match"],
    },
    "muscle-actions": {
      status: "covered",
      objectiveIds: ["o5"],
      stepIds: ["d-move-reveal", "i-categorize-movers", "t-movers"],
    },
    innervation: {
      status: "covered",
      objectiveIds: ["o5", "o7"],
      stepIds: ["d-move-reveal", "a-fibular-case"],
    },
    "arterial-supply": {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-move-reveal", "d-anastomosis-check"],
    },
    "venous-drainage": {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-cont-reveal", "i-match-relations"],
    },
    "lymphatic-drainage": {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-cont-reveal"],
      note: "Popliteal lymph nodes are described in text only (not modelled).",
    },
    "joint-anatomy": {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-joint-reveal", "d-lig-reveal", "d-lig-match", "i-label-plateau"],
    },
    "functional-significance": {
      status: "covered",
      objectiveIds: ["o5", "o6"],
      stepIds: ["d-move-reveal", "d-anastomosis-check"],
    },
    "clinical-significance": {
      status: "covered",
      objectiveIds: ["o7"],
      stepIds: ["a-fibular-case", "a-triad-case", "a-dislocation", "t-fibular-injury"],
    },
    "independent-retrieval": {
      status: "covered",
      objectiveIds: ["o1", "o2", "o3", "o4", "o5", "o6", "o7"],
      stepIds: TEST.map((t) => t.id),
    },
    "alternative-representations": {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-joint-region", "i-label-plateau", "t-lateral-meniscus", "t-pcl"],
    },
  },
  sceneStructures: [
    SKIN,
    FEM,
    TIB,
    FIB,
    PAT,
    BFL,
    BFS,
    ST,
    SM,
    GRA,
    SAR,
    GM,
    GL,
    PLANT,
    POP,
    SOL,
    AM,
    RF,
    VM,
    VL,
    ITT,
    POPA,
    POPV,
    SSV,
    SMG,
    SLG,
    IMG,
    ILG,
    TN,
    CFN,
    SCN,
    MSCN,
    SURAL,
  ],
  viewAnchors: POPLITEAL_FOSSA_KNEE_ANCHORS,
  prefetch: [
    "/models/anatomy/body-frame.bin.gz",
    "/models/anatomy/lower-limb-r-frame.bin.gz",
    "/models/anatomy/lower-limb-r-muscle.bin.gz",
    "/models/anatomy/lower-limb-r-vessels.bin.gz",
    "/models/anatomy/nerves/lower-limb-r.bin.gz",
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
      "Check especially: the superficial-to-deep order (the 3D vein and artery lie at similar depth at the joint line), the locking mechanism wording and the 'unhappy triad' case.",
    ],
  },
};
