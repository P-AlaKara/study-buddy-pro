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
import { ANKLE_FOOT_ANCHORS } from "./ankle-foot.anchors";

/**
 * Lower Limb → Ankle and foot (right side).
 *
 * Written for Medley from standard anatomical knowledge consistent with the cited references and
 * published ahead of expert review (see pathways/README.md → "Review status").
 *
 * 3D: BodyParts3D 4.0 + Z-Anatomy nerves. The bones, tendons, intrinsic muscles, the long plantar
 * ligament, the foot's arteries and the plantar nerves are modelled. Not modelled, and taught with
 * Medley schematics: the ankle ligaments (deltoid, anterior and posterior talofibular,
 * calcaneofibular), the retinacula, the spring ligament and the plantar aponeurosis.
 */

const TIB = "FMA24476";
const FIB = "FMA24479";
const TAL = "FMA9708";
const CALC = "FMA24496";
const NAV = "FMA24499";
const CUB = "FMA24527";
const MCUN = "FMA24518";
const ICUN = "FMA24519";
const LCUN = "FMA24520";
const MT1 = "FMA24502";
const MT2 = "FMA24503";
const MT3 = "FMA24504";
const MT4 = "FMA24505";
const MT5 = "FMA24506";
const SES = "FMA45096"; // sesamoid bones of the foot
const PHALANGES = [
  "FMA43252",
  "FMA32627",
  "FMA32618",
  "FMA32623",
  "FMA32628",
  "FMA32619",
  "FMA32624",
  "FMA32629",
  "FMA32620",
  "FMA32625",
  "FMA32630",
  "FMA32621",
  "FMA230984",
  "FMA32631",
];
const LPL = "FMA44248"; // long plantar ligament
const TA = "FMA22532";
const EHL = "FMA22533";
const EDL = "FMA22534";
const FT = "FMA22538";
const FL = "FMA22539";
const FB = "FMA22540";
const TP = "FMA51099";
const FDL = "FMA51071";
const FHL = "FMA22593";
const CT = "FMA51061";
const AH = "FMA37448"; // abductor hallucis
const FDB = "FMA37450"; // flexor digitorum brevis
const ADM = "FMA37451"; // abductor digiti minimi (foot)
const QP = "FMA37452"; // flexor accessorius (quadratus plantae)
const EHB = "FMA51141"; // extensor hallucis brevis
const TN = "medley:tibial-nerve";
const MPN = "medley:medial-plantar-nerve";
const LPN = "medley:lateral-plantar-nerve";
const DFN = "medley:deep-fibular-nerve";
const SURAL = "medley:sural-nerve";
const PTA = "FMA43895";
const DPA = "FMA43915";
const ARC = "FMA44594"; // arcuate artery
const MPA = "FMA43925";
const LPA = "FMA43926";
const PARCH = "FMA43942"; // plantar arch
const SSV = "FMA44333";

const TARSALS = [TAL, CALC, NAV, CUB, MCUN, ICUN, LCUN];
const METATARSALS = [MT1, MT2, MT3, MT4, MT5];
const FOOT = [...TARSALS, ...METATARSALS, ...PHALANGES, SES];
const ANKLE = [TIB, FIB, ...FOOT];
const MEDIAL_TENDONS = [TP, FDL, FHL];
const SOLE_L1 = [AH, FDB, ADM];
const SRC = ["moore-coa", "gray-anatomy", "bodyparts3d", "z-anatomy", "medley-pathway-notes"];
const SRC_DIAGRAM = ["moore-coa", "gray-anatomy", "medley-schematics", "medley-pathway-notes"];
const tags = tagger("lower-limb/ankle-foot");

/** Foot from above (leg structures hidden so they cannot cover the dorsum). */
const above = (margin = 1.1) => cam("superior", [CALC, MT1, MT5], margin);
/** Sole from below. */
const below = (margin = 1.1) => cam("inferior", [CALC, MT1, MT5], margin);
/** Medial side of the ankle and foot. */
const medial = (margin = 1.15) => cam("left-lateral", [CALC, MT1, TAL], margin);
/** The medial side of the hindfoot, closer in: the structures behind the medial malleolus. */
const hindfoot = () => cam("left-lateral", [TAL, CALC], 1.7);
/** Lateral side of the ankle and foot. */
const lateral = (margin = 1.15) => cam("right-lateral", [CALC, MT5, TAL], margin);
/** Front of the ankle (close in: only for scenes without the forefoot). */
const front = (margin = 1.6) => cam("anterior", [TAL, NAV], margin);
/**
 * Front of the ankle with the whole foot shown. The camera is perspective, so framing on the talus
 * puts it a few centimetres from the toes, which then fill the screen; framing the whole foot
 * keeps it in front of them.
 */
const frontFoot = (margin = 1.05) => cam("anterior", [TAL, CALC, MT1, MT5], margin);

// ============================================================================ Discover

