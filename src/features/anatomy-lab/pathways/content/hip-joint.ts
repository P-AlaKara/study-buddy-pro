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
import { HIP_JOINT_ANCHORS } from "./hip-joint.anchors";

/**
 * Lower Limb → Hip joint (right side).
 *
 * Written for Medley from standard anatomical knowledge consistent with the cited references and
 * published ahead of expert review (see pathways/README.md → "Review status").
 *
 * 3D: BodyParts3D 4.0 + Z-Anatomy nerves. The dataset has the bones and muscles around the joint
 * but no articular cartilage, labrum, capsule or ligaments, and no medial circumflex femoral or
 * deep femoral artery (their veins are modelled): these are taught with Medley schematics.
 * Head, trochanters and other bony features are derived landmarks (content/anchors.ts).
 */

const HIP = "FMA16585";
const FEM = "FMA9611";
const SAC = "FMA16202";
const SKIN = "FMA7163";
const ILI = "FMA22310";
const PSO = "FMA18060";
const PEC = "FMA22440";
const RF = "FMA22430";
const SAR = "FMA22353";
const TFL = "FMA22423";
const GMAX = "FMA22314";
const GMED = "FMA22315";
const GMIN = "FMA22317";
const PIRI = "FMA19082";
const GEMS = "FMA22318";
const OI = "FMA22298";
const GEMI = "FMA22320";
const QF = "FMA22321";
const OE = "FMA22299";
const AL = "FMA22441";
const AB = "FMA22442";
const AM = "FMA22443";
const ST = "FMA22357";
const BFL = "FMA45887";
const FA = "FMA70248";
const FV = "FMA21185";
const LCFA = "FMA20798"; // lateral circumflex femoral artery
const MCFV = "FMA44325"; // medial circumflex femoral vein
const FN = "medley:femoral-nerve";
const ON = "medley:obturator-nerve";
const SCN = "medley:sciatic-nerve";
const NQF = "medley:nerve-to-quadratus-femoris-muscle";

const BONES = [HIP, FEM];
const ROTATORS = [PIRI, GEMS, OI, GEMI, QF];
const SRC = ["moore-coa", "gray-anatomy", "bodyparts3d", "z-anatomy", "medley-pathway-notes"];
const SRC_DIAGRAM = ["moore-coa", "gray-anatomy", "medley-schematics", "medley-pathway-notes"];
const tags = tagger("lower-limb/hip-joint");

/** Anterior view framed on the joint. */
const front = (margin = 2.2) => cam("anterior", [GMIN, OE], margin);
/** Posterior view framed on the joint. */
const back = (margin = 2.2) => cam("posterior", [GMIN, QF], margin);
/** Lateral view of the hip. */
const side = (margin = 2) => cam("right-lateral", [GMIN, QF], margin);

// ============================================================================ Discover