const DISCOVER: StepDef[] = [
  // ---------------------------------------------------------------- A. Bones and terms
  {
    id: "d-orient-tour",
    unit: "A. Bones and orientation",
    title: "The skeleton of the foot",
    required: true,
    objectiveIds: ["o1"],
    body: [
      "Seven tarsal bones, five metatarsals and fourteen phalanges. The upper surface of the foot is the dorsum; the lower is the sole (plantar surface). Every view shows the right foot.",
    ],
    visual: scene(FOOT, above()),
    activity: {
      template: "guided_camera_step",
      completion: "confirm",
      prompt: "Visit each camera stop, then confirm you can find the bones.",
      confirmLabel: "I can find them",
      stops: [
        {
          id: "above",
          title: "From above",
          text: "The talus sits on top of the calcaneus at the back. In front: the navicular (medial) and cuboid (lateral), then three cuneiforms, the metatarsals and the toes.",
          scene: {
            show: FOOT,
            labels: "guided",
            guidedLabels: labels(TAL, NAV, CUB, MCUN, MT1),
            camera: above(),
          },
        },
        {
          id: "medial",
          title: "From the medial side",
          text: "On the medial side, the medial malleolus overhangs the talus and the tuberosity of the navicular stands out in front of it.",
          scene: {
            show: ANKLE,
            labels: "guided",
            guidedLabels: [
              { id: TIB, landmark: "medialMalleolus" },
              { id: NAV, landmark: "navicularTuberosity" },
            ],
            camera: medial(),
          },
        },
        {
          id: "lateral",
          title: "From the lateral side",
          text: "Laterally, the lateral malleolus reaches lower than the medial, and the tuberosity of the fifth metatarsal marks the middle of the lateral border.",
          scene: {
            show: ANKLE,
            labels: "guided",
            guidedLabels: [
              { id: FIB, landmark: "lateralMalleolus" },
              { id: MT5, landmark: "baseOfFifthMetatarsal" },
              { id: CUB },
            ],
            camera: lateral(),
          },
        },
      ],
    },
    tags: tags(["orientation", "landmarks", "surfaces"], ["skeletal"]),
    sourceIds: SRC,
  },
  {
    id: "d-orient-identify",
    unit: "A. Bones and orientation",
    title: "Find the talus",
    required: true,
    objectiveIds: ["o1"],
    visual: bare(FOOT, above()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "Select the bone that links the leg to the foot — it carries the tibia on its upper surface.",
      target: TAL,
      candidates: [TAL, CALC, NAV, CUB],
      wrongFeedback: {
        [CALC]: "That is the calcaneus, the heel bone below and behind the talus.",
        [NAV]: "That is the navicular, in front of the talus on the medial side.",
        [CUB]: "That is the cuboid, on the lateral side.",
      },
      hints: [
        "It sits on top of the heel bone.",
        "Its rounded head points forwards to the navicular.",
      ],
      explanation: "The talus transmits the body's weight from the tibia to the rest of the foot.",
    },
    tags: tags(["identification", "surfaces"], ["skeletal"]),
    sourceIds: SRC,
  },
  {
    id: "d-orient-terms",
    unit: "A. Bones and orientation",
    title: "Words for foot movements",
    required: true,
    objectiveIds: ["o1"],
    visual: scene(ANKLE, frontFoot(), { labels: "selected" }),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each movement with its description.",
      prompts: [
        { id: "dorsiflexion", text: "Dorsiflexion" },
        { id: "plantarflexion", text: "Plantarflexion" },
        { id: "inversion", text: "Inversion" },
        { id: "eversion", text: "Eversion" },
      ],
      options: [
        { id: "up", text: "Lifting the top of the foot towards the shin" },
        { id: "down", text: "Pointing the foot downwards" },
        { id: "in", text: "Turning the sole to face medially" },
        { id: "out", text: "Turning the sole to face laterally" },
        { id: "spread", text: "Spreading the toes apart" },
      ],
      answer: { dorsiflexion: "up", plantarflexion: "down", inversion: "in", eversion: "out" },
      explanation:
        "Dorsiflexion and plantarflexion happen mainly at the ankle joint; inversion and eversion at the joints below the talus.",
    },
    tags: tags(["terminology"], ["skeletal"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- B. Ankle joint
  {
    id: "d-ankle-reveal",
    unit: "B. The ankle joint",
    title: "A mortise and a wedge",
    required: true,
    objectiveIds: ["o2"],
    visual: scene([TIB, FIB, TAL, CALC], front()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the parts of the ankle joint.",
      layers: [
        {
          id: "mortise",
          label: "The mortise",
          text: "The lower ends of the tibia and fibula, with the two malleoli, form a box-like socket — the mortise — gripping the top of the talus.",
          visual: scene([TIB, FIB, TAL, CALC], front(), {
            highlight: hl("secondary", TIB, FIB),
            guidedLabels: [
              { id: TIB, landmark: "medialMalleolus" },
              { id: FIB, landmark: "lateralMalleolus" },
              { id: TAL },
            ],
          }),
        },
        {
          id: "wedge",
          label: "A wedge-shaped talus",
          text: "The trochlea of the talus is wider in front than behind. In dorsiflexion the wide part fills the mortise and the joint is stable; in plantarflexion the narrow part rocks — so most sprains happen with the foot pointed down.",
          // Tibia and fibula hidden: seen from above, their shafts would sit between camera and talus.
          visual: scene([TAL, CALC], cam("superior", [TAL], 2.2), {
            highlight: hl("primary", TAL),
            guidedLabels: labels(TAL),
          }),
        },
        {
          id: "medial",
          label: "Medial (deltoid) ligament",
          text: "A strong, fan-shaped ligament spreads from the medial malleolus to the navicular, talus and calcaneus. It rarely tears alone — the malleolus may break first.",
          visual: diagram("ankle-medial", true, ["deltoid-ligament"]),
        },
        {
          id: "lateral",
          label: "Lateral ligaments",
          text: "Three separate bands run from the lateral malleolus: the anterior talofibular (to the talus, in front), the calcaneofibular (down to the calcaneus) and the posterior talofibular (behind). They are weaker than the deltoid ligament.",
          visual: diagram("ankle-lateral", true, [
            "anterior-talofibular",
            "calcaneofibular",
            "posterior-talofibular",
          ]),
        },
      ],
    },
    tags: tags(["joint-anatomy", "ligaments"], ["skeletal", "connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-ankle-region",
    unit: "B. The ankle joint",
    title: "Find the anterior talofibular ligament",
    required: true,
    objectiveIds: ["o2"],
    visual: diagram("ankle-lateral", false),
    activity: {
      template: "identify_image_region",
      completion: "correct-or-solution",
      prompt: "On the lateral side of the ankle, select the anterior talofibular ligament.",
      diagramId: "ankle-lateral",
      target: "anterior-talofibular",
      wrongFeedback: {
        calcaneofibular: "That is the calcaneofibular ligament, running down to the calcaneus.",
        "posterior-talofibular": "That is the posterior talofibular ligament, behind.",
        "fibularis-tendons": "Those are the fibularis tendons behind the malleolus.",
      },
      hints: ["Anterior is on the right in this lateral view.", "It runs forwards to the talus."],
      explanation:
        "The anterior talofibular ligament runs forwards from the lateral malleolus to the neck of the talus.",
    },
    tags: tags(["ligaments", "alternative-representations"], ["connective"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-ankle-check",
    unit: "B. The ankle joint",
    title: "Check: when is the ankle stable?",
    required: true,
    objectiveIds: ["o2"],
    visual: scene([TAL, CALC], cam("superior", [TAL], 2.2), {
      guidedLabels: labels(TAL),
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "In which position is the ankle joint most stable, and why?",
      options: [
        {
          id: "dorsiflexion",
          text: "Dorsiflexion — the wide front of the talus fills the mortise",
        },
        {
          id: "plantarflexion",
          text: "Plantarflexion — the ligaments are tightest",
          feedback: "In plantarflexion the narrow back of the talus sits loosely in the mortise.",
        },
        {
          id: "neutral",
          text: "It is equally stable in every position",
          feedback: "The talus is wedge-shaped, so the fit changes with position.",
        },
      ],
      correct: "dorsiflexion",
      explanation:
        "The trochlea is wider anteriorly. Dorsiflexion wedges it into the mortise; plantarflexion leaves room to wobble.",
    },
    tags: tags(["joint-anatomy", "functional-significance"], ["skeletal"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- C. Inversion and eversion
  {
    id: "d-sub-reveal",
    unit: "C. Inversion and eversion",
    title: "The joints below the talus",
    required: true,
    objectiveIds: ["o3"],
    visual: scene(FOOT, medial()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the joints and muscles for inversion and eversion.",
      layers: [
        {
          id: "subtalar",
          label: "Subtalar joint",
          text: "Between the talus and the calcaneus. Inversion and eversion happen here and at the transverse tarsal joint, not at the ankle joint.",
          visual: scene(FOOT, lateral(), {
            highlight: hl("secondary", TAL, CALC),
            guidedLabels: labels(TAL, CALC),
          }),
        },
        {
          id: "transverse",
          label: "Transverse tarsal joint",
          text: "An S-shaped line across the foot: talus with navicular medially, calcaneus with cuboid laterally.",
          visual: scene(FOOT, above(), {
            highlight: hl("secondary", NAV, CUB),
            guidedLabels: labels(NAV, CUB, TAL),
          }),
        },
        {
          id: "inverters",
          label: "Inverters: tibialis anterior and posterior",
          text: "Tibialis anterior (to the medial cuneiform and first metatarsal) and tibialis posterior (mainly to the navicular tuberosity) both pull up the medial border.",
          visual: scene([TIB, FIB, ...FOOT, TA, TP], hindfoot(), {
            highlight: hl("primary", TA, TP),
            guidedLabels: labels(TA, TP),
          }),
        },
        {
          id: "everters",
          label: "Everters: the fibularis muscles",
          text: "Fibularis longus (across the sole to the medial cuneiform and first metatarsal), fibularis brevis (to the tuberosity of the fifth metatarsal) and fibularis tertius pull up the lateral border.",
          visual: scene([TIB, FIB, ...FOOT, FL, FB, FT], lateral(), {
            highlight: hl("primary", FL, FB, FT),
            guidedLabels: labels(FL, FB),
          }),
        },
      ],
    },
    tags: tags(["joint-anatomy", "muscle-actions", "muscle-attachments"], ["skeletal", "muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-sub-sort",
    unit: "C. Inversion and eversion",
    title: "Inverter or everter?",
    required: true,
    objectiveIds: ["o3"],
    visual: scene([TIB, FIB, ...FOOT, TA, TP, FL, FB], frontFoot(), { labels: "selected" }),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each muscle by its action on the foot.",
      categories: [
        { id: "invert", label: "Inverts" },
        { id: "evert", label: "Everts" },
      ],
      items: [
        { id: "ta", text: "Tibialis anterior" },
        { id: "tp", text: "Tibialis posterior" },
        { id: "fl", text: "Fibularis longus" },
        { id: "fb", text: "Fibularis brevis" },
        { id: "ft", text: "Fibularis tertius" },
      ],
      answer: { ta: "invert", tp: "invert", fl: "evert", fb: "evert", ft: "evert" },
      itemFeedback: {
        ft: "Fibularis tertius is in the anterior compartment but, inserting on the fifth metatarsal, everts.",
      },
      explanation: "Inverters: the two tibialis muscles. Everters: the three fibularis muscles.",
    },
    tags: tags(["muscle-actions"], ["muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-sub-check",
    unit: "C. Inversion and eversion",
    title: "Check: where does it happen?",
    required: true,
    objectiveIds: ["o3"],
    visual: scene(FOOT, lateral(), { guidedLabels: labels(TAL, CALC) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Which joints allow the foot to invert and evert?",
      options: [
        { id: "subtalar", text: "The subtalar and transverse tarsal joints" },
        {
          id: "ankle",
          text: "The ankle (talocrural) joint",
          feedback: "The ankle joint is a hinge for dorsiflexion and plantarflexion.",
        },
        {
          id: "mtp",
          text: "The metatarsophalangeal joints",
          feedback: "Those move the toes.",
        },
      ],
      correct: "subtalar",
      explanation:
        "Inversion and eversion happen below the talus: at the subtalar joint and the transverse tarsal joint.",
    },
    tags: tags(["joint-anatomy"], ["skeletal"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- D. Around the malleoli
  {
    id: "d-mall-reveal",
    unit: "D. Around the malleoli",
    title: "Tendons that turn the corner",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([TIB, FIB, ...FOOT, ...MEDIAL_TENDONS, TN, PTA], medial()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal what passes behind each malleolus and in front of the ankle.",
      layers: [
        {
          id: "medial",
          label: "Behind the medial malleolus",
          text: "From front to back: tibialis posterior, flexor digitorum longus, the posterior tibial artery and veins, the tibial nerve and flexor hallucis longus.",
          visual: scene([TIB, FIB, ...FOOT, ...MEDIAL_TENDONS, TN, PTA], hindfoot(), {
            opacity: { [PTA]: 0.45, [FHL]: 0.45, [FDL]: 0.45 },
            highlight: hl("primary", ...MEDIAL_TENDONS, TN, PTA),
            // Four labels crowd this small region; the full order is taught on the schematic.
            guidedLabels: labels(TP, FDL, TN),
          }),
        },
        {
          id: "tunnel",
          label: "The tarsal tunnel",
          text: "The flexor retinaculum, from the medial malleolus to the calcaneus, roofs them over in the tarsal tunnel (retinaculum not modelled).",
          visual: diagram("ankle-medial", true, ["flexor-retinaculum"]),
        },
        {
          id: "lateral",
          label: "Behind the lateral malleolus",
          text: "Fibularis brevis (against the bone) and fibularis longus, held by the fibular retinacula. The sural nerve and small saphenous vein pass behind them, superficially.",
          visual: scene([TIB, FIB, ...FOOT, FL, FB, SURAL, SSV], lateral(), {
            highlight: hl("primary", FL, FB),
            guidedLabels: labels(FB, FL, SURAL),
          }),
        },
        {
          id: "front",
          label: "In front of the ankle",
          text: "From medial to lateral: tibialis anterior, extensor hallucis longus, the anterior tibial artery with the deep fibular nerve, extensor digitorum longus and fibularis tertius — held down by the extensor retinacula.",
          visual: scene([TIB, FIB, ...FOOT, TA, EHL, EDL], front(), {
            highlight: hl("primary", TA, EHL, EDL),
            guidedLabels: labels(TA, EDL),
          }),
        },
      ],
    },
    tags: tags(
      ["relationships", "nerve-courses", "vessel-courses"],
      ["muscular", "nervous", "arterial"],
    ),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-mall-order",
    unit: "D. Around the malleoli",
    title: "Order behind the medial malleolus",
    required: true,
    objectiveIds: ["o4"],
    visual: diagram("ankle-medial", false),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt: "Order the structures behind the medial malleolus from front (anterior) to back.",
      items: [
        { id: "tp", text: "Tibialis posterior" },
        { id: "fdl", text: "Flexor digitorum longus" },
        { id: "artery", text: "Posterior tibial artery" },
        { id: "nerve", text: "Tibial nerve" },
        { id: "fhl", text: "Flexor hallucis longus" },
      ],
      initialOrder: ["nerve", "fhl", "tp", "artery", "fdl"],
      correctOrder: ["tp", "fdl", "artery", "nerve", "fhl"],
      startLabel: "Anterior",
      endLabel: "Posterior",
      hints: ["'Tom, Dick, And Very Nervous Harry.'", "The vessels come before the nerve."],
      explanation:
        "Tibialis posterior, flexor Digitorum longus, Artery (and Veins), Nerve, flexor Hallucis longus.",
    },
    tags: tags(["relationships"], ["muscular", "nervous", "arterial"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-mall-identify",
    unit: "D. Around the malleoli",
    title: "Find the tibial nerve",
    required: true,
    objectiveIds: ["o4"],
    visual: bare([TIB, FIB, ...FOOT, ...MEDIAL_TENDONS, TN, PTA], hindfoot(), {
      opacity: { [PTA]: 0.45, [FHL]: 0.45, [FDL]: 0.45 },
    }),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Select the tibial nerve behind the medial malleolus.",
      target: TN,
      candidates: [TN, PTA, TP, FHL],
      wrongFeedback: {
        [PTA]: "That is the posterior tibial artery, just in front of the nerve.",
        [TP]: "That is tibialis posterior, right against the malleolus.",
        [FHL]: "That is flexor hallucis longus, the most posterior.",
        [FDL]: "That is flexor digitorum longus.",
      },
      hints: ["It lies between the artery and flexor hallucis longus."],
      explanation:
        "The tibial nerve lies behind the artery and in front of flexor hallucis longus, then divides into the plantar nerves.",
    },
    tags: tags(["nerve-courses", "identification"], ["nervous"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- E. Arches
  {
    id: "d-arch-reveal",
    unit: "E. Arches of the foot",
    title: "Arches and what holds them up",
    required: true,
    objectiveIds: ["o5"],
    visual: scene(FOOT, medial()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each arch and its supports.",
      layers: [
        {
          id: "medial",
          label: "Medial longitudinal arch",
          text: "The higher arch: calcaneus, talus, navicular, three cuneiforms and the first three metatarsals. The head of the talus is its keystone.",
          visual: scene(FOOT, medial(), {
            highlight: hl("primary", CALC, TAL, NAV, MCUN, MT1),
            guidedLabels: labels(TAL, MT1),
          }),
        },
        {
          id: "lateral",
          label: "Lateral longitudinal arch",
          text: "Low and flat, it rests on the ground: calcaneus, cuboid and the fourth and fifth metatarsals.",
          visual: scene(FOOT, lateral(), {
            highlight: hl("primary", CALC, CUB, MT4, MT5),
            guidedLabels: labels(CALC, MT5),
          }),
        },
        {
          id: "transverse",
          label: "Transverse arch",
          text: "Across the foot at the cuneiforms, cuboid and metatarsal bases, the foot is curved from side to side.",
          visual: scene(FOOT, cam("anterior", [CUB, MCUN], 2), {
            highlight: hl("primary", MCUN, ICUN, LCUN, CUB),
            guidedLabels: labels(MCUN, CUB),
          }),
        },
        {
          id: "ligaments",
          label: "Ligaments and aponeurosis",
          text: "Like a tie-beam, the plantar aponeurosis links heel and toes. The spring ligament supports the head of the talus; the long plantar ligament (modelled) spans the lateral side of the sole.",
          visual: diagram("foot-arch", true, [
            "plantar-aponeurosis",
            "spring-ligament",
            "long-plantar-ligament",
          ]),
        },
        {
          id: "muscles",
          label: "Tendons as slings",
          text: "Tibialis posterior beneath the head of the talus and fibularis longus crossing the sole form a sling under the arches; the intrinsic muscles help too.",
          visual: scene([...FOOT, LPL, TP, FL], below(), {
            highlight: [...hl("primary", TP, FL), ...hl("secondary", LPL)],
            guidedLabels: labels(TP, FL, LPL),
          }),
        },
      ],
    },
    tags: tags(
      ["functional-significance", "joint-anatomy"],
      ["skeletal", "connective", "muscular"],
    ),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-arch-sort",
    unit: "E. Arches of the foot",
    title: "Which arch?",
    required: true,
    objectiveIds: ["o5"],
    visual: scene(FOOT, above(), { labels: "selected" }),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each bone by the longitudinal arch it belongs to.",
      categories: [
        { id: "medial", label: "Medial arch" },
        { id: "lateral", label: "Lateral arch" },
        { id: "both", label: "Both" },
      ],
      items: [
        { id: "talus", text: "Talus" },
        { id: "navicular", text: "Navicular" },
        { id: "mt1", text: "First metatarsal" },
        { id: "cuboid", text: "Cuboid" },
        { id: "mt5", text: "Fifth metatarsal" },
        { id: "calcaneus", text: "Calcaneus" },
      ],
      answer: {
        talus: "medial",
        navicular: "medial",
        mt1: "medial",
        cuboid: "lateral",
        mt5: "lateral",
        calcaneus: "both",
      },
      itemFeedback: {
        calcaneus: "The calcaneus is the posterior pillar of both longitudinal arches.",
      },
      explanation:
        "Medial: calcaneus, talus, navicular, cuneiforms, metatarsals 1–3. Lateral: calcaneus, cuboid, metatarsals 4–5.",
    },
    tags: tags(["functional-significance"], ["skeletal"]),
    sourceIds: SRC,
  },
  {
    id: "d-arch-region",
    unit: "E. Arches of the foot",
    title: "Find the spring ligament",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("foot-arch", false),
    activity: {
      template: "identify_image_region",
      completion: "correct-or-solution",
      prompt: "Select the ligament that supports the head of the talus from below.",
      diagramId: "foot-arch",
      target: "spring-ligament",
      wrongFeedback: {
        "plantar-aponeurosis":
          "That is the plantar aponeurosis, more superficial, from heel to toes.",
        "long-plantar-ligament": "That is the long plantar ligament, further back and lateral.",
        "tibialis-posterior": "That is the tendon of tibialis posterior, which helps from below.",
      },
      hints: [
        "It runs from the calcaneus to the navicular.",
        "Its other name is the plantar calcaneonavicular ligament.",
      ],
      explanation:
        "The spring (plantar calcaneonavicular) ligament runs from the sustentaculum tali of the calcaneus to the navicular, cradling the head of the talus.",
    },
    tags: tags(["ligaments", "alternative-representations"], ["connective"]),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- F. Nerves, arteries and the sole
  {
    id: "d-nv-reveal",
    unit: "F. Nerves, arteries and the sole",
    title: "Supplying the foot",
    required: true,
    objectiveIds: ["o6"],
    visual: scene([...FOOT, DPA, ARC], above()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the arteries, nerves and first layer of the sole.",
      layers: [
        {
          id: "dorsalis",
          label: "Dorsalis pedis artery",
          text: "The continuation of the anterior tibial artery runs over the dorsum, gives the arcuate artery and dives between the first two metatarsals to join the plantar arch.",
          visual: scene([...FOOT, DPA, ARC], above(), {
            highlight: hl("primary", DPA, ARC),
            guidedLabels: labels(DPA, ARC),
          }),
        },
        {
          id: "plantar-arteries",
          label: "Plantar arteries",
          text: "Behind the medial malleolus the posterior tibial artery divides into medial and lateral plantar arteries. The lateral one curves across the sole as the plantar arch.",
          visual: scene([...FOOT, MPA, LPA, PARCH], below(), {
            highlight: hl("primary", MPA, LPA, PARCH),
            guidedLabels: labels(MPA, LPA, PARCH),
          }),
        },
        {
          id: "plantar-nerves",
          label: "Plantar nerves",
          text: "The tibial nerve divides into medial and lateral plantar nerves. The medial plantar nerve supplies abductor hallucis, flexor digitorum brevis, flexor hallucis brevis, the first lumbrical and the skin of the medial three and a half toes; the lateral plantar nerve supplies the rest.",
          visual: scene([...FOOT, MPN, LPN], below(), {
            highlight: hl("primary", MPN, LPN),
            guidedLabels: labels(MPN, LPN),
          }),
        },
        {
          id: "sole",
          label: "First layer of the sole",
          text: "The sole has four layers of small muscles. The first, under the plantar aponeurosis: abductor hallucis (medial), flexor digitorum brevis (centre) and abductor digiti minimi (lateral).",
          visual: scene([...FOOT, ...SOLE_L1], below(), {
            highlight: hl("primary", ...SOLE_L1),
            guidedLabels: labels(AH, FDB, ADM),
          }),
        },
        {
          id: "skin",
          label: "Skin of the dorsum",
          text: "On the dorsum: the superficial fibular nerve over most of it, the deep fibular nerve in the first web space, the sural nerve along the lateral border and the saphenous nerve medially.",
          visual: diagram("foot-territories", true),
        },
      ],
    },
    tags: tags(
      ["nerve-courses", "vessel-courses", "innervation"],
      ["nervous", "arterial", "muscular"],
    ),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-nv-identify",
    unit: "F. Nerves, arteries and the sole",
    title: "Find the lateral plantar nerve",
    required: true,
    objectiveIds: ["o6"],
    visual: bare([...FOOT, MPN, LPN, MPA, LPA], below()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Looking at the sole, select the lateral plantar nerve.",
      target: LPN,
      candidates: [LPN, MPN, LPA, MPA],
      wrongFeedback: {
        [MPN]: "That is the medial plantar nerve, on the big-toe side.",
        [LPA]: "That is the lateral plantar artery, beside the nerve.",
        [MPA]: "That is the medial plantar artery.",
      },
      hints: [
        "Lateral is the little-toe side.",
        "It is a nerve, not one of the vessels beside it.",
      ],
      explanation:
        "The lateral plantar nerve crosses the sole towards the little toe with the lateral plantar artery.",
    },
    tags: tags(["identification-multiple-views", "nerve-courses"], ["nervous"]),
    sourceIds: SRC,
  },
  {
    id: "d-nv-match",
    unit: "F. Nerves, arteries and the sole",
    title: "Match nerves to the foot",
    required: true,
    objectiveIds: ["o6"],
    visual: diagram("foot-territories", false),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each nerve with what it supplies in the foot.",
      prompts: [
        { id: "medial-plantar", text: "Medial plantar nerve" },
        { id: "lateral-plantar", text: "Lateral plantar nerve" },
        { id: "deep-fibular", text: "Deep fibular nerve" },
        { id: "sural", text: "Sural nerve" },
      ],
      options: [
        { id: "medial-sole", text: "Abductor hallucis and the skin of the medial sole and toes" },
        { id: "lateral-sole", text: "Most small muscles of the sole and the lateral sole" },
        { id: "web", text: "Extensor digitorum brevis and the first web space" },
        { id: "border", text: "The lateral border of the foot" },
        { id: "heel", text: "Tibialis anterior" },
      ],
      answer: {
        "medial-plantar": "medial-sole",
        "lateral-plantar": "lateral-sole",
        "deep-fibular": "web",
        sural: "border",
      },
      explanation:
        "Medial plantar: abductor hallucis and medial sole. Lateral plantar: most intrinsic muscles, lateral sole. Deep fibular: extensor digitorum brevis and the first web space. Sural: lateral border.",
    },
    tags: tags(["innervation"], ["nervous"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-pulse-check",
    unit: "F. Nerves, arteries and the sole",
    title: "Check: two pulses at the foot",
    required: true,
    objectiveIds: ["o4", "o6", "o7"],
    visual: scene([TIB, FIB, ...FOOT, PTA, CT], medial(), {
      guidedLabels: [{ id: TIB, landmark: "medialMalleolus" }, { id: CT }],
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Where can you feel the posterior tibial pulse?",
      options: [
        {
          id: "behind",
          text: "Behind the medial malleolus, about midway to the calcaneal tendon",
        },
        {
          id: "front",
          text: "In front of the medial malleolus",
          feedback: "That is where the great saphenous vein lies.",
        },
        {
          id: "lateral",
          text: "Behind the lateral malleolus",
          feedback:
            "The fibularis tendons and the sural nerve lie there; the posterior tibial artery is medial.",
        },
      ],
      correct: "behind",
      explanation:
        "The posterior tibial artery lies behind the medial malleolus, between flexor digitorum longus and the tibial nerve. The other foot pulse, dorsalis pedis, is felt on the dorsum lateral to the tendon of extensor hallucis longus.",
    },
    tags: tags(["surface-anatomy", "vessel-courses"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Interact

const INTERACT: StepDef[] = [
  {
    id: "i-unlabel-calcaneus",
    title: "Name the highlighted bone",
    required: true,
    objectiveIds: ["o1"],
    visual: bare(ANKLE, lateral(), { highlight: hl("primary", CALC) }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted bone.",
      target: CALC,
      accepted: ["calcaneus", "calcaneum", "heel bone", "os calcis"],
      wrongFeedback: {
        talus: "The talus sits on top of this bone.",
        cuboid: "The cuboid lies in front of this bone on the lateral side.",
      },
      hints: ["It is the largest tarsal bone.", "You stand on it."],
      explanation: "The calcaneus — the heel bone, receiving the calcaneal tendon.",
    },
    tags: tags(["identification"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-unlabel-ah",
    title: "Name the highlighted muscle",
    required: true,
    objectiveIds: ["o6"],
    visual: bare([...FOOT, ...SOLE_L1, QP], below(), { highlight: hl("primary", AH) }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: AH,
      accepted: ["abductor hallucis", "abductor hallucis muscle"],
      wrongFeedback: {
        "flexor digitorum brevis": "Flexor digitorum brevis is in the centre of the sole.",
        "abductor digiti minimi": "Abductor digiti minimi is on the little-toe side.",
        "flexor hallucis brevis": "Flexor hallucis brevis lies deeper, under the first metatarsal.",
      },
      hints: ["It runs along the medial border.", "It moves the big toe away from the others."],
      explanation: "Abductor hallucis — first layer of the sole, medial plantar nerve.",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-label-tarsals",
    title: "Label the tarsal bones",
    required: true,
    objectiveIds: ["o1"],
    visual: bare(FOOT, above()),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered marker its name. One label in the bank is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: CUB },
        { id: "m2", ref: TAL },
        { id: "m3", ref: MCUN },
        { id: "m4", ref: NAV },
      ],
      labels: [
        { id: "cuboid", text: "Cuboid" },
        { id: "talus", text: "Talus" },
        { id: "medial-cuneiform", text: "Medial cuneiform" },
        { id: "navicular", text: "Navicular" },
        { id: "calcaneus", text: "Calcaneus" },
      ],
      answer: { m1: "cuboid", m2: "talus", m3: "medial-cuneiform", m4: "navicular" },
      hints: [
        "Lateral is on the right from above.",
        "The navicular sits directly in front of the talus.",
      ],
      explanation:
        "Talus (2) behind, navicular (4) in front of it, medial cuneiform (3) in front of that, and cuboid (1) laterally. The calcaneus lies under the talus.",
    },
    tags: tags(["identification"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-assemble-tarsals",
    title: "Rebuild the tarsus",
    required: true,
    objectiveIds: ["o1"],
    body: ["Selecting a bone shows it in place. Deselect it to remove it again."],
    visual: scene([...METATARSALS, ...PHALANGES, SES], above(), { labels: "selected" }),
    activity: {
      template: "assemble_scene",
      completion: "correct-or-solution",
      prompt: "Select all seven tarsal bones.",
      candidates: [...TARSALS, TIB, MT1, SES],
      required: TARSALS,
      itemFeedback: {
        [TIB]: "The tibia is a leg bone; it rests on the talus.",
        [MT1]: "The first metatarsal is in front of the tarsus.",
        [SES]: "The sesamoids lie under the head of the first metatarsal.",
        [TAL]: "The talus is a tarsal bone.",
        [CALC]: "The calcaneus is a tarsal bone.",
        [NAV]: "The navicular is a tarsal bone.",
        [CUB]: "The cuboid is a tarsal bone.",
        [MCUN]: "The medial cuneiform is a tarsal bone.",
        [ICUN]: "The intermediate cuneiform is a tarsal bone.",
        [LCUN]: "The lateral cuneiform is a tarsal bone.",
      },
      hints: ["Three of them share a name.", "There are seven."],
      explanation:
        "Talus, calcaneus, navicular, cuboid and the medial, intermediate and lateral cuneiforms.",
    },
    tags: tags(["reconstruction"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-order-arch",
    title: "Walk along the medial arch",
    required: true,
    objectiveIds: ["o5"],
    visual: scene(FOOT, medial(), { labels: "selected" }),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt: "Order the bones of the medial longitudinal arch from the heel to the big toe.",
      items: [
        { id: "calcaneus", text: "Calcaneus" },
        { id: "talus", text: "Talus" },
        { id: "navicular", text: "Navicular" },
        { id: "cuneiform", text: "Medial cuneiform" },
        { id: "mt1", text: "First metatarsal" },
      ],
      initialOrder: ["navicular", "mt1", "calcaneus", "cuneiform", "talus"],
      correctOrder: ["calcaneus", "talus", "navicular", "cuneiform", "mt1"],
      startLabel: "Heel",
      endLabel: "Big toe",
      hints: ["The keystone is the talus.", "The navicular is named for its boat shape."],
      explanation: "Calcaneus → talus → navicular → medial cuneiform → first metatarsal.",
    },
    tags: tags(["functional-significance"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-categorize-malleoli",
    title: "Which side of the ankle?",
    required: true,
    objectiveIds: ["o4"],
    visual: scene([TIB, FIB, ...FOOT, TA, TP, FL, FB, FHL], frontFoot(), { labels: "selected" }),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each structure by where it crosses the ankle.",
      categories: [
        { id: "medial", label: "Behind the medial malleolus" },
        { id: "lateral", label: "Behind the lateral malleolus" },
        { id: "front", label: "In front of the ankle" },
      ],
      items: [
        { id: "tp", text: "Tibialis posterior" },
        { id: "tn", text: "Tibial nerve" },
        { id: "fb", text: "Fibularis brevis" },
        { id: "sural", text: "Sural nerve" },
        { id: "ta", text: "Tibialis anterior" },
        { id: "dfn", text: "Deep fibular nerve" },
      ],
      answer: {
        tp: "medial",
        tn: "medial",
        fb: "lateral",
        sural: "lateral",
        ta: "front",
        dfn: "front",
      },
      explanation:
        "Medial: tibialis posterior, tibial nerve (and flexor digitorum longus, posterior tibial vessels, flexor hallucis longus). Lateral: fibularis brevis and longus, sural nerve. Front: tibialis anterior, the long extensors, the deep fibular nerve and anterior tibial artery.",
    },
    tags: tags(["relationships"], ["muscular", "nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-orient-sole",
    title: "Look at the sole",
    required: true,
    objectiveIds: ["o1"],
    visual: bare([...FOOT, ...SOLE_L1], frontFoot()),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt: "Rotate until you are looking straight at the sole of the right foot.",
      target: "inferior",
      toleranceDeg: 30,
      targetDescription: "the sole (plantar surface) of the right foot",
      hints: [
        "The sole faces the ground.",
        "Drag up or down (or use the arrow keys) to tilt the model until you look from below.",
      ],
      explanation:
        "From below you see the first layer of sole muscles under the heel and metatarsals.",
    },
    tags: tags(["orientation"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-identify-sole",
    title: "Find flexor digitorum brevis",
    required: true,
    objectiveIds: ["o6"],
    visual: bare([...FOOT, ...SOLE_L1], below()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Select the central muscle of the first layer, which flexes the lateral four toes.",
      target: FDB,
      candidates: [FDB, AH, ADM, CALC],
      wrongFeedback: {
        [AH]: "That is abductor hallucis, on the medial border.",
        [ADM]: "That is abductor digiti minimi, on the lateral border.",
        [CALC]: "That is the calcaneus, the heel bone the muscles arise from.",
      },
      hints: ["It lies in the middle of the sole."],
      explanation: "Flexor digitorum brevis lies centrally, between the two abductors.",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-match-ligaments",
    title: "Match the ligaments",
    required: true,
    objectiveIds: ["o2", "o5"],
    visual: diagram("ankle-lateral", false),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each ligament with its description.",
      prompts: [
        { id: "atfl", text: "Anterior talofibular" },
        { id: "cfl", text: "Calcaneofibular" },
        { id: "deltoid", text: "Deltoid" },
        { id: "spring", text: "Spring (plantar calcaneonavicular)" },
      ],
      options: [
        { id: "first", text: "Lateral; usually the first to tear in an inversion sprain" },
        { id: "down", text: "Lateral; runs down from the malleolus to the calcaneus" },
        { id: "fan", text: "Medial; strong and fan-shaped" },
        { id: "talus", text: "Supports the head of the talus" },
        { id: "patella", text: "Holds the patella" },
      ],
      answer: { atfl: "first", cfl: "down", deltoid: "fan", spring: "talus" },
      explanation:
        "Anterior talofibular: first to tear in inversion. Calcaneofibular: down to the calcaneus. Deltoid: strong medial fan. Spring: cradles the head of the talus.",
    },
    tags: tags(["ligaments"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "i-label-medial",
    title: "Label the tarsal tunnel",
    required: true,
    objectiveIds: ["o4"],
    visual: diagram("ankle-medial", false),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered point its name. One label in the bank is not used.",
      surface: { kind: "diagram", diagramId: "ankle-medial" },
      anchors: [
        { id: "p1", ref: "nerve" },
        { id: "p2", ref: "retinaculum" },
        { id: "p3", ref: "tp" },
        { id: "p4", ref: "fhl" },
      ],
      labels: [
        { id: "nerve", text: "Tibial nerve" },
        { id: "retinaculum", text: "Flexor retinaculum" },
        { id: "tp", text: "Tibialis posterior tendon" },
        { id: "fhl", text: "Flexor hallucis longus tendon" },
        { id: "fl", text: "Fibularis longus tendon" },
      ],
      answer: { p1: "nerve", p2: "retinaculum", p3: "tp", p4: "fhl" },
      hints: [
        "Anterior is on the left in this medial view.",
        "One tendon in the bank is on the lateral side.",
      ],
      explanation:
        "Under the flexor retinaculum (2): tibialis posterior (3) nearest the malleolus, the tibial nerve (1) behind the vessels, and flexor hallucis longus (4) at the back. Fibularis longus passes behind the lateral malleolus.",
    },
    tags: tags(
      ["relationships", "alternative-representations"],
      ["nervous", "muscular"],
      "intermediate",
    ),
    sourceIds: SRC_DIAGRAM,
  },
];

// ============================================================================ Apply

const APPLY: StepDef[] = [
  {
    id: "a-sprain-case",
    title: "Case: a turned ankle",
    required: true,
    objectiveIds: ["o2", "o3", "o7"],
    significance:
      "Anatomy only: which structures an inversion injury loads, and in what order. It is not diagnostic or management training.",
    visual: diagram("ankle-lateral", false),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind this injury.",
      case: {
        title: "A turned ankle",
        context:
          "A 19-year-old steps off a kerb with her right foot pointed down and the sole turned inwards. The ankle swells on the lateral side.",
        findings: [
          "Tender just in front of and below the lateral malleolus",
          "Also tender over the bony bump on the middle of the lateral border of the foot",
        ],
      },
      questions: [
        {
          id: "ligament",
          template: "identify_image_region",
          completion: "correct-or-solution",
          prompt: "Select the ligament most likely torn first.",
          diagramId: "ankle-lateral",
          target: "anterior-talofibular",
          wrongFeedback: {
            calcaneofibular: "It is often torn next, in more severe sprains.",
            "posterior-talofibular":
              "The strongest lateral band is rarely torn in a simple sprain.",
          },
          explanation:
            "In plantarflexion and inversion the anterior talofibular ligament is taut and in line with the force, so it tears first.",
        },
        {
          id: "position",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why does a pointed-down foot make this injury more likely?",
          options: [
            {
              id: "narrow",
              text: "The narrow back of the talus sits loosely in the mortise",
            },
            {
              id: "muscles",
              text: "The fibularis muscles are paralysed in plantarflexion",
              feedback: "They still work; the bony fit is the issue.",
            },
            {
              id: "deltoid",
              text: "The deltoid ligament is slack",
              feedback: "The medial ligament is not the one injured here.",
            },
          ],
          correct: "narrow",
          explanation: "In plantarflexion the wedge-shaped talus is least gripped by the malleoli.",
        },
        {
          id: "avulsion",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt:
            "The bump on the lateral border is the tuberosity of the fifth metatarsal. Which tendon can pull a fragment off it in this injury?",
          options: [
            { id: "fb", text: "Fibularis brevis" },
            {
              id: "fl",
              text: "Fibularis longus",
              feedback: "Fibularis longus crosses under the sole to the medial side.",
            },
            {
              id: "tp",
              text: "Tibialis posterior",
              feedback: "Tibialis posterior inserts medially, on the navicular.",
            },
          ],
          correct: "fb",
          explanation:
            "Fibularis brevis inserts on the tuberosity of the fifth metatarsal and resists sudden inversion, so it can avulse its insertion.",
        },
      ],
      explanation:
        "Bony shape, ligament orientation and tendon insertions explain the injury pattern.",
    },
    tags: tags(["clinical", "ligaments"], ["connective", "muscular"], "advanced"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "a-tunnel-case",
    title: "Case: burning soles",
    required: true,
    objectiveIds: ["o4", "o6", "o7"],
    significance:
      "Anatomy only: the case links symptoms to the tarsal tunnel. It is not diagnostic or management training.",
    visual: bare([TIB, FIB, ...FOOT, ...MEDIAL_TENDONS, TN, PTA], hindfoot(), {
      opacity: { [PTA]: 0.45, [FHL]: 0.45, [FDL]: 0.45 },
    }),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind these symptoms.",
      case: {
        title: "Burning soles",
        context:
          "A 50-year-old runner has burning and tingling in the sole of her right foot, worse at night.",
        findings: [
          "Tapping just behind and below the medial malleolus reproduces the tingling",
          "Sensation on the top of the foot is normal",
          "Sensation over the heel is also normal",
        ],
      },
      questions: [
        {
          id: "nerve",
          template: "identify_3d",
          completion: "correct-or-solution",
          prompt: "Select the nerve compressed in the tarsal tunnel.",
          target: TN,
          candidates: [TN, PTA, TP, FHL],
          wrongFeedback: {
            [PTA]: "That is the posterior tibial artery.",
            [TP]: "That is tibialis posterior.",
            [FHL]: "That is flexor hallucis longus.",
          },
          explanation:
            "The tibial nerve runs through the tarsal tunnel under the flexor retinaculum.",
        },
        {
          id: "dorsum",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why is the top of the foot spared?",
          options: [
            { id: "fibular", text: "It is supplied by the fibular nerves, not the tibial nerve" },
            {
              id: "saphenous",
              text: "It is supplied by the saphenous nerve alone",
              feedback: "The saphenous nerve supplies only the medial edge.",
            },
            {
              id: "deep",
              text: "The dorsum has no nerve supply",
              feedback: "The dorsum is richly supplied — by other nerves.",
            },
          ],
          correct: "fibular",
          explanation:
            "The dorsum belongs to the superficial and deep fibular nerves, which do not pass through the tunnel.",
        },
        {
          id: "heel",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why might the heel be spared too?",
          options: [
            {
              id: "calcaneal",
              text: "The medial calcaneal branches often leave the tibial nerve before it enters the tunnel",
            },
            {
              id: "sural",
              text: "The heel is supplied only by the sural nerve",
              feedback:
                "The sural nerve supplies the lateral heel at most; most of the heel is tibial.",
            },
            {
              id: "nothing",
              text: "Heel skin has no sensation",
              feedback: "The heel is sensitive; it is supplied by calcaneal branches.",
            },
          ],
          correct: "calcaneal",
          explanation:
            "The calcaneal branches usually arise above or at the retinaculum, so compression within the tunnel can spare them.",
        },
      ],
      explanation:
        "The tunnel's contents and the level at which branches arise explain the pattern.",
    },
    tags: tags(["clinical", "nerve-courses"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "a-dorsalis",
    title: "Feeling the dorsalis pedis pulse",
    required: true,
    objectiveIds: ["o6", "o7"],
    visual: bare([...FOOT, DPA, ARC, EHB], above()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "You place your fingers on the dorsum just lateral to the tendon of extensor hallucis longus. Select the vessel you are feeling.",
      target: DPA,
      candidates: [DPA, ARC, EHB, MT1],
      wrongFeedback: {
        [ARC]:
          "That is the arcuate artery, a branch running laterally across the metatarsal bases.",
        [EHB]: "That is extensor hallucis brevis, a muscle crossing over the artery.",
        [MT1]: "That is the first metatarsal.",
      },
      hints: [
        "It continues the anterior tibial artery.",
        "It heads towards the gap between the first two metatarsals.",
      ],
      explanation:
        "The dorsalis pedis artery runs over the tarsal bones lateral to the extensor hallucis longus tendon — a convenient place to check circulation to the foot.",
    },
    tags: tags(["surface-anatomy", "vessel-courses"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-flatfoot",
    title: "A collapsing arch",
    required: true,
    objectiveIds: ["o5", "o7"],
    visual: scene([...FOOT, TP], medial(), {
      opacity: { [TP]: 0.45 },
      guidedLabels: [{ id: NAV, landmark: "navicularTuberosity" }, { id: TP }],
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "Over a year, a 58-year-old woman's right medial arch slowly flattens and she cannot rise onto her toes on that side. Failure of which structure best explains this?",
      options: [
        {
          id: "tp",
          text: "Tibialis posterior tendon, which supports the head of the talus and inverts the foot",
        },
        {
          id: "fl",
          text: "Fibularis longus tendon",
          feedback:
            "It supports the lateral and transverse arches; the medial collapse points elsewhere.",
        },
        {
          id: "achilles",
          text: "The calcaneal tendon",
          feedback: "A rupture causes weak push-off but not a progressively flattening arch.",
        },
      ],
      correct: "tp",
      explanation:
        "Tibialis posterior holds up the medial arch with the spring ligament. When its tendon fails, the head of the talus sags, the arch flattens and the heel cannot invert to rise on tiptoe.",
    },
    tags: tags(["clinical", "functional-significance"], ["muscular", "connective"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-variation",
    title: "Anatomical variation",
    required: true,
    objectiveIds: ["o1"],
    visual: scene([...FOOT, TP], medial(), {
      opacity: { [TP]: 0.45 },
      guidedLabels: [{ id: NAV, landmark: "navicularTuberosity" }],
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "An X-ray shows a small, smooth extra bone beside the tuberosity of the navicular, within the tendon of tibialis posterior. What is it most likely to be?",
      options: [
        { id: "accessory", text: "An accessory navicular — a common, usually harmless variant" },
        {
          id: "fracture",
          text: "An acute fracture",
          feedback: "A fracture fragment has sharp, irregular edges.",
        },
        {
          id: "sesamoid",
          text: "The hallux sesamoid",
          feedback: "The sesamoids lie under the head of the first metatarsal.",
        },
      ],
      correct: "accessory",
      explanation:
        "Accessory ossicles such as an accessory navicular are common normal variants; they occasionally become painful where tibialis posterior pulls on them.",
    },
    tags: tags(["variation"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Test Yourself

const TEST: StepDef[] = [
  {
    id: "t-navicular",
    title: "Navicular in 3D",
    neutralTitle: testTitle(1, "Bones"),
    concept: "Bones of the foot",
    reviewStepId: "d-orient-tour",
    required: true,
    objectiveIds: ["o1"],
    visual: bare(FOOT, above()),
    activity: {
      template: "identify_3d",
      completion: "submitted",
      prompt: "Select the navicular.",
      target: NAV,
      candidates: [NAV, CUB, TAL, MCUN],
      explanation: "The navicular lies in front of the head of the talus on the medial side.",
    },
    tags: tags(["identification"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-name-talus",
    title: "Name the talus",
    neutralTitle: testTitle(2, "Bones"),
    concept: "Bones of the foot",
    reviewStepId: "d-orient-tour",
    required: true,
    objectiveIds: ["o1", "o2"],
    visual: bare([TIB, FIB, ...FOOT], lateral(), { highlight: hl("primary", TAL) }),
    activity: {
      template: "unlabel_3d",
      completion: "submitted",
      prompt: "Type the name of the highlighted bone.",
      target: TAL,
      accepted: ["talus", "astragalus", "ankle bone"],
      explanation: "The talus, gripped by the malleoli in the ankle joint.",
    },
    tags: tags(["identification"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-lateral-ligaments",
    title: "Lateral ligaments",
    neutralTitle: testTitle(3, "Ligaments"),
    concept: "The ankle joint",
    reviewStepId: "d-ankle-reveal",
    required: true,
    objectiveIds: ["o2"],
    visual: diagram("ankle-lateral", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the calcaneofibular ligament.",
      diagramId: "ankle-lateral",
      target: "calcaneofibular",
      explanation:
        "It runs down and slightly back from the tip of the lateral malleolus to the calcaneus.",
    },
    tags: tags(["ligaments"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-inv-ev",
    title: "Inverters and everters",
    neutralTitle: testTitle(4, "Movements"),
    concept: "Inversion and eversion",
    reviewStepId: "d-sub-reveal",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([TIB, FIB, ...FOOT], frontFoot()),
    activity: {
      template: "categorize_items",
      completion: "submitted",
      prompt: "Sort each muscle by its action on the foot.",
      categories: [
        { id: "invert", label: "Inverts" },
        { id: "evert", label: "Everts" },
      ],
      items: [
        { id: "fb", text: "Fibularis brevis" },
        { id: "tp", text: "Tibialis posterior" },
        { id: "ft", text: "Fibularis tertius" },
        { id: "ta", text: "Tibialis anterior" },
      ],
      answer: { fb: "evert", tp: "invert", ft: "evert", ta: "invert" },
      explanation: "The tibialis muscles invert; the fibularis muscles evert.",
    },
    tags: tags(["muscle-actions"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-tunnel-order",
    title: "Behind the medial malleolus",
    neutralTitle: testTitle(5, "Relations"),
    concept: "Around the malleoli",
    reviewStepId: "d-mall-reveal",
    required: true,
    objectiveIds: ["o4"],
    visual: diagram("ankle-medial", false),
    activity: {
      template: "order_items",
      completion: "submitted",
      prompt: "Order the structures behind the medial malleolus from front to back.",
      items: [
        { id: "fhl", text: "Flexor hallucis longus" },
        { id: "artery", text: "Posterior tibial artery" },
        { id: "tp", text: "Tibialis posterior" },
        { id: "nerve", text: "Tibial nerve" },
        { id: "fdl", text: "Flexor digitorum longus" },
      ],
      initialOrder: ["fhl", "artery", "tp", "nerve", "fdl"],
      correctOrder: ["tp", "fdl", "artery", "nerve", "fhl"],
      startLabel: "Anterior",
      endLabel: "Posterior",
      explanation:
        "Tibialis posterior, flexor digitorum longus, artery, nerve, flexor hallucis longus.",
    },
    tags: tags(["relationships"], ["muscular", "nervous", "arterial"], "advanced"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-arch-region",
    title: "Plantar aponeurosis",
    neutralTitle: testTitle(6, "Arches"),
    concept: "Arches of the foot",
    reviewStepId: "d-arch-reveal",
    required: true,
    objectiveIds: ["o5"],
    visual: diagram("foot-arch", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the structure that ties the heel to the toes like the string of a bow.",
      diagramId: "foot-arch",
      target: "plantar-aponeurosis",
      explanation: "The plantar aponeurosis, from the calcaneal tuberosity to the toes.",
    },
    tags: tags(["functional-significance"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-medial-arch",
    title: "Bones of the medial arch",
    neutralTitle: testTitle(7, "Arches"),
    concept: "Arches of the foot",
    reviewStepId: "d-arch-reveal",
    required: true,
    objectiveIds: ["o5"],
    visual: bare(FOOT, medial()),
    activity: {
      template: "multi_choice",
      completion: "submitted",
      prompt: "Which bones form part of the medial longitudinal arch? Select all that apply.",
      options: [
        { id: "talus", text: "Talus" },
        { id: "cuboid", text: "Cuboid" },
        { id: "navicular", text: "Navicular" },
        { id: "mt5", text: "Fifth metatarsal" },
        { id: "mt1", text: "First metatarsal" },
        { id: "calcaneus", text: "Calcaneus" },
      ],
      correct: ["talus", "navicular", "mt1", "calcaneus"],
      explanation:
        "Calcaneus, talus, navicular, cuneiforms and the first three metatarsals. The cuboid and fifth metatarsal belong to the lateral arch.",
    },
    tags: tags(["functional-significance"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-label-tarsals",
    title: "Label the tarsus",
    neutralTitle: testTitle(8, "Identification"),
    concept: "Bones of the foot",
    reviewStepId: "d-orient-tour",
    required: true,
    objectiveIds: ["o1"],
    visual: bare(FOOT, above()),
    activity: {
      template: "label_anchors",
      completion: "submitted",
      prompt: "Give each numbered marker its name. One label is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: NAV },
        { id: "m2", ref: MT1 },
        { id: "m3", ref: TAL },
        { id: "m4", ref: CUB },
      ],
      labels: [
        { id: "navicular", text: "Navicular" },
        { id: "mt1", text: "First metatarsal" },
        { id: "talus", text: "Talus" },
        { id: "cuboid", text: "Cuboid" },
        { id: "calcaneus", text: "Calcaneus" },
      ],
      answer: { m1: "navicular", m2: "mt1", m3: "talus", m4: "cuboid" },
      explanation: "1 navicular, 2 first metatarsal, 3 talus, 4 cuboid.",
    },
    tags: tags(["identification"], ["skeletal"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-tunnel",
    title: "Tarsal tunnel",
    neutralTitle: testTitle(9, "Clinical anatomy"),
    concept: "Tarsal tunnel syndrome",
    reviewStepId: "a-tunnel-case",
    required: true,
    objectiveIds: ["o6", "o7"],
    visual: bare([TIB, FIB, ...FOOT], medial()),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "Compression in the tarsal tunnel most typically causes…",
      options: [
        { id: "sole", text: "Burning and numbness of the sole" },
        { id: "dorsum", text: "Numbness of the top of the foot" },
        { id: "drop", text: "Foot drop" },
        { id: "lateral", text: "Numbness of the lateral border only" },
      ],
      correct: "sole",
      explanation: "The tibial nerve's plantar branches supply the sole.",
    },
    tags: tags(["clinical", "nerve-courses"], ["nervous"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-pulse",
    title: "Dorsalis pedis pulse",
    neutralTitle: testTitle(10, "Vessels"),
    concept: "Nerves, arteries and the sole",
    reviewStepId: "d-nv-reveal",
    required: true,
    objectiveIds: ["o6"],
    visual: bare(FOOT, above()),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "Where is the dorsalis pedis pulse felt?",
      options: [
        {
          id: "dorsum",
          text: "On the dorsum, just lateral to the extensor hallucis longus tendon",
        },
        { id: "medial", text: "Behind the medial malleolus" },
        { id: "lateral", text: "Behind the lateral malleolus" },
        { id: "sole", text: "In the middle of the sole" },
      ],
      correct: "dorsum",
      explanation:
        "Over the tarsal bones lateral to the extensor hallucis longus tendon. Behind the medial malleolus is the posterior tibial pulse.",
    },
    tags: tags(["surface-anatomy"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-sprain",
    title: "Inversion sprain",
    neutralTitle: testTitle(11, "Clinical anatomy"),
    concept: "Ankle sprain",
    reviewStepId: "a-sprain-case",
    required: true,
    objectiveIds: ["o2", "o7"],
    visual: diagram("ankle-lateral", false),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "In the common inversion sprain, which ligament is usually injured first?",
      options: [
        { id: "atfl", text: "Anterior talofibular ligament" },
        { id: "deltoid", text: "Deltoid ligament" },
        { id: "spring", text: "Spring ligament" },
        { id: "ptfl", text: "Posterior talofibular ligament" },
      ],
      correct: "atfl",
      explanation: "The anterior talofibular ligament, taut in plantarflexion and inversion.",
    },
    tags: tags(["clinical", "ligaments"], ["connective"], "advanced"),
    sourceIds: SRC_DIAGRAM,
  },
];

// ============================================================================ module

export const ANKLE_FOOT_MODULE: ModuleDef = {
  id: "ankle-foot",
  title: "Ankle and foot",
  description:
    "The bones and joints of the ankle and foot, the tendons that turn the corners at the malleoli, the arches and what holds them up, and the nerves and arteries of the foot.",
  status: "published",
  version: "1.0.0",
  stepIdMigrations: {},
  difficulty: "intermediate",
  side: "right",
  estimatedMinutes: 55,
  preparation: "The leg compartments module introduces the muscles whose tendons reach the foot.",
  objectives: [
    {
      id: "o1",
      text: "Orient the ankle and foot, name its movements and identify the tarsal bones, metatarsals and phalanges.",
    },
    {
      id: "o2",
      text: "Describe the ankle joint — mortise, wedge-shaped talus and the medial and lateral ligaments.",
    },
    {
      id: "o3",
      text: "Describe the joints below the talus and the muscles that invert and evert the foot.",
    },
    {
      id: "o4",
      text: "Identify what passes behind each malleolus and in front of the ankle.",
    },
    { id: "o5", text: "Describe the arches of the foot and what supports them." },
    {
      id: "o6",
      text: "Trace the arteries and nerves of the foot and identify the first layer of the sole.",
    },
    {
      id: "o7",
      text: "Apply the anatomy to ankle sprain, tarsal tunnel syndrome, foot pulses and a collapsing arch.",
    },
  ],
  stages: [
    { key: "discover", summary: "Six guided units, from bones to the sole.", steps: DISCOVER },
    {
      key: "interact",
      summary: "Name, label, rebuild, order and sort — with less help.",
      steps: INTERACT,
    },
    { key: "apply", summary: "Two cases, a pulse, a flattening arch and a variant.", steps: APPLY },
    { key: "test", summary: "Eleven retrieval items. Nothing is scored or stored.", steps: TEST },
  ],
  coverage: {
    orientation: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-orient-tour", "i-orient-sole"],
    },
    terminology: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-orient-terms", "d-orient-tour"],
    },
    landmarks: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-orient-tour", "d-pulse-check", "a-variation"],
    },
    surfaces: {
      status: "covered",
      objectiveIds: ["o1", "o2"],
      stepIds: ["d-orient-tour", "d-ankle-reveal"],
    },
    boundaries: {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-mall-reveal", "i-label-medial"],
      note: "The tarsal tunnel and its flexor retinaculum, in a schematic.",
    },
    compartments: {
      status: "not-applicable",
      reason: "The leg compartments module covers compartments; the sole is taught by layers.",
    },
    "identification-multiple-views": {
      status: "covered",
      objectiveIds: ["o1", "o6"],
      stepIds: ["d-nv-identify", "i-identify-sole", "i-unlabel-calcaneus", "t-name-talus"],
    },
    relationships: {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-mall-reveal", "d-mall-order", "i-categorize-malleoli", "t-tunnel-order"],
    },
    "nerve-courses": {
      status: "covered",
      objectiveIds: ["o4", "o6"],
      stepIds: ["d-mall-identify", "d-nv-reveal"],
    },
    "vessel-courses": {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-nv-reveal", "a-dorsalis", "d-pulse-check"],
    },
    "muscle-attachments": {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-sub-reveal", "a-sprain-case"],
    },
    "muscle-actions": {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-sub-reveal", "d-sub-sort", "t-inv-ev"],
    },
    innervation: {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-nv-reveal", "d-nv-match"],
    },
    "arterial-supply": {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-nv-reveal", "a-dorsalis", "t-pulse"],
    },
    "venous-drainage": {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-mall-reveal", "d-pulse-check"],
      note: "Great and small saphenous veins at the malleoli; the dorsal venous arch is modelled but not taught separately.",
    },
    "lymphatic-drainage": {
      status: "not-applicable",
      reason:
        "Lymph from the foot follows the saphenous veins to the popliteal and inguinal nodes (other modules).",
    },
    "joint-anatomy": {
      status: "covered",
      objectiveIds: ["o2", "o3"],
      stepIds: ["d-ankle-reveal", "d-ankle-check", "d-sub-reveal", "d-sub-check"],
    },
    "functional-significance": {
      status: "covered",
      objectiveIds: ["o2", "o5"],
      stepIds: ["d-ankle-check", "d-arch-reveal", "i-order-arch"],
    },
    "clinical-significance": {
      status: "covered",
      objectiveIds: ["o7"],
      stepIds: ["a-sprain-case", "a-tunnel-case", "a-flatfoot", "t-sprain"],
    },
    "independent-retrieval": {
      status: "covered",
      objectiveIds: ["o1", "o2", "o3", "o4", "o5", "o6", "o7"],
      stepIds: TEST.map((t) => t.id),
    },
    "alternative-representations": {
      status: "covered",
      objectiveIds: ["o2", "o4", "o5"],
      stepIds: ["d-ankle-region", "d-arch-region", "i-label-medial", "t-arch-region"],
    },
  },
  sceneStructures: [
    TIB,
    FIB,
    ...FOOT,
    LPL,
    TA,
    EHL,
    EDL,
    FT,
    FL,
    FB,
    TP,
    FDL,
    FHL,
    CT,
    AH,
    FDB,
    ADM,
    QP,
    EHB,
    TN,
    MPN,
    LPN,
    DFN,
    SURAL,
    PTA,
    DPA,
    ARC,
    MPA,
    LPA,
    PARCH,
    SSV,
  ],
  viewAnchors: ANKLE_FOOT_ANCHORS,
  prefetch: [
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
      "Check especially: the order behind the medial malleolus (taught from the schematic; the 3D artery and flexor digitorum longus lie at similar depth), the tarsal tunnel case and the plantar nerve territories.",
    ],
  },
};