const DISCOVER: StepDef[] = [
  // ---------------------------------------------------------------- A. Bones and landmarks
  {
    id: "d-bones-tour",
    unit: "A. Bones and landmarks",
    title: "Ball and socket",
    required: true,
    objectiveIds: ["o1"],
    body: [
      "The hip joint links the femur to the hip bone: the head of the femur fits into the acetabulum, the cup on the side of the pelvis. Every view shows the right side.",
    ],
    deepDives: [{ structureId: FEM, sections: ["landmarks", "articulations"] }],
    visual: scene([SKIN, ...BONES, SAC], cam("anterior", BONES), { opacity: { [SKIN]: 0.15 } }),
    activity: {
      template: "guided_camera_step",
      completion: "confirm",
      prompt: "Visit each camera stop, then confirm you can find the bony features.",
      confirmLabel: "I can find them",
      stops: [
        {
          id: "front",
          title: "From the front",
          text: "The head of the femur sits in the acetabulum (the hip bone is shown faint so you can see it); the neck angles down and out to the shaft. The greater trochanter juts out laterally.",
          scene: {
            show: [...BONES, SAC],
            opacity: { [HIP]: 0.45 },
            labels: "guided",
            guidedLabels: [
              { id: FEM, landmark: "headOfFemur" },
              { id: FEM, landmark: "greaterTrochanter" },
              { id: HIP },
            ],
            camera: front(1.6),
          },
        },
        {
          id: "back",
          title: "From behind",
          text: "Behind, the greater and lesser trochanters are joined by the intertrochanteric crest. The lesser trochanter projects backwards and medially; the ischial tuberosity lies below and medial to the joint.",
          scene: {
            show: [...BONES, SAC],
            labels: "guided",
            guidedLabels: [
              { id: FEM, landmark: "greaterTrochanter" },
              { id: FEM, landmark: "lesserTrochanter" },
              { id: HIP, landmark: "ischialTuberosity" },
            ],
            camera: back(1.6),
          },
        },
        {
          id: "side",
          title: "From the side",
          text: "From the side, the greater trochanter is the most lateral bony point of the hip — easy to feel a hand's breadth below the iliac crest.",
          scene: {
            show: [...BONES, SAC],
            labels: "guided",
            guidedLabels: [
              { id: FEM, landmark: "greaterTrochanter" },
              { id: HIP, landmark: "iliacCrest" },
            ],
            camera: side(1.6),
          },
        },
      ],
    },
    tags: tags(["landmarks", "surfaces"], ["skeletal"]),
    sourceIds: SRC,
  },
  {
    id: "d-bones-angle",
    unit: "A. Bones and landmarks",
    title: "Check: the angle of the neck",
    required: true,
    objectiveIds: ["o1"],
    visual: scene([...BONES], front(1.6), {
      opacity: { [HIP]: 0.45 },
      guidedLabels: [
        { id: FEM, landmark: "headOfFemur" },
        { id: FEM, landmark: "greaterTrochanter" },
      ],
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "In an adult, at roughly what angle does the neck of the femur meet the shaft?",
      options: [
        { id: "125", text: "About 125°" },
        {
          id: "90",
          text: "About 90°",
          feedback: "A right angle would be a marked coxa vara; the normal neck is much more open.",
        },
        {
          id: "170",
          text: "About 170°",
          feedback: "That would make the neck almost continuous with the shaft (coxa valga).",
        },
      ],
      correct: "125",
      explanation:
        "The angle of inclination is about 125° in adults (wider in children). It carries the shaft away from the pelvis, giving the abductors leverage — and puts a bending load on the neck.",
    },
    tags: tags(["surfaces", "functional-significance"], ["skeletal"]),
    sourceIds: SRC,
  },
  {
    id: "d-bones-rotate",
    unit: "A. Bones and landmarks",
    title: "Turn to the side",
    required: true,
    objectiveIds: ["o1"],
    visual: bare([...BONES, SAC, GMED, TFL], front(1.6)),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt: "Rotate until you are looking at the lateral side of the right hip.",
      target: "right-lateral",
      toleranceDeg: 30,
      targetDescription: "the lateral side of the right hip",
      hints: ["Lateral is away from the midline.", "Turn a quarter of the way round."],
      explanation:
        "From the lateral side the greater trochanter faces you, with gluteus medius fanning above it.",
    },
    tags: tags(["orientation"], ["skeletal"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- B. Articular surfaces
  {
    id: "d-surf-reveal",
    unit: "B. Articular surfaces",
    title: "A deep socket",
    required: true,
    objectiveIds: ["o2"],
    body: [
      "The hip trades range for stability: the socket is deep and the head fits closely. Cartilage, labrum and ligaments are not modelled in 3D, so the section shows them.",
    ],
    visual: scene(BONES, front(1.6), { opacity: { [HIP]: 0.35 } }),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the parts of the joint.",
      layers: [
        {
          id: "fit",
          label: "Head in socket",
          text: "With the hip bone made faint you can see how much of the femoral head — about two-thirds of a sphere — sits inside the acetabulum.",
          visual: scene(BONES, front(1.6), {
            opacity: { [HIP]: 0.35 },
            guidedLabels: [{ id: FEM, landmark: "headOfFemur" }],
          }),
        },
        {
          id: "lunate",
          label: "Lunate surface and fossa",
          text: "Only a horseshoe-shaped rim of the acetabulum — the lunate surface — is covered in cartilage and bears weight. The centre, the acetabular fossa, holds a fat pad and the ligament of the head.",
          visual: diagram("hip-section", true, ["lunate-surface", "acetabular-fossa"]),
        },
        {
          id: "labrum",
          label: "Acetabular labrum",
          text: "A fibrocartilage ring, the labrum, deepens the socket and grips the head. Below, the transverse acetabular ligament completes it across the acetabular notch.",
          visual: diagram("hip-section", true, ["labrum"]),
        },
        {
          id: "head-ligament",
          label: "Ligament of the head",
          text: "A weak intracapsular ligament runs from a pit on the head (the fovea) to the acetabular notch. It contributes little to stability but carries a small artery.",
          visual: diagram("hip-section", true, ["ligament-of-head"]),
        },
      ],
    },
    tags: tags(["joint-anatomy", "surfaces"], ["skeletal", "connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-surf-region",
    unit: "B. Articular surfaces",
    title: "Find the labrum",
    required: true,
    objectiveIds: ["o2"],
    visual: diagram("hip-section", false),
    activity: {
      template: "identify_image_region",
      completion: "correct-or-solution",
      prompt:
        "In this section through the right hip, select the structure that deepens the socket at its rim.",
      diagramId: "hip-section",
      target: "labrum",
      wrongFeedback: {
        "lunate-surface": "That is the lunate surface, the cartilage-covered part of the socket.",
        "acetabular-fossa": "That is the acetabular fossa, the non-articular centre of the socket.",
        capsule: "That is the fibrous capsule, attached beyond the rim.",
        "ligament-of-head": "That is the ligament of the head of the femur.",
        "femoral-head": "That is the head of the femur.",
      },
      hints: ["Look at the edge of the socket.", "It is a triangular ring in section."],
      explanation:
        "The acetabular labrum is a fibrocartilaginous rim, triangular in section, that deepens the acetabulum.",
    },
    tags: tags(["joint-anatomy", "alternative-representations"], ["connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-surf-check",
    unit: "B. Articular surfaces",
    title: "Check: what bears weight",
    required: true,
    objectiveIds: ["o2"],
    visual: diagram("hip-section", true, ["lunate-surface"]),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Which part of the acetabulum articulates with the head of the femur?",
      options: [
        { id: "lunate", text: "The horseshoe-shaped lunate surface" },
        {
          id: "fossa",
          text: "The acetabular fossa in its centre",
          feedback: "The fossa is non-articular: it holds fat and the ligament of the head.",
        },
        {
          id: "notch",
          text: "The acetabular notch",
          feedback: "The notch is a gap in the rim, bridged by the transverse acetabular ligament.",
        },
      ],
      correct: "lunate",
      explanation: "Only the lunate surface is covered by articular cartilage.",
    },
    tags: tags(["joint-anatomy"], ["skeletal"]),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- C. Capsule and ligaments
  {
    id: "d-lig-reveal",
    unit: "C. Capsule and ligaments",
    title: "Three spiralling ligaments",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("hip-ligaments-anterior", true),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the capsule and each ligament.",
      layers: [
        {
          id: "capsule",
          label: "The capsule",
          text: "The strong fibrous capsule attaches around the acetabulum and, on the femur, to the intertrochanteric line in front — but behind, only about halfway along the neck.",
          visual: diagram("hip-ligaments-posterior", true, ["capsule"]),
        },
        {
          id: "iliofemoral",
          label: "Iliofemoral ligament",
          text: "In front, the iliofemoral ligament runs from the anterior inferior iliac spine to the intertrochanteric line, shaped like an inverted Y. It is the strongest ligament in the body and stops the hip extending too far.",
          visual: diagram("hip-ligaments-anterior", true, ["iliofemoral-ligament"]),
        },
        {
          id: "pubofemoral",
          label: "Pubofemoral ligament",
          text: "Below and medially, the pubofemoral ligament runs from the superior pubic ramus to the lower capsule. It limits abduction (and extension).",
          visual: diagram("hip-ligaments-anterior", true, ["pubofemoral-ligament"]),
        },
        {
          id: "ischiofemoral",
          label: "Ischiofemoral ligament",
          text: "Behind, the ischiofemoral ligament spirals from the ischium up and laterally to the neck. It limits medial rotation and extension.",
          visual: diagram("hip-ligaments-posterior", true, ["ischiofemoral-ligament"]),
        },
        {
          id: "screw",
          label: "Tight in extension",
          text: "All three ligaments spiral the same way, so extending the hip winds them tight and pulls the head into the socket. Flexion unwinds them — the hip is least stable when flexed and adducted.",
          visual: diagram("hip-ligaments-anterior", true, [
            "iliofemoral-ligament",
            "pubofemoral-ligament",
          ]),
        },
      ],
    },
    tags: tags(["joint-anatomy", "ligaments"], ["connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-lig-match",
    unit: "C. Capsule and ligaments",
    title: "Match the ligaments",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("hip-ligaments-anterior", false),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each ligament with what it does.",
      prompts: [
        { id: "iliofemoral", text: "Iliofemoral ligament" },
        { id: "pubofemoral", text: "Pubofemoral ligament" },
        { id: "ischiofemoral", text: "Ischiofemoral ligament" },
        { id: "head", text: "Ligament of the head of the femur" },
      ],
      options: [
        { id: "extension", text: "Strongest; prevents over-extension" },
        { id: "abduction", text: "Limits abduction" },
        { id: "medial-rotation", text: "Behind the joint; limits medial rotation" },
        { id: "artery", text: "Weak; carries a small artery to the head" },
        { id: "flexion", text: "Prevents flexion beyond 90°" },
      ],
      answer: {
        iliofemoral: "extension",
        pubofemoral: "abduction",
        ischiofemoral: "medial-rotation",
        head: "artery",
      },
      explanation:
        "Iliofemoral: strongest, limits extension. Pubofemoral: limits abduction. Ischiofemoral: posterior, limits medial rotation. Ligament of the head: carries a small artery. Flexion is limited mostly by soft tissue — the thigh meeting the abdomen.",
    },
    tags: tags(["ligaments", "joint-anatomy"], ["connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-lig-check",
    unit: "C. Capsule and ligaments",
    title: "Check: standing still",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("hip-ligaments-anterior", true, ["iliofemoral-ligament"]),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Why can you stand upright with very little muscle work at the hip?",
      options: [
        {
          id: "ligament",
          text: "Body weight tends to extend the hip, and the taut iliofemoral ligament resists it",
        },
        {
          id: "gmax",
          text: "Gluteus maximus contracts continuously",
          feedback: "Gluteus maximus is nearly silent in relaxed standing.",
        },
        {
          id: "labrum",
          text: "The labrum locks the head in place",
          feedback: "The labrum deepens the socket, but it does not hold you upright.",
        },
      ],
      correct: "ligament",
      explanation:
        "In standing the line of body weight passes just behind the hip axis, rolling the pelvis backwards; the iliofemoral ligament checks it passively.",
    },
    tags: tags(["ligaments", "functional-significance"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- D. Movements
  {
    id: "d-move-reveal",
    unit: "D. Movements and muscles",
    title: "Who moves the hip?",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([...BONES, ILI, PSO, RF, SAR, PEC], front()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the main muscles for each movement.",
      layers: [
        {
          id: "flexion",
          label: "Flexion: iliopsoas (femoral nerve, lumbar plexus)",
          text: "Iliopsoas — iliacus and psoas major — is the main flexor, inserting on the lesser trochanter. Rectus femoris, sartorius, pectineus and tensor fasciae latae help.",
          visual: scene([...BONES, ILI, PSO, RF, SAR, PEC], front(), {
            highlight: [...hl("primary", ILI, PSO), ...hl("secondary", RF, SAR)],
            guidedLabels: labels(PSO, RF),
          }),
        },
        {
          id: "extension",
          label: "Extension: gluteus maximus (inferior gluteal nerve)",
          text: "Gluteus maximus is the powerful extensor used to rise, climb and run; the hamstrings extend the hip in walking.",
          visual: scene([...BONES, GMAX, ST, BFL], back(), {
            highlight: [...hl("primary", GMAX), ...hl("secondary", ST, BFL)],
            guidedLabels: labels(GMAX, ST),
          }),
        },
        {
          id: "abduction",
          label:
            "Abduction and medial rotation: gluteus medius and minimus (superior gluteal nerve)",
          text: "Gluteus medius and minimus, with tensor fasciae latae, abduct the hip and hold the pelvis level when you stand on one leg; their anterior fibres medially rotate.",
          visual: scene([...BONES, GMED, GMIN, TFL], side(), {
            highlight: hl("primary", GMED, TFL),
            guidedLabels: labels(GMED, TFL),
          }),
        },
        {
          id: "adduction",
          label: "Adduction: the adductors (obturator nerve)",
          text: "Adductor longus, brevis and magnus, gracilis and pectineus adduct the thigh.",
          visual: scene([...BONES, PEC, AL, AB, AM], front(), {
            highlight: hl("primary", AL, AB, AM, PEC),
            guidedLabels: labels(AL, AM),
          }),
        },
        {
          id: "rotation",
          label: "Lateral rotation: the short rotators",
          text: "Piriformis, the gemelli, obturator internus, quadratus femoris and obturator externus laterally rotate the hip and press the head into its socket.",
          visual: scene([...BONES, ...ROTATORS, OE], back(), {
            highlight: hl("primary", ...ROTATORS, OE),
            guidedLabels: labels(PIRI, QF),
          }),
        },
      ],
    },
    tags: tags(["muscle-actions", "innervation"], ["muscular", "nervous"]),
    sourceIds: SRC,
  },
  {
    id: "d-move-identify",
    unit: "D. Movements and muscles",
    title: "Find the main extensor",
    required: true,
    objectiveIds: ["o4"],
    visual: bare([...BONES, SAC, GMAX, GMED, ST, BFL], cam("posterior", [GMAX], 1.5)),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "Select the most powerful extensor of the hip — the one you use to climb a steep step.",
      target: GMAX,
      candidates: [GMAX, GMED, ST, BFL],
      wrongFeedback: {
        [GMED]: "That is gluteus medius, an abductor.",
        [ST]: "Semitendinosus extends the hip in walking, but it is not the most powerful extensor.",
        [BFL]:
          "The long head of biceps extends the hip in walking, but it is not the most powerful extensor.",
      },
      hints: ["It forms most of the buttock."],
      explanation:
        "Gluteus maximus — the strongest hip extensor, recruited when you rise, climb or run.",
    },
    tags: tags(["muscle-actions", "identification"]),
    sourceIds: SRC,
  },
  {
    id: "d-move-sort",
    unit: "D. Movements and muscles",
    title: "Sort by movement",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([...BONES, ILI, PSO, GMED, AL, QF, GMAX], front(), { labels: "selected" }),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each muscle by its main action at the hip.",
      categories: [
        { id: "flexion", label: "Flexion" },
        { id: "extension", label: "Extension" },
        { id: "abduction", label: "Abduction" },
        { id: "adduction", label: "Adduction" },
        { id: "lateral-rotation", label: "Lateral rotation" },
      ],
      items: [
        { id: "iliopsoas", text: "Iliopsoas" },
        { id: "gmax", text: "Gluteus maximus" },
        { id: "gmed", text: "Gluteus medius" },
        { id: "al", text: "Adductor longus" },
        { id: "qf", text: "Quadratus femoris" },
        { id: "rf", text: "Rectus femoris" },
      ],
      answer: {
        iliopsoas: "flexion",
        gmax: "extension",
        gmed: "abduction",
        al: "adduction",
        qf: "lateral-rotation",
        rf: "flexion",
      },
      itemFeedback: {
        rf: "Rectus femoris crosses the hip from the anterior inferior iliac spine, so it flexes the hip as well as extending the knee.",
      },
      explanation:
        "Flexion: iliopsoas, rectus femoris. Extension: gluteus maximus. Abduction: gluteus medius. Adduction: adductor longus. Lateral rotation: quadratus femoris.",
    },
    tags: tags(["muscle-actions"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- E. Blood supply
  {
    id: "d-blood-reveal",
    unit: "E. Blood supply of the head",
    title: "Feeding the femoral head",
    required: true,
    objectiveIds: ["o5"],
    deepDives: [{ structureId: "medley:deep-femoral-artery", sections: ["origin", "branches"] }],
    visual: diagram("hip-section", true),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each source of blood to the head of the femur.",
      layers: [
        {
          id: "retinacular",
          label: "Retinacular arteries (main supply)",
          text: "Small retinacular arteries climb along the neck, under the reflected capsule, to enter the head at the edge of its cartilage. In adults they are the main supply.",
          visual: diagram("hip-section", true, ["retinacular-arteries"]),
        },
        {
          id: "mcfa",
          label: "From the medial circumflex femoral artery",
          text: "Most retinacular arteries come from the medial circumflex femoral artery, a branch of the deep femoral artery that winds behind the neck. Neither artery is modelled in 3D.",
          visual: diagram("hip-section", true, [
            "medial-circumflex-femoral-artery",
            "retinacular-arteries",
          ]),
        },
        {
          id: "lcfa",
          label: "Lateral circumflex femoral artery",
          text: "The lateral circumflex femoral artery passes laterally in front of the neck and contributes a smaller share.",
          visual: scene([...BONES, FA, LCFA, MCFV], front(1.8), {
            opacity: { [HIP]: 0.5 },
            highlight: hl("primary", LCFA),
            guidedLabels: labels(LCFA, FA),
          }),
        },
        {
          id: "ligament",
          label: "Artery of the ligament of the head",
          text: "A small branch of the obturator artery runs in the ligament of the head. It matters in children but supplies little of the adult head.",
          visual: diagram("hip-section", true, ["ligament-of-head"]),
        },
      ],
    },
    tags: tags(["arterial-supply"], ["arterial"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-blood-region",
    unit: "E. Blood supply of the head",
    title: "Find the main supply",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("hip-section", false),
    activity: {
      template: "identify_image_region",
      completion: "correct-or-solution",
      prompt: "Select the vessels that carry most of the blood to the adult femoral head.",
      diagramId: "hip-section",
      target: "retinacular-arteries",
      wrongFeedback: {
        "medial-circumflex-femoral-artery":
          "That is their parent artery, the medial circumflex femoral. Select the vessels that reach the head.",
        "ligament-of-head": "The artery in this ligament supplies only a little of the adult head.",
        capsule: "That is the capsule; the vessels run beneath its reflection on the neck.",
      },
      hints: ["They run along the neck towards the head.", "They lie under the capsule."],
      explanation:
        "The retinacular arteries run up the neck beneath the reflected capsule to enter the head.",
    },
    tags: tags(["arterial-supply", "alternative-representations"], ["arterial"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-blood-check",
    unit: "E. Blood supply of the head",
    title: "Check: why fractures matter",
    required: true,
    objectiveIds: ["o5", "o7"],
    visual: diagram("hip-section", true, ["retinacular-arteries"]),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "A fracture across the neck, inside the capsule, is displaced. Why might the femoral head die?",
      options: [
        {
          id: "retinacular",
          text: "The retinacular arteries running along the neck are torn",
        },
        {
          id: "nerve",
          text: "The femoral nerve is cut",
          feedback: "Bone survival depends on blood supply, not on the nerve.",
        },
        {
          id: "ligament",
          text: "The ligament of the head is the head's only blood supply, and it tears",
          feedback: "The ligament's artery supplies only a small part of the adult head.",
        },
      ],
      correct: "retinacular",
      explanation:
        "The retinacular arteries hug the neck, so a displaced intracapsular fracture can tear them, leading to avascular necrosis of the head.",
    },
    tags: tags(["arterial-supply", "clinical"], ["arterial", "skeletal"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- F. Relations and nerves
  {
    id: "d-rel-reveal",
    unit: "F. Relations and nerves",
    title: "What surrounds the joint",
    required: true,
    objectiveIds: ["o6"],
    visual: scene([...BONES, ILI, PSO, PEC, FA, FV, FN], front()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the joint's relations on each side.",
      layers: [
        {
          id: "anterior",
          label: "In front",
          text: "Psoas major and iliacus pass in front of the joint to the lesser trochanter, with pectineus medially. On them lie the femoral nerve, artery and vein.",
          visual: scene([...BONES, ILI, PSO, PEC, FA, FV, FN], front(), {
            highlight: hl("primary", PSO, ILI),
            guidedLabels: labels(PSO, FA, FN),
          }),
        },
        {
          id: "posterior",
          label: "Behind",
          text: "Behind, the short lateral rotators cover the joint, and the sciatic nerve lies directly on them.",
          visual: scene([...BONES, ...ROTATORS, SCN], back(), {
            highlight: hl("primary", SCN),
            guidedLabels: labels(SCN, QF, PIRI),
          }),
        },
        {
          id: "superior",
          label: "Above",
          text: "Above, gluteus minimus lies on the capsule (with the reflected head of rectus femoris).",
          visual: scene([...BONES, GMIN, PIRI], side(), {
            highlight: hl("primary", GMIN),
            guidedLabels: labels(GMIN),
          }),
        },
        {
          id: "inferior",
          label: "Below",
          text: "Below, obturator externus passes under the neck from the obturator membrane, with the obturator nerve nearby.",
          visual: scene([...BONES, OE, ON], front(), {
            highlight: hl("primary", OE),
            guidedLabels: labels(OE, ON),
          }),
        },
      ],
    },
    tags: tags(["relationships"], ["muscular", "nervous", "arterial"]),
    sourceIds: SRC,
  },
  {
    id: "d-rel-sort",
    unit: "F. Relations and nerves",
    title: "Sort the relations",
    required: true,
    objectiveIds: ["o6"],
    visual: scene([...BONES, PSO, GMIN, OE, QF, SCN, FA], front(), { labels: "selected" }),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each structure by where it lies relative to the hip joint.",
      categories: [
        { id: "anterior", label: "In front" },
        { id: "posterior", label: "Behind" },
        { id: "superior", label: "Above" },
        { id: "inferior", label: "Below" },
      ],
      items: [
        { id: "psoas", text: "Psoas major tendon" },
        { id: "fa", text: "Femoral artery" },
        { id: "sciatic", text: "Sciatic nerve" },
        { id: "qf", text: "Quadratus femoris" },
        { id: "gmin", text: "Gluteus minimus" },
        { id: "oe", text: "Obturator externus" },
      ],
      answer: {
        psoas: "anterior",
        fa: "anterior",
        sciatic: "posterior",
        qf: "posterior",
        gmin: "superior",
        oe: "inferior",
      },
      explanation:
        "In front: psoas and the femoral vessels. Behind: the short rotators and the sciatic nerve. Above: gluteus minimus. Below: obturator externus.",
    },
    tags: tags(["relationships"]),
    sourceIds: SRC,
  },
  {
    id: "d-hilton",
    unit: "F. Relations and nerves",
    title: "Check: pain in the wrong place",
    required: true,
    objectiveIds: ["o6", "o7"],
    significance:
      "Nerves that supply the muscles moving a joint also supply the joint itself (Hilton's law). The hip is supplied by the femoral and obturator nerves, the nerve to quadratus femoris and the superior gluteal nerve.",
    visual: scene([...BONES, FN, ON, NQF], front(), { guidedLabels: labels(FN, ON) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Why can disease of the hip be felt as pain in the knee?",
      options: [
        {
          id: "shared",
          text: "The same nerves (especially the obturator and femoral) supply both joints",
        },
        {
          id: "blood",
          text: "The hip and knee share their blood supply",
          feedback: "Referred pain follows nerves, not arteries.",
        },
        {
          id: "muscle",
          text: "Hip muscles pull on the knee",
          feedback: "The pain is referred along shared nerves, not caused by muscles pulling.",
        },
      ],
      correct: "shared",
      explanation:
        "Branches of the obturator and femoral nerves supply both hip and knee, so the brain can misplace pain from the hip to the knee — especially in children.",
    },
    tags: tags(["innervation", "clinical"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Interact

const INTERACT: StepDef[] = [
  {
    id: "i-unlabel-psoas",
    title: "Name the highlighted muscle (1)",
    required: true,
    objectiveIds: ["o4", "o6"],
    visual: bare([...BONES, ILI, PSO, PEC, RF], front(), { highlight: hl("primary", PSO) }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: PSO,
      accepted: ["psoas major", "psoas", "psoas major muscle"],
      wrongFeedback: {
        iliopsoas: "Iliopsoas is the combined muscle. Name this part of it.",
        iliacus: "Iliacus fills the iliac fossa, lateral to this muscle.",
        pectineus: "Pectineus lies lower and medial, on the pubis.",
      },
      hints: [
        "It arises from the lumbar vertebrae.",
        "It joins iliacus to reach the lesser trochanter.",
      ],
      explanation: "Psoas major — with iliacus, the main flexor of the hip.",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-unlabel-oe",
    title: "Name the highlighted muscle (2)",
    required: true,
    objectiveIds: ["o6"],
    visual: bare([...BONES, OE, ILI, PSO], front(), { highlight: hl("primary", OE) }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: OE,
      accepted: ["obturator externus", "obturator externus muscle", "external obturator"],
      wrongFeedback: {
        "obturator internus":
          "Obturator internus is inside the pelvis; this one covers the OUTER surface of the obturator membrane.",
        pectineus: "Pectineus has been removed; this muscle lies deep to it.",
      },
      hints: ["It covers the obturator foramen from outside.", "It passes below the femoral neck."],
      explanation: "Obturator externus — below the joint, a lateral rotator.",
    },
    tags: tags(["identification", "relationships"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-label-posterior",
    title: "Label the back of the joint",
    required: true,
    objectiveIds: ["o6"],
    visual: bare([...BONES, GMIN, ...ROTATORS, SCN], back()),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered marker its name. One label in the bank is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: SCN },
        { id: "m2", ref: GMIN },
        { id: "m3", ref: QF },
        { id: "m4", ref: PIRI },
      ],
      labels: [
        { id: "sciatic", text: "Sciatic nerve" },
        { id: "gmin", text: "Gluteus minimus" },
        { id: "qf", text: "Quadratus femoris" },
        { id: "piriformis", text: "Piriformis" },
        { id: "oe", text: "Obturator externus" },
      ],
      answer: { m1: "sciatic", m2: "gmin", m3: "qf", m4: "piriformis" },
      hints: [
        "The nerve lies on the rotators.",
        "The highest rotator fills the greater sciatic foramen.",
      ],
      explanation:
        "Gluteus minimus (2) above the joint; piriformis (4) and quadratus femoris (3) among the rotators behind it, with the sciatic nerve (1) on them. Obturator externus is below the neck, out of sight.",
    },
    tags: tags(["relationships", "identification"], ["muscular", "nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-assemble-abductors",
    title: "Rebuild the abductors",
    required: true,
    objectiveIds: ["o4"],
    body: ["Selecting a muscle shows it in place. Deselect it to remove it again."],
    visual: scene([...BONES, SAC], side(), { labels: "selected" }),
    activity: {
      template: "assemble_scene",
      completion: "correct-or-solution",
      prompt:
        "Select every muscle that abducts the hip and holds the pelvis level in single-leg stance.",
      candidates: [GMED, GMIN, TFL, AL, QF, ILI, ST],
      required: [GMED, GMIN, TFL],
      itemFeedback: {
        [GMED]: "Gluteus medius belongs: the main abductor.",
        [GMIN]: "Gluteus minimus belongs: it lies under medius and acts with it.",
        [TFL]: "Tensor fasciae latae belongs: it abducts through the iliotibial tract.",
        [AL]: "Adductor longus does not belong: it does the opposite.",
        [QF]: "Quadratus femoris does not belong: it is a lateral rotator.",
        [ILI]: "Iliacus does not belong: it flexes the hip.",
        [ST]: "Semitendinosus does not belong: it extends the hip and flexes the knee.",
      },
      hints: ["There are three.", "They share one nerve, the superior gluteal."],
      explanation:
        "Gluteus medius, gluteus minimus and tensor fasciae latae — all supplied by the superior gluteal nerve.",
    },
    tags: tags(["muscle-actions", "reconstruction"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-order-supply",
    title: "Trace the head's blood supply",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("hip-section", false),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt:
        "Order the arteries that carry most blood to the femoral head, from the main artery onwards.",
      items: [
        { id: "femoral", text: "Femoral artery" },
        { id: "deep", text: "Deep femoral artery" },
        { id: "mcfa", text: "Medial circumflex femoral artery" },
        { id: "retinacular", text: "Retinacular arteries along the neck" },
      ],
      initialOrder: ["retinacular", "femoral", "mcfa", "deep"],
      correctOrder: ["femoral", "deep", "mcfa", "retinacular"],
      startLabel: "Source",
      endLabel: "Femoral head",
      hints: ["The circumflex arteries usually come from the deep femoral artery."],
      explanation:
        "Femoral → deep femoral → medial circumflex femoral → retinacular arteries → head. (The medial circumflex can arise directly from the femoral artery.)",
    },
    tags: tags(["arterial-supply"], ["arterial"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "i-categorize-capsule",
    title: "Front or back of the capsule?",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("hip-ligaments-posterior", false),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each feature: is it on the front or the back of the hip joint?",
      categories: [
        { id: "front", label: "Front" },
        { id: "back", label: "Back" },
      ],
      items: [
        { id: "iliofemoral", text: "Iliofemoral ligament" },
        { id: "pubofemoral", text: "Pubofemoral ligament" },
        { id: "ischiofemoral", text: "Ischiofemoral ligament" },
        { id: "line", text: "Capsule attached to the intertrochanteric line" },
        { id: "half", text: "Capsule attached halfway along the neck" },
      ],
      answer: {
        iliofemoral: "front",
        pubofemoral: "front",
        ischiofemoral: "back",
        line: "front",
        half: "back",
      },
      itemFeedback: {
        half: "Behind, the capsule leaves the lateral part of the neck uncovered.",
        pubofemoral: "The pubofemoral ligament lies in front and below.",
      },
      explanation:
        "Front: iliofemoral and pubofemoral ligaments; capsule to the intertrochanteric line. Back: ischiofemoral ligament; capsule only halfway along the neck.",
    },
    tags: tags(["ligaments", "joint-anatomy"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "i-orient-posterior",
    title: "Rotate to the back",
    required: true,
    objectiveIds: ["o1", "o6"],
    visual: bare([...BONES, SAC, ...ROTATORS, SCN], front()),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt: "Rotate until you are looking at the back of the right hip joint.",
      target: "posterior",
      toleranceDeg: 30,
      targetDescription: "the posterior aspect of the right hip",
      hints: ["Turn the model half-way round."],
      explanation: "From behind, the short rotators and the sciatic nerve cover the joint.",
    },
    tags: tags(["orientation"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-identify-posterior",
    title: "Find quadratus femoris",
    required: true,
    objectiveIds: ["o6"],
    visual: bare([...BONES, SAC, GMIN, ...ROTATORS, SCN], back()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "From behind, select the flat, four-sided lateral rotator at the lower edge of the group.",
      target: QF,
      candidates: [QF, PIRI, GMIN, SCN],
      wrongFeedback: {
        [PIRI]: "That is piriformis, the highest rotator.",
        [GMIN]: "That is gluteus minimus, above the joint.",
        [SCN]: "That is the sciatic nerve lying on the rotators.",
        [GEMS]: "That is a gemellus, a thin rotator above quadratus femoris.",
        [GEMI]: "That is a gemellus, a thin rotator above quadratus femoris.",
        [OI]: "That is obturator internus, between the gemelli.",
      },
      hints: ["Its name means 'square'."],
      explanation:
        "Quadratus femoris runs from the ischial tuberosity to the intertrochanteric crest.",
    },
    tags: tags(["identification-multiple-views"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-match-movements",
    title: "Match movements and nerves",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([...BONES, ILI, PSO, GMAX, GMED, AL], front(), { labels: "selected" }),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each movement with the nerve that supplies its main muscle.",
      prompts: [
        { id: "flexion", text: "Flexion (iliacus)" },
        { id: "extension", text: "Extension (gluteus maximus)" },
        { id: "abduction", text: "Abduction (gluteus medius)" },
        { id: "adduction", text: "Adduction (adductor longus)" },
      ],
      options: [
        { id: "femoral", text: "Femoral nerve" },
        { id: "inferior", text: "Inferior gluteal nerve" },
        { id: "superior", text: "Superior gluteal nerve" },
        { id: "obturator", text: "Obturator nerve" },
        { id: "sciatic", text: "Sciatic nerve" },
      ],
      answer: {
        flexion: "femoral",
        extension: "inferior",
        abduction: "superior",
        adduction: "obturator",
      },
      explanation:
        "Iliacus: femoral. Gluteus maximus: inferior gluteal. Gluteus medius: superior gluteal. Adductor longus: obturator. The sciatic nerve supplies the hamstrings.",
    },
    tags: tags(["innervation", "muscle-actions"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-label-ligaments",
    title: "Label the front of the joint",
    required: true,
    objectiveIds: ["o1", "o3"],
    visual: diagram("hip-ligaments-anterior", false),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered point its name. One label in the bank is not used.",
      surface: { kind: "diagram", diagramId: "hip-ligaments-anterior" },
      anchors: [
        { id: "p1", ref: "pubofemoral" },
        { id: "p2", ref: "greater-trochanter" },
        { id: "p3", ref: "iliofemoral" },
        { id: "p4", ref: "aiis" },
      ],
      labels: [
        { id: "iliofemoral", text: "Iliofemoral ligament" },
        { id: "pubofemoral", text: "Pubofemoral ligament" },
        { id: "gt", text: "Greater trochanter" },
        { id: "aiis", text: "Anterior inferior iliac spine" },
        { id: "ischiofemoral", text: "Ischiofemoral ligament" },
      ],
      answer: { p1: "pubofemoral", p2: "gt", p3: "iliofemoral", p4: "aiis" },
      hints: [
        "Lateral is on the left in this anterior view.",
        "One ligament in the bank lies behind the joint.",
      ],
      explanation:
        "The iliofemoral ligament (3) runs from the AIIS (4) to the intertrochanteric line; the pubofemoral (1) lies below and medially; the greater trochanter (2) is lateral. The ischiofemoral ligament is behind the joint.",
    },
    tags: tags(
      ["ligaments", "landmarks", "alternative-representations"],
      ["connective", "skeletal"],
      "intermediate",
    ),
    sourceIds: SRC_DIAGRAM,
  },
];

// ============================================================================ Apply

const APPLY: StepDef[] = [
  {
    id: "a-fracture-case",
    title: "Case: a fall at home",
    required: true,
    objectiveIds: ["o4", "o5", "o7"],
    significance:
      "Anatomy only: why a neck-of-femur fracture looks the way it does and why its position matters. It is not diagnostic or management training.",
    visual: {
      kind: "diagram",
      diagramId: "hip-section",
      labels: false,
      revealAfter: ["fracture-line"],
    },
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind this presentation.",
      case: {
        title: "A fall at home",
        context:
          "An 81-year-old woman tripped and fell onto her right side. She cannot stand and has pain in the groin.",
        findings: [
          "The right leg is shortened",
          "The right foot points outwards (lateral rotation)",
          "An X-ray shows a displaced fracture just below the femoral head, inside the capsule",
        ],
      },
      questions: [
        {
          id: "vessels",
          template: "identify_image_region",
          completion: "correct-or-solution",
          prompt: "Select the vessels most at risk from this fracture.",
          diagramId: "hip-section",
          target: "retinacular-arteries",
          wrongFeedback: {
            "medial-circumflex-femoral-artery":
              "Its parent artery lies outside the capsule; the branches on the neck are the ones torn.",
            "ligament-of-head": "That artery is small in adults and not at the fracture.",
          },
          explanation: "The retinacular arteries run along the neck, right across the fracture.",
        },
        {
          id: "rotation",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why is the limb laterally rotated?",
          options: [
            {
              id: "muscles",
              text: "Iliopsoas (on the lesser trochanter) and the short rotators pull the freed shaft into lateral rotation",
            },
            {
              id: "ligament",
              text: "The iliofemoral ligament has torn",
              feedback: "The ligament is usually intact; the deformity comes from muscle pull.",
            },
            {
              id: "nerve",
              text: "The sciatic nerve has been injured",
              feedback: "Nerve injury would cause weakness, not this fixed position.",
            },
          ],
          correct: "muscles",
          explanation:
            "Once the neck breaks, nothing holds the shaft in neutral: iliopsoas and the lateral rotators rotate it outwards and the muscles crossing the joint pull it up, shortening the limb.",
        },
        {
          id: "complication",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Which complication follows from the vessels you identified?",
          options: [
            { id: "avn", text: "Avascular necrosis of the femoral head" },
            {
              id: "foot-drop",
              text: "Foot drop",
              feedback: "That is a nerve complication (sciatic or common fibular), not vascular.",
            },
            {
              id: "hernia",
              text: "A femoral hernia",
              feedback:
                "A femoral hernia passes through the femoral canal, unrelated to the fracture.",
            },
          ],
          correct: "avn",
          explanation:
            "Without its retinacular supply the head may die — one reason displaced intracapsular fractures are often treated by replacing the head.",
        },
        {
          id: "extracapsular",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt:
            "A fracture through the trochanters, outside the capsule, threatens the head's blood supply…",
          options: [
            {
              id: "less",
              text: "Less — the retinacular arteries are left intact on the neck",
            },
            {
              id: "more",
              text: "More — it is further from the head",
              feedback: "Distance helps: the vessels on the neck survive.",
            },
            {
              id: "same",
              text: "Equally — all hip fractures tear the same arteries",
              feedback: "Where the fracture lies relative to the capsule makes the difference.",
            },
          ],
          correct: "less",
          explanation:
            "Extracapsular (intertrochanteric) fractures leave the retinacular arteries on the neck intact, so the head usually survives.",
        },
      ],
      explanation:
        "The capsule and the vessels on the neck are the anatomical keys to hip fractures.",
    },
    tags: tags(["clinical", "arterial-supply"], ["arterial", "skeletal"], "advanced"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "a-dislocation-case",
    title: "Case: a dashboard injury",
    required: true,
    objectiveIds: ["o3", "o6", "o7"],
    significance:
      "Anatomy only: why the hip dislocates backwards when flexed and what lies in the way. It is not diagnostic or management training.",
    visual: bare([...BONES, SAC, ...ROTATORS, SCN, NQF], back()),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind this presentation.",
      case: {
        title: "A dashboard injury",
        context:
          "In a head-on crash, a 24-year-old's flexed right knee was driven into the dashboard.",
        findings: [
          "The right hip is held flexed, adducted and medially rotated",
          "The right leg looks shorter",
          "He cannot dorsiflex his right foot",
        ],
      },
      questions: [
        {
          id: "position",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why does a hip that is flexed and adducted dislocate backwards?",
          options: [
            {
              id: "unwound",
              text: "Flexion unwinds the ligaments, and adduction points the head at the thinner back of the socket",
            },
            {
              id: "labrum",
              text: "The labrum is absent behind the joint",
              feedback: "The labrum runs all round the rim.",
            },
            {
              id: "iliofemoral",
              text: "The iliofemoral ligament pushes the head backwards",
              feedback:
                "The ligament is in front and resists extension; it does not push the head out.",
            },
          ],
          correct: "unwound",
          explanation:
            "Flexed, the spiral ligaments are slack; adducted, the head rests against the posterior rim. A force along the femur then drives it out backwards.",
        },
        {
          id: "nerve",
          template: "identify_3d",
          completion: "correct-or-solution",
          prompt: "Select the nerve the displaced head can stretch.",
          target: SCN,
          candidates: [SCN, NQF, QF, PIRI],
          wrongFeedback: {
            [NQF]:
              "The nerve to quadratus femoris lies deep to the rotators; the larger nerve on their surface is the usual casualty.",
            [QF]: "That is quadratus femoris, a muscle.",
            [PIRI]: "That is piriformis, a muscle.",
          },
          explanation: "The sciatic nerve lies directly behind the joint on the short rotators.",
        },
        {
          id: "intact",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt:
            "Which ligament usually stays intact and helps hold the limb in its typical position?",
          options: [
            { id: "iliofemoral", text: "Iliofemoral ligament" },
            {
              id: "head",
              text: "Ligament of the head of the femur",
              feedback: "This weak ligament usually tears in a dislocation.",
            },
            {
              id: "ischiofemoral",
              text: "Ischiofemoral ligament",
              feedback:
                "The posterior capsule and its ligament are torn as the head escapes backwards.",
            },
          ],
          correct: "iliofemoral",
          explanation:
            "The strong anterior iliofemoral ligament usually survives and, with the muscles, holds the limb flexed, adducted and medially rotated.",
        },
      ],
      explanation: "Ligament orientation and the sciatic nerve's position explain this injury.",
    },
    tags: tags(["clinical", "ligaments", "relationships"], ["connective", "nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "a-referred",
    title: "A limp and a sore knee",
    required: true,
    objectiveIds: ["o6", "o7"],
    visual: scene([...BONES, ON, FN], front(), { guidedLabels: labels(ON, FN) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "A 12-year-old limps and complains of pain in his right knee. The knee looks and feels normal, but moving his right hip is painful. What is the most useful anatomical conclusion?",
      options: [
        {
          id: "examine-hip",
          text: "The problem may be in the hip: its nerves also supply the knee, so the hip must be examined",
        },
        {
          id: "knee",
          text: "The pain must come from the knee, because that is where he feels it",
          feedback: "Pain from the hip is often felt in the knee because they share nerve supply.",
        },
        {
          id: "muscle",
          text: "It must be a muscle strain in the thigh",
          feedback: "Painful hip movement points to the joint itself.",
        },
      ],
      correct: "examine-hip",
      explanation:
        "The obturator and femoral nerves supply both joints. Hip disorders in children (for example a slipped upper femoral epiphysis) classically present with knee pain.",
    },
    tags: tags(["clinical", "innervation"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-anterior-relation",
    title: "In front of the capsule",
    required: true,
    objectiveIds: ["o6"],
    body: ["Look at the front of the joint. Rotate to see what lies directly on the capsule."],
    visual: bare([...BONES, ILI, PSO, PEC, RF, SAR], front()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "Select the muscle whose tendon passes directly in front of the hip joint, separated from the capsule by a bursa.",
      target: PSO,
      candidates: [PSO, PEC, RF, SAR],
      wrongFeedback: {
        [PEC]: "Pectineus lies medial to the joint, on the pubis.",
        [RF]: "Rectus femoris arises above the joint from the AIIS and runs down lateral to this tendon.",
        [SAR]: "Sartorius lies superficially, further lateral.",
        [ILI]: "Iliacus joins the tendon laterally; select the muscle forming its medial part.",
      },
      hints: ["It comes from the lumbar spine.", "It inserts on the lesser trochanter."],
      explanation:
        "The psoas tendon crosses directly in front of the capsule over the iliopectineal bursa — a bursa that sometimes communicates with the joint.",
    },
    tags: tags(["relationships", "identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-variation",
    title: "Anatomical variation",
    required: true,
    objectiveIds: ["o1"],
    visual: scene([FEM], cam("superior", [FEM], 0.85), {
      guidedLabels: [{ id: FEM, landmark: "greaterTrochanter" }],
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "Seen from above, the femoral neck points forwards relative to the knee by about 10–15° (anteversion). In some people the angle is much larger. What might you notice?",
      options: [
        { id: "in-toe", text: "They tend to walk with their toes pointing inwards" },
        {
          id: "nothing",
          text: "Nothing — the angle is the same in everyone",
          feedback: "Femoral anteversion varies widely between people.",
        },
        {
          id: "short",
          text: "The leg is always shorter",
          feedback: "Anteversion is a twist of the femur, not a change in its length.",
        },
      ],
      correct: "in-toe",
      explanation:
        "With greater anteversion the femoral head sits best in its socket when the limb is medially rotated, so the feet tend to point inwards — common in young children and usually reducing with growth.",
    },
    tags: tags(["variation", "surfaces"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Test Yourself

const TEST: StepDef[] = [
  {
    id: "t-psoas",
    title: "Psoas major in 3D",
    neutralTitle: testTitle(1, "Muscles"),
    concept: "Movements and muscles",
    reviewStepId: "d-move-reveal",
    required: true,
    objectiveIds: ["o4"],
    visual: bare([...BONES, ILI, PSO, PEC, RF, SAR], front()),
    activity: {
      template: "identify_3d",
      completion: "submitted",
      prompt: "Select the muscle that arises from the lumbar spine and flexes the hip.",
      target: PSO,
      candidates: [PSO, PEC, RF, SAR],
      explanation: "Psoas major, joining iliacus as iliopsoas on the lesser trochanter.",
    },
    tags: tags(["muscle-actions"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-name-gmed",
    title: "Name gluteus medius",
    neutralTitle: testTitle(2, "Muscles"),
    concept: "Movements and muscles",
    reviewStepId: "d-move-reveal",
    required: true,
    objectiveIds: ["o4"],
    visual: bare([...BONES, GMED, GMIN, TFL], side(), { highlight: hl("primary", GMED) }),
    activity: {
      template: "unlabel_3d",
      completion: "submitted",
      prompt: "Type the name of the highlighted muscle.",
      target: GMED,
      accepted: ["gluteus medius", "gluteus medius muscle", "glutaeus medius"],
      explanation: "Gluteus medius, the main abductor.",
    },
    tags: tags(["muscle-actions"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-ligaments",
    title: "Ligament functions",
    neutralTitle: testTitle(3, "Ligaments"),
    concept: "Capsule and ligaments",
    reviewStepId: "d-lig-reveal",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("hip-ligaments-anterior", false),
    activity: {
      template: "match_pairs",
      completion: "submitted",
      prompt: "Match each ligament with the movement it chiefly limits.",
      prompts: [
        { id: "iliofemoral", text: "Iliofemoral" },
        { id: "pubofemoral", text: "Pubofemoral" },
        { id: "ischiofemoral", text: "Ischiofemoral" },
      ],
      options: [
        { id: "extension", text: "Extension" },
        { id: "abduction", text: "Abduction" },
        { id: "medial-rotation", text: "Medial rotation" },
        { id: "flexion", text: "Flexion" },
      ],
      answer: {
        iliofemoral: "extension",
        pubofemoral: "abduction",
        ischiofemoral: "medial-rotation",
      },
      explanation:
        "Iliofemoral: extension. Pubofemoral: abduction. Ischiofemoral: medial rotation. Flexion is limited by soft tissue.",
    },
    tags: tags(["ligaments"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-ischiofemoral",
    title: "Ischiofemoral ligament",
    neutralTitle: testTitle(4, "Ligaments"),
    concept: "Capsule and ligaments",
    reviewStepId: "d-lig-reveal",
    required: true,
    objectiveIds: ["o3"],
    visual: diagram("hip-ligaments-posterior", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the ischiofemoral ligament.",
      diagramId: "hip-ligaments-posterior",
      target: "ischiofemoral-ligament",
      explanation: "It spirals from the ischium, behind the acetabulum, to the neck.",
    },
    tags: tags(["ligaments"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-actions",
    title: "Actions at the hip",
    neutralTitle: testTitle(5, "Movements"),
    concept: "Movements and muscles",
    reviewStepId: "d-move-sort",
    required: true,
    objectiveIds: ["o4"],
    visual: bare([...BONES, GMAX, GMED], cam("posterior", [GMAX], 1.5)),
    activity: {
      template: "categorize_items",
      completion: "submitted",
      prompt: "Sort each muscle by its main action at the hip.",
      categories: [
        { id: "flexion", label: "Flexion" },
        { id: "extension", label: "Extension" },
        { id: "abduction", label: "Abduction" },
        { id: "lateral-rotation", label: "Lateral rotation" },
      ],
      items: [
        { id: "piriformis", text: "Piriformis" },
        { id: "sartorius", text: "Sartorius" },
        { id: "gmin", text: "Gluteus minimus" },
        { id: "gmax", text: "Gluteus maximus" },
        { id: "psoas", text: "Psoas major" },
      ],
      answer: {
        piriformis: "lateral-rotation",
        sartorius: "flexion",
        gmin: "abduction",
        gmax: "extension",
        psoas: "flexion",
      },
      explanation:
        "Flexion: psoas, sartorius. Extension: gluteus maximus. Abduction: gluteus minimus. Lateral rotation: piriformis.",
    },
    tags: tags(["muscle-actions"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-ligament-head",
    title: "Ligament of the head",
    neutralTitle: testTitle(6, "Joint structure"),
    concept: "Articular surfaces",
    reviewStepId: "d-surf-reveal",
    required: true,
    objectiveIds: ["o2"],
    visual: diagram("hip-section", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the ligament of the head of the femur.",
      diagramId: "hip-section",
      target: "ligament-of-head",
      explanation: "It runs from the fovea on the head to the acetabular notch and fossa.",
    },
    tags: tags(["joint-anatomy"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-supply",
    title: "Main supply of the head",
    neutralTitle: testTitle(7, "Blood supply"),
    concept: "Blood supply of the head",
    reviewStepId: "d-blood-reveal",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("hip-section", false),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "Which artery supplies most of the blood to the adult femoral head?",
      options: [
        { id: "mcfa", text: "Medial circumflex femoral artery, through retinacular branches" },
        { id: "obturator", text: "Obturator artery, through the ligament of the head" },
        { id: "nutrient", text: "Nutrient artery of the femoral shaft" },
        { id: "superior-gluteal", text: "Superior gluteal artery" },
      ],
      correct: "mcfa",
      explanation:
        "The medial circumflex femoral artery's retinacular branches; the obturator contribution is small in adults.",
    },
    tags: tags(["arterial-supply"], ["arterial"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-dislocation",
    title: "Posterior dislocation",
    neutralTitle: testTitle(8, "Clinical anatomy"),
    concept: "Hip dislocation",
    reviewStepId: "a-dislocation-case",
    required: true,
    objectiveIds: ["o6", "o7"],
    visual: bare([...BONES, SAC], back(1.6)),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "After a posterior hip dislocation, which nerve is most at risk, and why?",
      options: [
        { id: "sciatic", text: "The sciatic nerve — it lies directly behind the joint" },
        { id: "femoral", text: "The femoral nerve — it lies directly behind the joint" },
        { id: "obturator", text: "The obturator nerve — it lies directly behind the joint" },
        { id: "sgn", text: "The superior gluteal nerve — it lies below the joint" },
      ],
      correct: "sciatic",
      explanation: "The sciatic nerve lies on the short rotators directly behind the joint.",
    },
    tags: tags(["clinical", "relationships"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-label-posterior",
    title: "Label the back of the joint",
    neutralTitle: testTitle(9, "Relations"),
    concept: "Relations of the joint",
    reviewStepId: "d-rel-reveal",
    required: true,
    objectiveIds: ["o6"],
    visual: bare([...BONES, GMIN, ...ROTATORS, SCN], back()),
    activity: {
      template: "label_anchors",
      completion: "submitted",
      prompt: "Give each numbered marker its name. One label is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: PIRI },
        { id: "m2", ref: SCN },
        { id: "m3", ref: GMIN },
        { id: "m4", ref: QF },
      ],
      labels: [
        { id: "piriformis", text: "Piriformis" },
        { id: "sciatic", text: "Sciatic nerve" },
        { id: "gmin", text: "Gluteus minimus" },
        { id: "qf", text: "Quadratus femoris" },
        { id: "psoas", text: "Psoas major" },
      ],
      answer: { m1: "piriformis", m2: "sciatic", m3: "gmin", m4: "qf" },
      explanation:
        "1 piriformis, 2 sciatic nerve, 3 gluteus minimus, 4 quadratus femoris. Psoas lies in front of the joint.",
    },
    tags: tags(["relationships", "identification"], ["muscular", "nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-nerves",
    title: "Nerves of the hip joint",
    neutralTitle: testTitle(10, "Innervation"),
    concept: "Relations and nerves",
    reviewStepId: "d-hilton",
    required: true,
    objectiveIds: ["o6", "o7"],
    visual: bare([...BONES], front(1.6)),
    activity: {
      template: "multi_choice",
      completion: "submitted",
      prompt: "Which nerves supply the hip joint? Select all that apply.",
      options: [
        { id: "femoral", text: "Femoral nerve" },
        { id: "obturator", text: "Obturator nerve" },
        { id: "nqf", text: "Nerve to quadratus femoris" },
        { id: "sgn", text: "Superior gluteal nerve" },
        { id: "pudendal", text: "Pudendal nerve" },
        { id: "saphenous", text: "Saphenous nerve" },
      ],
      correct: ["femoral", "obturator", "nqf", "sgn"],
      explanation:
        "The femoral, obturator and superior gluteal nerves and the nerve to quadratus femoris — the nerves of the muscles that move the joint.",
    },
    tags: tags(["innervation"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-lesser-trochanter",
    title: "Lesser trochanter",
    neutralTitle: testTitle(11, "Landmarks"),
    concept: "Bones and landmarks",
    reviewStepId: "d-bones-tour",
    required: true,
    objectiveIds: ["o1"],
    visual: bare(BONES, back(1.6)),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "Which muscle inserts on the lesser trochanter?",
      options: [
        { id: "iliopsoas", text: "Iliopsoas" },
        { id: "gmed", text: "Gluteus medius" },
        { id: "piriformis", text: "Piriformis" },
        { id: "qf", text: "Quadratus femoris" },
      ],
      correct: "iliopsoas",
      explanation:
        "Iliopsoas inserts on the lesser trochanter; gluteus medius and piriformis on the greater trochanter; quadratus femoris on the intertrochanteric crest.",
    },
    tags: tags(["landmarks", "muscle-attachments"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ module

export const HIP_JOINT_MODULE: ModuleDef = {
  id: "hip-joint",
  title: "Hip joint",
  description:
    "Ball and socket: the bony features, labrum and ligaments, the muscles that move the hip, the precarious blood supply of the femoral head, and the joint's relations.",
  status: "published",
  version: "1.0.0",
  stepIdMigrations: {},
  difficulty: "intermediate",
  side: "right",
  estimatedMinutes: 50,
  preparation:
    "The gluteal region and femoral triangle modules introduce most muscles around the joint.",
  objectives: [
    {
      id: "o1",
      text: "Identify the bony features of the hip: acetabulum, head and neck, greater and lesser trochanters.",
    },
    {
      id: "o2",
      text: "Describe the articular surfaces and what deepens the socket: lunate surface, labrum and the ligament of the head.",
    },
    {
      id: "o3",
      text: "Describe the capsule and its three ligaments, and how they limit movement.",
    },
    {
      id: "o4",
      text: "Group the muscles that produce each movement at the hip, with their nerves.",
    },
    {
      id: "o5",
      text: "Explain the blood supply of the femoral head and why it matters in fractures.",
    },
    { id: "o6", text: "Describe what lies in front of, behind, above and below the joint." },
    {
      id: "o7",
      text: "Apply the anatomy to neck-of-femur fracture, posterior dislocation and referred knee pain.",
    },
  ],
  stages: [
    { key: "discover", summary: "Six guided units, from bones to relations.", steps: DISCOVER },
    {
      key: "interact",
      summary: "Name, label, rebuild, order and sort — with less help.",
      steps: INTERACT,
    },
    { key: "apply", summary: "Two injuries, referred pain and variation.", steps: APPLY },
    { key: "test", summary: "Eleven retrieval items. Nothing is scored or stored.", steps: TEST },
  ],
  coverage: {
    orientation: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-bones-tour", "d-bones-rotate", "i-orient-posterior"],
    },
    terminology: {
      status: "covered",
      objectiveIds: ["o1", "o2"],
      stepIds: ["d-bones-tour", "d-surf-reveal"],
    },
    landmarks: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-bones-tour", "i-label-ligaments", "t-lesser-trochanter"],
    },
    surfaces: {
      status: "covered",
      objectiveIds: ["o1", "o2"],
      stepIds: ["d-bones-angle", "d-surf-reveal", "d-surf-check"],
    },
    boundaries: {
      status: "not-applicable",
      reason: "A joint rather than a space; its relations are taught instead.",
    },
    compartments: {
      status: "not-applicable",
      reason: "Not a compartmental region.",
    },
    "identification-multiple-views": {
      status: "covered",
      objectiveIds: ["o1", "o6"],
      stepIds: ["d-bones-tour", "i-identify-posterior", "a-anterior-relation"],
    },
    relationships: {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-rel-reveal", "d-rel-sort", "i-label-posterior"],
    },
    "nerve-courses": {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-rel-reveal", "d-hilton"],
      note: "Nerve relations of the joint; full courses are taught in the regional modules.",
    },
    "vessel-courses": {
      status: "covered",
      objectiveIds: ["o5"],
      stepIds: ["d-blood-reveal", "i-order-supply"],
    },
    "muscle-attachments": {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-move-reveal", "t-lesser-trochanter"],
    },
    "muscle-actions": {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-move-reveal", "d-move-sort", "i-assemble-abductors"],
    },
    innervation: {
      status: "covered",
      objectiveIds: ["o4", "o6"],
      stepIds: ["d-move-reveal", "i-match-movements", "d-hilton", "t-nerves"],
    },
    "arterial-supply": {
      status: "covered",
      objectiveIds: ["o5"],
      stepIds: ["d-blood-reveal", "d-blood-region", "t-supply"],
      note: "The medial circumflex femoral and deep femoral arteries are not modelled; taught with a schematic.",
    },
    "venous-drainage": {
      status: "not-applicable",
      reason: "Venous drainage of the joint follows its arteries and is not taught separately.",
    },
    "lymphatic-drainage": {
      status: "not-applicable",
      reason: "Not a learning objective for the joint at this level.",
    },
    "joint-anatomy": {
      status: "covered",
      objectiveIds: ["o2", "o3"],
      stepIds: ["d-surf-reveal", "d-lig-reveal", "d-lig-match", "i-categorize-capsule"],
    },
    "functional-significance": {
      status: "covered",
      objectiveIds: ["o3", "o4"],
      stepIds: ["d-lig-check", "d-bones-angle", "i-assemble-abductors"],
    },
    "clinical-significance": {
      status: "covered",
      objectiveIds: ["o7"],
      stepIds: ["a-fracture-case", "a-dislocation-case", "a-referred", "t-dislocation"],
    },
    "independent-retrieval": {
      status: "covered",
      objectiveIds: ["o1", "o2", "o3", "o4", "o5", "o6", "o7"],
      stepIds: TEST.map((t) => t.id),
    },
    "alternative-representations": {
      status: "covered",
      objectiveIds: ["o2", "o3", "o5"],
      stepIds: ["d-surf-region", "d-blood-region", "i-label-ligaments", "t-ischiofemoral"],
    },
  },
  sceneStructures: [
    SKIN,
    HIP,
    FEM,
    SAC,
    ILI,
    PSO,
    PEC,
    RF,
    SAR,
    TFL,
    GMAX,
    GMED,
    GMIN,
    PIRI,
    GEMS,
    OI,
    GEMI,
    QF,
    OE,
    AL,
    AB,
    AM,
    ST,
    BFL,
    FA,
    FV,
    LCFA,
    MCFV,
    FN,
    ON,
    SCN,
    NQF,
  ],
  viewAnchors: HIP_JOINT_ANCHORS,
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
      "Check especially: ligament functions, the fracture-deformity explanation, the anteversion values and the list of nerves to the joint.",
    ],
  },
};
