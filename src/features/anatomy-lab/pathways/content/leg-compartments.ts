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
import { LEG_COMPARTMENTS_ANCHORS } from "./leg-compartments.anchors";

/**
 * Lower Limb → Leg compartments and neurovascular supply (right side).
 *
 * Written for Medley from standard anatomical knowledge consistent with the cited references and
 * published ahead of expert review (see pathways/README.md → "Review status").
 *
 * 3D: BodyParts3D 4.0 + Z-Anatomy nerves. Not modelled, and taught with Medley schematics: the
 * crural fascia and intermuscular septa, the fibular (peroneal) artery and the cutaneous nerve
 * territories. The anterior tibial vessels are modelled, but their position relative to the
 * tendons is approximate in this dataset, so fine neurovascular relations are taught on the
 * cross-section rather than read off the 3D model.
 */

const FEM = "FMA9611";
const TIB = "FMA24476";
const FIB = "FMA24479";
const PAT = "FMA24485";
const TAL = "FMA9708";
const CALC = "FMA24496";
const SKIN = "FMA7163";
const IOM = "FMA35187"; // interosseous membrane of leg
const TA = "FMA22532";
const EHL = "FMA22533";
const EDL = "FMA22534";
const FT = "FMA22538";
const FL = "FMA22539";
const FB = "FMA22540";
const GM = "FMA45956";
const GL = "FMA45959";
const SOL = "FMA22542";
const PLANT = "FMA22543";
const CT = "FMA51061"; // calcaneal tendon
const POP = "FMA22590";
const FDL = "FMA51071";
const FHL = "FMA22593";
const TP = "FMA51099";
const CFN = "medley:common-fibular-nerve";
const SFN = "medley:superficial-fibular-nerve";
const DFN = "medley:deep-fibular-nerve";
const TN = "medley:tibial-nerve";
const SURAL = "medley:sural-nerve";
const SAPH = "medley:saphenous-nerve";
const POPA = "FMA77155";
const ATA = "FMA43894";
const PTA = "FMA43895";
const DPA = "FMA43915";
const GSV = "FMA21376";
const SSV = "FMA44333";

const BONES = [TIB, FIB, TAL, CALC];
const ANTERIOR = [TA, EHL, EDL, FT];
const LATERAL = [FL, FB];
const SUPERFICIAL = [GM, GL, SOL, PLANT, CT];
const DEEP = [POP, FDL, FHL, TP];
const SRC = ["moore-coa", "gray-anatomy", "bodyparts3d", "z-anatomy", "medley-pathway-notes"];
const SRC_DIAGRAM = ["moore-coa", "gray-anatomy", "medley-schematics", "medley-pathway-notes"];
const tags = tagger("lower-limb/leg");

const front = (margin = 1.1) => cam("anterior", [TIB, FIB], margin);
const back = (margin = 1.1) => cam("posterior", [TIB, FIB], margin);
const side = (margin = 1.1) => cam("right-lateral", [TIB, FIB], margin);
const medialView = (margin = 1.1) => cam("left-lateral", [TIB, FIB], margin);

// ============================================================================ Discover

const DISCOVER: StepDef[] = [
  // ---------------------------------------------------------------- A. Orientation
  {
    id: "d-orient-tour",
    unit: "A. Regional orientation",
    title: "Two bones and a membrane",
    required: true,
    objectiveIds: ["o1"],
    body: [
      "The leg runs from the knee to the ankle. Its two bones are joined by a sheet of fibrous tissue, the interosseous membrane. Every view shows the right side.",
    ],
    visual: scene([SKIN, FEM, PAT, ...BONES], front(), { opacity: { [SKIN]: 0.15 } }),
    activity: {
      template: "guided_camera_step",
      completion: "confirm",
      prompt: "Visit each camera stop, then confirm you have your bearings.",
      confirmLabel: "I have my bearings",
      stops: [
        {
          id: "bones",
          title: "Tibia and fibula",
          text: "The tibia carries the body's weight; the slender fibula lies laterally and anchors muscles. Their lower ends form the two malleoli of the ankle.",
          scene: {
            show: [SKIN, FEM, PAT, ...BONES],
            opacity: { [SKIN]: 0.12 },
            labels: "guided",
            // The two shafts are side by side from the front: label the tibia at its malleolus.
            guidedLabels: [{ id: TIB, landmark: "medialMalleolus", text: "Tibia" }, { id: FIB }],
            camera: front(),
          },
        },
        {
          id: "membrane",
          title: "The interosseous membrane",
          text: "The interosseous membrane fills the gap between the bones and separates the front of the leg from the back.",
          scene: {
            show: [FEM, PAT, ...BONES, IOM],
            labels: "guided",
            highlight: hl("primary", IOM),
            guidedLabels: labels(IOM),
            camera: front(),
          },
        },
        {
          id: "shin",
          title: "The shin",
          text: "From the medial side, the broad medial surface of the tibia lies directly under the skin from knee to ankle — the shin — with no muscle covering it.",
          scene: {
            show: [SKIN, FEM, PAT, ...BONES, ...SUPERFICIAL, TA],
            opacity: { [SKIN]: 0.12 },
            labels: "guided",
            guidedLabels: [{ id: TIB }, { id: TIB, landmark: "medialMalleolus" }],
            camera: medialView(),
          },
        },
      ],
    },
    tags: tags(["orientation", "landmarks", "surfaces"], ["skeletal"]),
    sourceIds: SRC,
  },
  {
    id: "d-orient-rotate",
    unit: "A. Regional orientation",
    title: "Turn to the lateral side",
    required: true,
    objectiveIds: ["o1"],
    visual: bare([...BONES, ...ANTERIOR, ...LATERAL, ...SUPERFICIAL], front()),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt: "Rotate until you are looking at the lateral side of the right leg.",
      target: "right-lateral",
      toleranceDeg: 30,
      targetDescription: "the lateral side of the right leg",
      hints: ["Lateral is the fibula's side.", "Turn a quarter of the way round."],
      explanation:
        "From the lateral side the fibularis muscles face you, between the anterior and posterior muscle groups.",
    },
    tags: tags(["orientation"]),
    sourceIds: SRC,
  },
  {
    id: "d-orient-check",
    unit: "A. Regional orientation",
    title: "Check: the malleoli",
    required: true,
    objectiveIds: ["o1"],
    visual: scene(BONES, cam("anterior", [TAL, CALC], 2.2), {
      guidedLabels: [
        { id: TIB, landmark: "medialMalleolus" },
        { id: FIB, landmark: "lateralMalleolus" },
      ],
    }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt: "Which statement about the malleoli is correct?",
      options: [
        {
          id: "lateral-lower",
          text: "The lateral malleolus (fibula) reaches lower than the medial malleolus (tibia)",
        },
        {
          id: "medial-lower",
          text: "The medial malleolus reaches lower than the lateral malleolus",
          feedback: "Look again: the fibula's tip sits about a centimetre lower.",
        },
        {
          id: "same-bone",
          text: "Both malleoli belong to the tibia",
          feedback: "The lateral malleolus is the lower end of the fibula.",
        },
      ],
      correct: "lateral-lower",
      explanation:
        "The medial malleolus belongs to the tibia; the lateral malleolus to the fibula, which extends lower and further back.",
    },
    tags: tags(["landmarks", "surfaces"], ["skeletal"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- B. Compartments
  {
    id: "d-comp-reveal",
    unit: "B. Four compartments",
    title: "Build the compartments",
    required: true,
    objectiveIds: ["o2"],
    body: [
      "The deep fascia of the leg (crural fascia), two intermuscular septa, the interosseous membrane and a transverse sheet divide the leg into four compartments. Only the membrane is modelled in 3D.",
    ],
    visual: diagram("leg-section", true),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each partition and the compartments it creates.",
      layers: [
        {
          id: "membrane",
          label: "Interosseous membrane",
          text: "Between the tibia and fibula, it separates the anterior compartment from the deep posterior compartment.",
          visual: diagram("leg-section", true, ["interosseous-membrane"]),
        },
        {
          id: "septa",
          label: "Anterior and posterior intermuscular septa",
          text: "From the fibula to the crural fascia, the two septa enclose the lateral compartment.",
          visual: diagram("leg-section", true, [
            "anterior-intermuscular-septum",
            "posterior-intermuscular-septum",
            "lateral-compartment",
          ]),
        },
        {
          id: "transverse",
          label: "Transverse intermuscular septum",
          text: "A sheet of deep fascia across the back of the leg splits the posterior muscles into superficial and deep compartments.",
          visual: diagram("leg-section", true, [
            "transverse-intermuscular-septum",
            "superficial-posterior-compartment",
            "deep-posterior-compartment",
          ]),
        },
        {
          id: "three-d",
          label: "The groups in 3D",
          text: "Anterior (dorsiflexors), lateral (everters) and posterior (plantarflexors) muscle groups, wrapped around the bones and membrane.",
          visual: scene([...BONES, IOM, ...ANTERIOR, ...LATERAL, ...SUPERFICIAL], side(), {
            highlight: [...hl("primary", ...LATERAL), ...hl("secondary", ...ANTERIOR)],
            guidedLabels: labels(FL, TA, GL),
          }),
        },
      ],
    },
    tags: tags(["compartments", "boundaries"], ["connective", "muscular"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-comp-region",
    unit: "B. Four compartments",
    title: "Find the lateral compartment",
    required: true,
    objectiveIds: ["o2"],
    visual: diagram("leg-section", false),
    activity: {
      template: "identify_image_region",
      completion: "correct-or-solution",
      prompt: "This section of the right leg is seen from below. Select the lateral compartment.",
      diagramId: "leg-section",
      target: "lateral-compartment",
      wrongFeedback: {
        "anterior-compartment": "That is the anterior compartment, in front of the membrane.",
        "superficial-posterior-compartment":
          "That is the superficial posterior compartment — the calf.",
        "deep-posterior-compartment":
          "That is the deep posterior compartment, behind the membrane.",
        "interosseous-membrane": "That is the interosseous membrane.",
      },
      hints: ["Lateral is on the left in this view from below.", "It wraps around the fibula."],
      explanation:
        "The lateral compartment lies around the fibula, between the anterior and posterior septa.",
    },
    tags: tags(["compartments", "alternative-representations"], ["connective"]),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- C. Anterior and lateral
  {
    id: "d-ant-reveal",
    unit: "C. Anterior and lateral compartments",
    title: "Lifters and everters",
    required: true,
    objectiveIds: ["o3", "o6"],
    visual: scene([...BONES, IOM, ...ANTERIOR, ...LATERAL], front()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the muscles of the anterior and lateral compartments.",
      layers: [
        {
          id: "ta",
          label: "Tibialis anterior",
          text: "The most medial and strongest of the group, from the lateral tibia to the medial cuneiform and first metatarsal. It dorsiflexes and inverts the foot.",
          visual: scene([...BONES, IOM, ...ANTERIOR, ...LATERAL], front(), {
            highlight: hl("primary", TA),
            guidedLabels: labels(TA),
          }),
        },
        {
          id: "extensors",
          label: "The long extensors",
          text: "Extensor hallucis longus lifts the big toe; extensor digitorum longus lifts the other four; fibularis tertius, its lateral slip, helps dorsiflex and evert. All dorsiflex the ankle.",
          visual: scene([...BONES, IOM, ...ANTERIOR, ...LATERAL], front(), {
            highlight: hl("primary", EHL, EDL, FT),
            guidedLabels: labels(EDL, EHL),
          }),
        },
        {
          id: "nerve-artery",
          label: "Deep fibular nerve and anterior tibial artery",
          text: "The anterior compartment's nerve and artery run down on the interosseous membrane between the muscles. Their exact relations are shown on the cross-section.",
          visual: scene([...BONES, IOM, DFN, ATA, TA], front(), {
            opacity: { [TA]: 0.3 },
            highlight: hl("primary", DFN, ATA),
            guidedLabels: labels(DFN, ATA),
          }),
        },
        {
          id: "lateral",
          label: "Fibularis longus and brevis",
          text: "The lateral compartment holds fibularis longus and brevis. Their tendons pass behind the lateral malleolus to the foot; they evert it. They are supplied by the superficial fibular nerve.",
          visual: scene([...BONES, ...ANTERIOR, ...LATERAL, SFN], side(), {
            opacity: { [FL]: 0.45 },
            highlight: [...hl("primary", FL, FB), ...hl("secondary", SFN)],
            guidedLabels: labels(FL, FB, SFN),
          }),
        },
      ],
    },
    tags: tags(["muscle-attachments", "muscle-actions", "compartments"]),
    sourceIds: SRC,
  },
  {
    id: "d-ant-identify",
    unit: "C. Anterior and lateral compartments",
    title: "Find tibialis anterior",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, ...ANTERIOR, ...LATERAL], front()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Select the main dorsiflexor of the ankle.",
      target: TA,
      candidates: [TA, EDL, FL, EHL],
      wrongFeedback: {
        [EDL]: "That is extensor digitorum longus, lateral to it; it mainly extends the toes.",
        [FL]: "That is fibularis longus, in the lateral compartment; it everts.",
        [EHL]: "That is extensor hallucis longus; it extends the big toe.",
        [FT]: "That is fibularis tertius, a small slip of extensor digitorum longus.",
      },
      hints: [
        "It lies right next to the tibia.",
        "It is the bulkiest muscle at the front of the leg.",
      ],
      explanation:
        "Tibialis anterior lies alongside the tibia and is the main dorsiflexor and an inverter.",
    },
    tags: tags(["identification"]),
    sourceIds: SRC,
  },
  {
    id: "d-ant-match",
    unit: "C. Anterior and lateral compartments",
    title: "Match the actions",
    required: true,
    objectiveIds: ["o3", "o6"],
    visual: scene([...BONES, ...ANTERIOR, ...LATERAL], side(), { labels: "selected" }),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each muscle with its main action.",
      prompts: [
        { id: "ta", text: "Tibialis anterior" },
        { id: "ehl", text: "Extensor hallucis longus" },
        { id: "edl", text: "Extensor digitorum longus" },
        { id: "fl", text: "Fibularis longus" },
      ],
      options: [
        { id: "dorsi-invert", text: "Dorsiflexes and inverts the foot" },
        { id: "big-toe", text: "Extends the big toe" },
        { id: "toes", text: "Extends the lateral four toes" },
        { id: "evert", text: "Everts the foot and supports the arches" },
        { id: "plantar", text: "Plantarflexes the ankle only" },
      ],
      answer: { ta: "dorsi-invert", ehl: "big-toe", edl: "toes", fl: "evert" },
      explanation:
        "Tibialis anterior dorsiflexes and inverts; the long extensors extend the toes (and dorsiflex); fibularis longus everts and, crossing the sole, supports the arches.",
    },
    tags: tags(["muscle-actions"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- D. Posterior
  {
    id: "d-post-reveal",
    unit: "D. Posterior compartments",
    title: "The calf in two layers",
    required: true,
    objectiveIds: ["o3", "o6"],
    visual: scene([...BONES, ...SUPERFICIAL, ...DEEP], back()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the superficial and then the deep posterior muscles.",
      layers: [
        {
          id: "gastrocnemius",
          label: "Gastrocnemius",
          text: "Two heads from the femoral condyles form the bulge of the calf. Because it crosses the knee, it is strongest when the knee is straight.",
          visual: scene([...BONES, ...SUPERFICIAL, ...DEEP], cam("posterior", [GM, GL], 1.2), {
            highlight: hl("primary", GM, GL),
            guidedLabels: [
              { id: GM, text: "Medial head" },
              { id: GL, text: "Lateral head" },
            ],
          }),
        },
        {
          id: "soleus",
          label: "Soleus and plantaris",
          text: "Soleus, deep to gastrocnemius, arises from the tibia and fibula below the knee — a postural muscle that keeps you from falling forwards. Plantaris is small with a very long tendon.",
          visual: scene([...BONES, ...SUPERFICIAL, ...DEEP], back(), {
            opacity: { [GM]: 0.3, [GL]: 0.3 },
            highlight: hl("primary", SOL, PLANT),
            guidedLabels: labels(SOL),
          }),
        },
        {
          id: "tendon",
          label: "Calcaneal tendon",
          text: "Gastrocnemius and soleus join into the calcaneal (Achilles) tendon on the back of the calcaneus — the strongest tendon in the body. Together they plantarflex the ankle.",
          visual: scene([...BONES, ...SUPERFICIAL], back(), {
            highlight: hl("primary", CT),
            guidedLabels: labels(CT, CALC),
          }),
        },
        {
          id: "deep",
          label: "The deep muscles",
          text: "Under the transverse septum: popliteus at the knee, then flexor digitorum longus (medial), tibialis posterior (central, deepest) and flexor hallucis longus (lateral). Their tendons pass behind the medial malleolus into the sole.",
          visual: scene([...BONES, IOM, ...DEEP], back(), {
            highlight: hl("primary", FDL, TP, FHL),
            guidedLabels: labels(FDL, TP, FHL),
          }),
        },
        {
          id: "neurovascular",
          label: "Tibial nerve and posterior tibial artery",
          text: "Between the two layers run the tibial nerve and posterior tibial artery, supplying all the posterior muscles, down to the back of the medial malleolus.",
          visual: scene([...BONES, ...DEEP, TN, PTA], back(), {
            opacity: { [FHL]: 0.4, [FDL]: 0.4 },
            highlight: hl("primary", TN, PTA),
            guidedLabels: labels(TN, PTA),
          }),
        },
      ],
    },
    tags: tags(
      ["muscle-attachments", "muscle-actions", "compartments"],
      ["muscular", "nervous", "arterial"],
    ),
    sourceIds: SRC,
  },
  {
    id: "d-post-identify",
    unit: "D. Posterior compartments",
    title: "Find soleus",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, ...SUPERFICIAL], back(), { opacity: { [GM]: 0.3, [GL]: 0.3 } }),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "Gastrocnemius is shown faint. Select the postural muscle that lies deep to it.",
      target: SOL,
      candidates: [SOL, PLANT, CT, GL],
      wrongFeedback: {
        [PLANT]: "That is plantaris, a thin muscle with a long tendon.",
        [CT]: "That is the calcaneal tendon.",
        [GL]: "That is the lateral head of gastrocnemius.",
        [GM]: "That is the medial head of gastrocnemius.",
      },
      hints: ["It is broad and flat, like a fish (its name means 'sole fish')."],
      explanation:
        "Soleus — deep to gastrocnemius, arising below the knee, active whenever you stand.",
    },
    tags: tags(["identification"]),
    sourceIds: SRC,
  },
  {
    id: "d-post-sort",
    unit: "D. Posterior compartments",
    title: "Superficial or deep?",
    required: true,
    objectiveIds: ["o2", "o3"],
    visual: diagram("leg-section", false),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each muscle into the superficial or the deep posterior compartment.",
      categories: [
        { id: "superficial", label: "Superficial posterior" },
        { id: "deep", label: "Deep posterior" },
      ],
      items: [
        { id: "gastrocnemius", text: "Gastrocnemius" },
        { id: "soleus", text: "Soleus" },
        { id: "plantaris", text: "Plantaris" },
        { id: "tp", text: "Tibialis posterior" },
        { id: "fdl", text: "Flexor digitorum longus" },
        { id: "fhl", text: "Flexor hallucis longus" },
      ],
      answer: {
        gastrocnemius: "superficial",
        soleus: "superficial",
        plantaris: "superficial",
        tp: "deep",
        fdl: "deep",
        fhl: "deep",
      },
      itemFeedback: {
        soleus: "Soleus is deep to gastrocnemius but still in the superficial compartment.",
      },
      explanation:
        "Superficial: gastrocnemius, soleus, plantaris (the calcaneal tendon group). Deep: popliteus, flexor digitorum longus, tibialis posterior, flexor hallucis longus.",
    },
    tags: tags(["compartments"]),
    sourceIds: SRC_DIAGRAM,
  },

  // ---------------------------------------------------------------- E. Nerves
  {
    id: "d-nerve-reveal",
    unit: "E. Nerves and skin",
    title: "One nerve per compartment",
    required: true,
    objectiveIds: ["o4"],
    deepDives: [
      {
        structureId: CFN,
        sections: ["course", "branches", "motorDistribution", "sensoryDistribution"],
      },
      { structureId: TN, sections: ["course", "motorDistribution", "sensoryDistribution"] },
    ],
    visual: scene([...BONES, CFN, SFN, DFN, TN], side()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal each nerve and what it supplies.",
      layers: [
        {
          id: "cfn",
          label: "Common fibular nerve",
          text: "It winds round the neck of the fibula, just under the skin, and divides into superficial and deep branches.",
          visual: scene([...BONES, FL, CFN, SFN, DFN], side(), {
            opacity: { [FL]: 0.3 },
            highlight: hl("primary", CFN),
            guidedLabels: [{ id: CFN }],
          }),
        },
        {
          id: "superficial",
          label: "Superficial fibular nerve: the lateral compartment",
          text: "It supplies fibularis longus and brevis, then pierces the fascia in the lower leg to supply the skin of the lower lateral leg and most of the dorsum of the foot.",
          visual: scene([...BONES, ...LATERAL, SFN], side(), {
            opacity: { [FL]: 0.35, [FB]: 0.35 },
            highlight: hl("primary", SFN),
            guidedLabels: labels(SFN),
          }),
        },
        {
          id: "deep",
          label: "Deep fibular nerve: the anterior compartment",
          text: "It supplies the anterior compartment muscles (and extensor digitorum brevis on the foot) and only a small patch of skin: the first web space between the big and second toes.",
          visual: scene([...BONES, IOM, DFN, TA], front(), {
            opacity: { [TA]: 0.3 },
            highlight: hl("primary", DFN),
            guidedLabels: labels(DFN, IOM),
          }),
        },
        {
          id: "tibial",
          label: "Tibial nerve: the posterior compartments",
          text: "It supplies all the posterior muscles and continues behind the medial malleolus to the sole, where it divides into the plantar nerves.",
          visual: scene([...BONES, ...DEEP, TN], back(), {
            opacity: { [FHL]: 0.4, [FDL]: 0.4 },
            highlight: hl("primary", TN),
            guidedLabels: labels(TN),
          }),
        },
        {
          id: "skin",
          label: "Skin of the leg and foot",
          text: "The sural nerve (with the small saphenous vein) supplies the lateral border of the foot; the saphenous nerve (femoral) the medial side of the leg and foot.",
          visual: diagram("foot-territories", true),
        },
      ],
    },
    tags: tags(["nerve-courses", "innervation"], ["nervous"]),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "d-nerve-sort",
    unit: "E. Nerves and skin",
    title: "Sort by nerve",
    required: true,
    objectiveIds: ["o4", "o6"],
    visual: scene([...BONES, ...ANTERIOR, ...LATERAL, ...SUPERFICIAL], side(), {
      labels: "selected",
    }),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each muscle by the nerve that supplies it.",
      categories: [
        { id: "deep", label: "Deep fibular" },
        { id: "superficial", label: "Superficial fibular" },
        { id: "tibial", label: "Tibial" },
      ],
      items: [
        { id: "ta", text: "Tibialis anterior" },
        { id: "edl", text: "Extensor digitorum longus" },
        { id: "fl", text: "Fibularis longus" },
        { id: "fb", text: "Fibularis brevis" },
        { id: "soleus", text: "Soleus" },
        { id: "tp", text: "Tibialis posterior" },
      ],
      answer: {
        ta: "deep",
        edl: "deep",
        fl: "superficial",
        fb: "superficial",
        soleus: "tibial",
        tp: "tibial",
      },
      itemFeedback: {
        tp: "Tibialis posterior inverts like tibialis anterior, but it is posterior: tibial nerve.",
      },
      explanation:
        "One nerve per compartment: anterior — deep fibular; lateral — superficial fibular; posterior (both) — tibial.",
    },
    tags: tags(["innervation"], ["nervous", "muscular"]),
    sourceIds: SRC,
  },
  {
    id: "d-nerve-identify",
    unit: "E. Nerves and skin",
    title: "Find the superficial fibular nerve",
    required: true,
    objectiveIds: ["o4"],
    visual: bare([...BONES, ...LATERAL, CFN, SFN, DFN, SURAL], side(), {
      opacity: { [FL]: 0.35, [FB]: 0.35 },
    }),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt: "The fibularis muscles are faint. Select the nerve that supplies them.",
      target: SFN,
      candidates: [SFN, DFN, CFN, SURAL],
      wrongFeedback: {
        [DFN]: "That is the deep fibular nerve, heading into the anterior compartment.",
        [CFN]: "That is the common fibular nerve, before it divides.",
        [SURAL]: "That is the sural nerve, a cutaneous nerve at the back of the leg.",
      },
      hints: ["It stays in the lateral compartment.", "It runs down among the fibularis muscles."],
      explanation:
        "The superficial fibular nerve descends in the lateral compartment and supplies fibularis longus and brevis.",
    },
    tags: tags(["nerve-courses", "identification"], ["nervous"]),
    sourceIds: SRC,
  },

  // ---------------------------------------------------------------- F. Vessels and function
  {
    id: "d-vessel-reveal",
    unit: "F. Vessels and function",
    title: "Arteries and veins of the leg",
    required: true,
    objectiveIds: ["o5"],
    visual: scene([...BONES, IOM, POPA, ATA, PTA], back()),
    activity: {
      template: "guided_reveal",
      completion: "auto",
      prompt: "Reveal the arteries, then the veins.",
      layers: [
        {
          id: "division",
          label: "The popliteal artery divides",
          text: "At the lower border of popliteus the popliteal artery divides into the anterior and posterior tibial arteries.",
          visual: scene([...BONES, POP, POPA, ATA, PTA], back(), {
            highlight: hl("primary", POPA, ATA, PTA),
            guidedLabels: labels(POPA, ATA, PTA),
          }),
        },
        {
          id: "anterior",
          label: "Anterior tibial artery",
          text: "It passes forwards above the interosseous membrane into the anterior compartment, runs down on the membrane with the deep fibular nerve, and becomes the dorsalis pedis artery in front of the ankle.",
          visual: scene([...BONES, IOM, ATA, DPA], front(), {
            highlight: hl("primary", ATA, DPA),
            guidedLabels: labels(ATA, DPA),
          }),
        },
        {
          id: "posterior",
          label: "Posterior tibial artery",
          text: "It descends in the deep posterior compartment with the tibial nerve to pass behind the medial malleolus. Its fibular branch (not modelled) runs along the fibula and supplies the lateral compartment.",
          visual: scene([...BONES, ...DEEP, PTA, TN], back(), {
            opacity: { [FHL]: 0.4, [FDL]: 0.4 },
            highlight: hl("primary", PTA),
            guidedLabels: labels(PTA),
          }),
        },
        {
          id: "veins",
          label: "Superficial veins",
          text: "The great saphenous vein starts in front of the medial malleolus and ascends the medial leg; the small saphenous vein passes behind the lateral malleolus and up the calf to the popliteal vein. Deep veins accompany the arteries.",
          visual: scene([SKIN, ...BONES, GSV, SSV], medialView(), {
            opacity: { [SKIN]: 0.15 },
            highlight: hl("primary", GSV),
            guidedLabels: labels(GSV),
          }),
        },
      ],
    },
    tags: tags(["vessel-courses", "arterial-supply", "venous-drainage"], ["arterial", "venous"]),
    sourceIds: SRC,
  },
  {
    id: "d-pump-check",
    unit: "F. Vessels and function",
    title: "Check: the calf pump",
    required: true,
    objectiveIds: ["o5", "o6", "o7"],
    significance:
      "Deep veins run inside the tight posterior compartments. Every contraction squeezes them, and valves let blood go only upwards — the calf muscle pump.",
    visual: scene([...BONES, ...SUPERFICIAL], back(), { guidedLabels: labels(SOL) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "Why are long periods of sitting still (as on a long flight) linked with deep vein thrombosis in the calf?",
      options: [
        {
          id: "pump",
          text: "Without calf contractions the muscle pump stops, so blood pools in the deep veins",
        },
        {
          id: "artery",
          text: "The tibial arteries are compressed by the seat",
          feedback: "DVT concerns veins; the problem is stagnant venous blood.",
        },
        {
          id: "nerve",
          text: "The tibial nerve stops working",
          feedback: "Nerve function does not cause clots.",
        },
      ],
      correct: "pump",
      explanation:
        "Contracting soleus and gastrocnemius squeeze the deep veins (and large venous sinuses in soleus) upwards past valves. Immobility lets blood stagnate — one reason clots form.",
    },
    tags: tags(
      ["functional-significance", "venous-drainage", "clinical"],
      ["venous", "muscular"],
      "intermediate",
    ),
    sourceIds: SRC,
  },
];

// ============================================================================ Interact

const INTERACT: StepDef[] = [
  {
    id: "i-unlabel-ta",
    title: "Name the highlighted muscle (1)",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, ...ANTERIOR, ...LATERAL], front(), { highlight: hl("primary", TA) }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: TA,
      accepted: ["tibialis anterior", "tibialis anterior muscle", "anterior tibial muscle"],
      wrongFeedback: {
        "extensor digitorum longus": "Extensor digitorum longus lies lateral to this muscle.",
        "tibialis posterior": "Tibialis posterior is behind the interosseous membrane.",
      },
      hints: ["It lies against the tibia.", "It is the main dorsiflexor."],
      explanation: "Tibialis anterior — dorsiflexes and inverts.",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-unlabel-soleus",
    title: "Name the highlighted muscle (2)",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, ...SUPERFICIAL], back(), {
      opacity: { [GM]: 0.3, [GL]: 0.3 },
      highlight: hl("primary", SOL),
    }),
    activity: {
      template: "unlabel_3d",
      completion: "correct-or-solution",
      prompt: "Type the name of the highlighted muscle.",
      target: SOL,
      accepted: ["soleus", "soleus muscle"],
      wrongFeedback: {
        gastrocnemius: "Gastrocnemius is the faint muscle in front of this one.",
        plantaris: "Plantaris is small with a long thin tendon.",
      },
      hints: ["It lies deep to gastrocnemius.", "It does not cross the knee."],
      explanation: "Soleus — the postural plantarflexor.",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-label-front",
    title: "Label the front of the leg",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, ...ANTERIOR, ...LATERAL], front()),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered marker its name. One label in the bank is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: EDL },
        { id: "m2", ref: TA },
        { id: "m3", ref: FL },
        { id: "m4", ref: EHL },
      ],
      labels: [
        { id: "edl", text: "Extensor digitorum longus" },
        { id: "ta", text: "Tibialis anterior" },
        { id: "fl", text: "Fibularis longus" },
        { id: "ehl", text: "Extensor hallucis longus" },
        { id: "tp", text: "Tibialis posterior" },
      ],
      answer: { m1: "edl", m2: "ta", m3: "fl", m4: "ehl" },
      hints: [
        "Work from medial (your right) to lateral.",
        "One muscle in the bank is behind the membrane.",
      ],
      explanation:
        "Tibialis anterior (2) beside the tibia, extensor hallucis longus (4) deep between it and extensor digitorum longus (1), and fibularis longus (3) on the lateral side. Tibialis posterior is behind the membrane.",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-assemble-anterior",
    title: "Rebuild the anterior compartment",
    required: true,
    objectiveIds: ["o2", "o3"],
    body: ["Selecting a muscle shows it in place. Deselect it to remove it again."],
    visual: scene([...BONES, IOM, DFN, ATA], front(), { labels: "selected" }),
    activity: {
      template: "assemble_scene",
      completion: "correct-or-solution",
      prompt: "Select every muscle of the anterior compartment.",
      candidates: [TA, EHL, EDL, FT, FL, FB, TP, SOL],
      required: [TA, EHL, EDL, FT],
      itemFeedback: {
        [TA]: "Tibialis anterior belongs.",
        [EHL]: "Extensor hallucis longus belongs.",
        [EDL]: "Extensor digitorum longus belongs.",
        [FT]: "Fibularis tertius belongs: despite its name it is part of extensor digitorum longus, in the anterior compartment.",
        [FL]: "Fibularis longus does not belong: it is in the lateral compartment.",
        [FB]: "Fibularis brevis does not belong: it is in the lateral compartment.",
        [TP]: "Tibialis posterior does not belong: it is in the deep posterior compartment.",
        [SOL]: "Soleus does not belong: it is in the superficial posterior compartment.",
      },
      hints: ["There are four.", "One has a misleading name."],
      explanation:
        "Tibialis anterior, extensor hallucis longus, extensor digitorum longus and fibularis tertius — all deep fibular nerve.",
    },
    tags: tags(["compartments", "reconstruction"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-categorize-compartments",
    title: "Sort into four compartments",
    required: true,
    objectiveIds: ["o2", "o3"],
    visual: diagram("leg-section", false),
    activity: {
      template: "categorize_items",
      completion: "correct-or-solution",
      prompt: "Sort each muscle into its compartment.",
      categories: [
        { id: "anterior", label: "Anterior" },
        { id: "lateral", label: "Lateral" },
        { id: "superficial", label: "Superficial posterior" },
        { id: "deep", label: "Deep posterior" },
      ],
      items: [
        { id: "ehl", text: "Extensor hallucis longus" },
        { id: "fb", text: "Fibularis brevis" },
        { id: "plantaris", text: "Plantaris" },
        { id: "fhl", text: "Flexor hallucis longus" },
        { id: "ft", text: "Fibularis tertius" },
        { id: "popliteus", text: "Popliteus" },
      ],
      answer: {
        ehl: "anterior",
        fb: "lateral",
        plantaris: "superficial",
        fhl: "deep",
        ft: "anterior",
        popliteus: "deep",
      },
      itemFeedback: {
        ft: "Fibularis tertius is a slip of extensor digitorum longus: anterior.",
        popliteus: "Popliteus is the uppermost deep posterior muscle.",
      },
      explanation:
        "Anterior: extensor hallucis longus, fibularis tertius. Lateral: fibularis brevis. Superficial posterior: plantaris. Deep posterior: flexor hallucis longus, popliteus.",
    },
    tags: tags(["compartments"], ["muscular"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "i-order-artery",
    title: "Follow the anterior tibial artery",
    required: true,
    objectiveIds: ["o5"],
    visual: scene([...BONES, IOM, POPA, ATA, DPA], front(), { labels: "selected" }),
    activity: {
      template: "order_items",
      completion: "correct-or-solution",
      prompt: "Order the journey of blood from the popliteal artery to the top of the foot.",
      items: [
        { id: "popliteal", text: "Popliteal artery divides at the lower border of popliteus" },
        {
          id: "above",
          text: "Anterior tibial artery passes forwards above the interosseous membrane",
        },
        { id: "membrane", text: "Descends on the membrane with the deep fibular nerve" },
        { id: "ankle", text: "Crosses the front of the ankle" },
        { id: "dorsalis", text: "Continues as the dorsalis pedis artery" },
      ],
      initialOrder: ["ankle", "membrane", "dorsalis", "popliteal", "above"],
      correctOrder: ["popliteal", "above", "membrane", "ankle", "dorsalis"],
      startLabel: "Behind the knee",
      endLabel: "Dorsum of foot",
      hints: ["It starts behind the knee.", "It changes its name at the ankle."],
      explanation:
        "Popliteal → anterior tibial (above the membrane, then on it) → in front of the ankle → dorsalis pedis.",
    },
    tags: tags(["vessel-courses"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-orient-posterior",
    title: "Rotate to the calf",
    required: true,
    objectiveIds: ["o1"],
    visual: bare([...BONES, ...ANTERIOR, ...LATERAL, ...SUPERFICIAL], front()),
    activity: {
      template: "orientation_challenge",
      completion: "auto",
      prompt: "Rotate until you are looking at the back of the right leg.",
      target: "posterior",
      toleranceDeg: 30,
      targetDescription: "the back of the right leg",
      hints: ["Turn the model half-way round."],
      explanation: "From behind, gastrocnemius forms the calf, with the calcaneal tendon below.",
    },
    tags: tags(["orientation"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-identify-deep",
    title: "Find tibialis posterior",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, IOM, ...DEEP], back()),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "The superficial calf muscles have been removed. Select the deepest muscle, lying on the interosseous membrane between the two long flexors.",
      target: TP,
      candidates: [TP, FDL, FHL, POP],
      wrongFeedback: {
        [FDL]: "That is flexor digitorum longus, on the tibial (medial) side.",
        [FHL]: "That is flexor hallucis longus, on the fibular (lateral) side.",
        [POP]: "That is popliteus, at the knee.",
      },
      hints: [
        "It is in the middle.",
        "It is named after the bone in front of it… and its position.",
      ],
      explanation:
        "Tibialis posterior lies centrally on the membrane, between flexor digitorum longus and flexor hallucis longus.",
    },
    tags: tags(["identification-multiple-views", "layers"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "i-match-skin",
    title: "Match nerves to skin",
    required: true,
    objectiveIds: ["o4"],
    visual: diagram("foot-territories", false),
    activity: {
      template: "match_pairs",
      completion: "correct-or-solution",
      prompt: "Match each nerve with the skin it supplies.",
      prompts: [
        { id: "deep", text: "Deep fibular nerve" },
        { id: "superficial", text: "Superficial fibular nerve" },
        { id: "sural", text: "Sural nerve" },
        { id: "saphenous", text: "Saphenous nerve" },
      ],
      options: [
        { id: "web", text: "The first web space" },
        { id: "dorsum", text: "Most of the dorsum of the foot" },
        { id: "lateral-border", text: "The lateral border of the foot" },
        { id: "medial", text: "The medial side of the leg and foot" },
        { id: "sole", text: "The heel and sole" },
      ],
      answer: { deep: "web", superficial: "dorsum", sural: "lateral-border", saphenous: "medial" },
      explanation:
        "Deep fibular: first web space. Superficial fibular: most of the dorsum. Sural: lateral border. Saphenous: medial leg and foot. The sole belongs to the tibial nerve's branches.",
    },
    tags: tags(["innervation"], ["nervous"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "i-label-section",
    title: "Label the section",
    required: true,
    objectiveIds: ["o2"],
    visual: diagram("leg-section", false),
    activity: {
      template: "label_anchors",
      completion: "correct-or-solution",
      prompt: "Give each numbered point its name. One label in the bank is not used.",
      surface: { kind: "diagram", diagramId: "leg-section" },
      anchors: [
        { id: "p1", ref: "deep-posterior" },
        { id: "p2", ref: "anterior" },
        { id: "p3", ref: "superficial-posterior" },
        { id: "p4", ref: "lateral" },
      ],
      labels: [
        { id: "anterior", text: "Anterior compartment" },
        { id: "lateral", text: "Lateral compartment" },
        { id: "superficial", text: "Superficial posterior compartment" },
        { id: "deep", text: "Deep posterior compartment" },
        { id: "medial", text: "Medial compartment" },
      ],
      answer: { p1: "deep", p2: "anterior", p3: "superficial", p4: "lateral" },
      hints: ["The leg has no medial compartment.", "The membrane separates front from deep back."],
      explanation:
        "Anterior (2), lateral (4), superficial posterior (3), deep posterior (1). The leg has no medial compartment — the shin is bare bone.",
    },
    tags: tags(["compartments", "alternative-representations"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
];

// ============================================================================ Apply

const APPLY: StepDef[] = [
  {
    id: "a-compartment-case",
    title: "Case: a tight, painful shin",
    required: true,
    objectiveIds: ["o2", "o4", "o7"],
    significance:
      "Anatomy only: why pressure builds in a closed compartment and what it affects first. It is not diagnostic or management training.",
    visual: diagram("leg-section", false),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind this presentation.",
      case: {
        title: "A tight, painful shin",
        context:
          "A 25-year-old man has a fracture of the right tibia after a football tackle. Hours later his pain is severe and far worse than expected.",
        findings: [
          "The front of the leg is tense",
          "Pain increases sharply when his toes are passively pointed downwards",
          "Numbness between the big and second toes",
        ],
      },
      questions: [
        {
          id: "compartment",
          template: "identify_image_region",
          completion: "correct-or-solution",
          prompt: "Select the compartment most likely affected.",
          diagramId: "leg-section",
          target: "anterior-compartment",
          wrongFeedback: {
            "lateral-compartment":
              "The lateral compartment's nerve supplies most of the dorsum, not the first web space.",
            "deep-posterior-compartment":
              "That compartment is behind the membrane; stretching it would hurt on pulling the toes UP.",
            "superficial-posterior-compartment": "The calf is not where the tension is.",
          },
          explanation:
            "The anterior compartment: tense front of the leg, pain on stretching its muscles, and numbness in the deep fibular nerve's patch.",
        },
        {
          id: "nerve",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Which nerve explains the numbness between the big and second toes?",
          options: [
            { id: "deep", text: "Deep fibular nerve" },
            {
              id: "superficial",
              text: "Superficial fibular nerve",
              feedback: "It supplies most of the dorsum, but not the first web space.",
            },
            {
              id: "saphenous",
              text: "Saphenous nerve",
              feedback: "The saphenous nerve supplies the medial leg and foot.",
            },
          ],
          correct: "deep",
          explanation:
            "The deep fibular nerve runs inside the anterior compartment and supplies the first web space.",
        },
        {
          id: "stretch",
          template: "multi_choice",
          completion: "correct-or-solution",
          prompt: "Pointing the toes down stretches which muscles? Select all that apply.",
          options: [
            { id: "edl", text: "Extensor digitorum longus" },
            { id: "ehl", text: "Extensor hallucis longus" },
            { id: "ta", text: "Tibialis anterior" },
            {
              id: "soleus",
              text: "Soleus",
              feedback: "Plantarflexion shortens soleus; it does not stretch it.",
            },
            {
              id: "fhl",
              text: "Flexor hallucis longus",
              feedback: "Flexing the toes shortens the long flexors.",
            },
          ],
          correct: ["edl", "ehl", "ta"],
          explanation:
            "Passive plantarflexion of the ankle and toes stretches the anterior compartment muscles, which hurts when they are under pressure.",
        },
        {
          id: "why",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why does pressure build up so quickly here?",
          options: [
            {
              id: "closed",
              text: "Bone, the interosseous membrane and tight fascia form a closed box that cannot expand",
            },
            {
              id: "skin",
              text: "The skin over the shin is especially thin",
              feedback: "Thin skin is not the reason; the walls of the compartment are.",
            },
            {
              id: "artery",
              text: "The anterior tibial artery is the largest artery in the leg",
              feedback: "The problem is the unyielding walls, not the artery's size.",
            },
          ],
          correct: "closed",
          explanation:
            "Swelling inside an unyielding compartment raises pressure until veins, then capillaries, then nerves fail — the basis of compartment syndrome.",
        },
      ],
      explanation: "The compartment walls and contents explain every finding.",
    },
    tags: tags(["clinical", "compartments"], ["muscular", "nervous", "connective"], "advanced"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "a-achilles-case",
    title: "Case: a kick that wasn't",
    required: true,
    objectiveIds: ["o3", "o6", "o7"],
    significance:
      "Anatomy only: the case links findings to the calcaneal tendon and the plantarflexors. It is not diagnostic or management training.",
    visual: bare([...BONES, ...SUPERFICIAL, ...DEEP], back()),
    activity: {
      template: "clinical_case_chain",
      completion: "correct-or-solution",
      prompt: "Answer each question about the anatomy behind these findings.",
      case: {
        title: "A kick that wasn't",
        context:
          "A 41-year-old playing squash lunges forwards and feels as if someone has kicked him in the back of the right ankle. Nobody is behind him.",
        findings: [
          "He cannot rise onto the toes of his right foot",
          "A gap can be felt above the heel",
          "Squeezing his right calf does not point the foot down (it does on the left)",
          "He can still point his foot down weakly",
        ],
      },
      questions: [
        {
          id: "structure",
          template: "identify_3d",
          completion: "correct-or-solution",
          prompt: "Select the structure that has ruptured.",
          target: CT,
          candidates: [CT, SOL, PLANT, FHL],
          wrongFeedback: {
            [SOL]: "Soleus is still attached to the tibia and fibula; its tendon is what tore.",
            [PLANT]: "Plantaris is small; its loss alone would not cause these findings.",
            [FHL]: "Flexor hallucis longus is a deep muscle that still works.",
          },
          explanation:
            "The calcaneal (Achilles) tendon — the shared tendon of gastrocnemius and soleus.",
        },
        {
          id: "squeeze",
          template: "single_choice",
          completion: "correct-or-solution",
          prompt: "Why does squeezing the calf normally point the foot down?",
          options: [
            {
              id: "tendon",
              text: "Squeezing the muscle bellies pulls on the calcaneal tendon, which plantarflexes the ankle",
            },
            {
              id: "reflex",
              text: "It triggers the ankle reflex through the tibial nerve",
              feedback: "The test is mechanical, not a reflex.",
            },
            {
              id: "deep",
              text: "It squeezes the deep flexors",
              feedback: "The deep flexors are not what moves the foot in this test.",
            },
          ],
          correct: "tendon",
          explanation:
            "Compressing the gastrocnemius–soleus mass shortens it and tugs the intact tendon. With the tendon ruptured, nothing moves.",
        },
        {
          id: "weak",
          template: "multi_choice",
          completion: "correct-or-solution",
          prompt: "Which muscles can still plantarflex weakly? Select all that apply.",
          options: [
            { id: "fhl", text: "Flexor hallucis longus" },
            { id: "fdl", text: "Flexor digitorum longus" },
            { id: "tp", text: "Tibialis posterior" },
            { id: "fl", text: "Fibularis longus" },
            {
              id: "ta",
              text: "Tibialis anterior",
              feedback: "Tibialis anterior dorsiflexes.",
            },
          ],
          correct: ["fhl", "fdl", "tp", "fl"],
          explanation:
            "Tendons passing behind the malleoli — the deep flexors behind the medial, the fibularis muscles behind the lateral — can still plantarflex weakly, which is why a rupture can be missed.",
        },
      ],
      explanation: "Knowing which tendons cross behind the ankle explains what remains.",
    },
    tags: tags(["clinical", "muscle-actions"], ["muscular"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "a-gsv",
    title: "A vein you can always find",
    required: true,
    objectiveIds: ["o1", "o5"],
    visual: bare([SKIN, ...BONES, GSV, SAPH, ATA, PTA], medialView(), {
      opacity: { [SKIN]: 0.15 },
    }),
    activity: {
      template: "identify_3d",
      completion: "correct-or-solution",
      prompt:
        "When veins are hard to find, one vein reliably lies just in front of the medial malleolus. Select it.",
      target: GSV,
      candidates: [GSV, SAPH, PTA, ATA],
      wrongFeedback: {
        [SAPH]:
          "That is the saphenous nerve, which runs beside the vein — a reason to take care here.",
        [PTA]: "That is the posterior tibial artery, behind the medial malleolus.",
        [ATA]: "That is the anterior tibial artery, in the anterior compartment.",
      },
      hints: ["It is superficial.", "It runs up the medial side of the leg."],
      explanation:
        "The great saphenous vein lies constantly just in front of the medial malleolus — with the saphenous nerve beside it.",
    },
    tags: tags(["surface-anatomy", "venous-drainage"], ["venous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-which-nerve",
    title: "Which level?",
    required: true,
    objectiveIds: ["o4", "o6"],
    visual: scene([...BONES, CFN, SFN, DFN], side(), { guidedLabels: labels(CFN) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "A patient cannot dorsiflex the ankle or extend the toes, but eversion is normal and the only numb skin is the first web space. Which nerve is injured?",
      options: [
        { id: "deep", text: "Deep fibular nerve" },
        {
          id: "common",
          text: "Common fibular nerve",
          feedback:
            "A common fibular lesion would also weaken eversion and numb most of the dorsum.",
        },
        {
          id: "superficial",
          text: "Superficial fibular nerve",
          feedback: "That nerve supplies the everters, which are normal here.",
        },
      ],
      correct: "deep",
      explanation:
        "Only the anterior compartment and the first web space are affected, so the lesion is in the deep fibular nerve, below its separation from the superficial branch.",
    },
    tags: tags(["clinical", "innervation"], ["nervous"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "a-variation",
    title: "Anatomical variation",
    required: true,
    objectiveIds: ["o5"],
    visual: scene([...BONES, ATA, DPA], front(), { guidedLabels: labels(ATA) }),
    activity: {
      template: "single_choice",
      completion: "correct-or-solution",
      prompt:
        "In a healthy young woman the dorsalis pedis pulse cannot be felt on either foot, but her feet are warm and well perfused. What is the most likely explanation?",
      options: [
        {
          id: "variant",
          text: "A normal variation: the artery may be small, displaced, or replaced by a branch of the fibular artery",
        },
        {
          id: "disease",
          text: "She must have severe arterial disease",
          feedback:
            "Warm, well-perfused feet argue against that; absent pulses occur in some healthy people.",
        },
        {
          id: "vein",
          text: "The pulse is being felt over a vein",
          feedback: "Veins do not pulsate like arteries.",
        },
      ],
      correct: "variant",
      explanation:
        "The dorsalis pedis artery is impalpable or absent in a small proportion of healthy people because of variant branching — interpret pulses together with other findings.",
    },
    tags: tags(["variation", "arterial-supply"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ Test Yourself

const TEST: StepDef[] = [
  {
    id: "t-ta",
    title: "Main dorsiflexor",
    neutralTitle: testTitle(1, "Anterior compartment"),
    concept: "Anterior and lateral compartments",
    reviewStepId: "d-ant-reveal",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, ...ANTERIOR, ...LATERAL], front()),
    activity: {
      template: "identify_3d",
      completion: "submitted",
      prompt: "Select the main dorsiflexor and an inverter of the foot.",
      target: TA,
      candidates: [TA, EDL, FL, EHL],
      explanation: "Tibialis anterior.",
    },
    tags: tags(["muscle-actions"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-name-soleus",
    title: "Name soleus",
    neutralTitle: testTitle(2, "Posterior compartments"),
    concept: "Posterior compartments",
    reviewStepId: "d-post-reveal",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, ...SUPERFICIAL], back(), {
      opacity: { [GM]: 0.3, [GL]: 0.3 },
      highlight: hl("primary", SOL),
    }),
    activity: {
      template: "unlabel_3d",
      completion: "submitted",
      prompt: "Type the name of the highlighted muscle.",
      target: SOL,
      accepted: ["soleus", "soleus muscle"],
      explanation: "Soleus.",
    },
    tags: tags(["identification"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-compartments",
    title: "Four compartments",
    neutralTitle: testTitle(3, "Compartments"),
    concept: "Four compartments",
    reviewStepId: "d-comp-reveal",
    required: true,
    objectiveIds: ["o2"],
    visual: diagram("leg-section", false),
    activity: {
      template: "categorize_items",
      completion: "submitted",
      prompt: "Sort each muscle into its compartment.",
      categories: [
        { id: "anterior", label: "Anterior" },
        { id: "lateral", label: "Lateral" },
        { id: "superficial", label: "Superficial posterior" },
        { id: "deep", label: "Deep posterior" },
      ],
      items: [
        { id: "tp", text: "Tibialis posterior" },
        { id: "fl", text: "Fibularis longus" },
        { id: "gastrocnemius", text: "Gastrocnemius" },
        { id: "edl", text: "Extensor digitorum longus" },
        { id: "fdl", text: "Flexor digitorum longus" },
      ],
      answer: {
        tp: "deep",
        fl: "lateral",
        gastrocnemius: "superficial",
        edl: "anterior",
        fdl: "deep",
      },
      explanation:
        "Anterior: extensor digitorum longus. Lateral: fibularis longus. Superficial posterior: gastrocnemius. Deep posterior: tibialis posterior, flexor digitorum longus.",
    },
    tags: tags(["compartments"], ["muscular"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-deep-region",
    title: "Deep posterior compartment",
    neutralTitle: testTitle(4, "Compartments"),
    concept: "Four compartments",
    reviewStepId: "d-comp-reveal",
    required: true,
    objectiveIds: ["o2"],
    visual: diagram("leg-section", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the deep posterior compartment.",
      diagramId: "leg-section",
      target: "deep-posterior-compartment",
      explanation:
        "It lies behind the interosseous membrane, in front of the transverse intermuscular septum.",
    },
    tags: tags(["compartments"], ["connective"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-skin",
    title: "Cutaneous territories",
    neutralTitle: testTitle(5, "Nerves"),
    concept: "Nerves and skin",
    reviewStepId: "d-nerve-reveal",
    required: true,
    objectiveIds: ["o4"],
    visual: diagram("foot-territories", false),
    activity: {
      template: "identify_image_region",
      completion: "submitted",
      prompt: "Select the area of skin supplied by the deep fibular nerve.",
      diagramId: "foot-territories",
      target: "deep-fibular",
      explanation: "The first web space, between the big and second toes.",
    },
    tags: tags(["innervation"], ["nervous"], "intermediate"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-deep-muscles",
    title: "Deep posterior muscles",
    neutralTitle: testTitle(6, "Posterior compartments"),
    concept: "Posterior compartments",
    reviewStepId: "d-post-reveal",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, IOM], back()),
    activity: {
      template: "multi_choice",
      completion: "submitted",
      prompt: "Which muscles lie in the deep posterior compartment? Select all that apply.",
      options: [
        { id: "tp", text: "Tibialis posterior" },
        { id: "soleus", text: "Soleus" },
        { id: "fhl", text: "Flexor hallucis longus" },
        { id: "plantaris", text: "Plantaris" },
        { id: "fdl", text: "Flexor digitorum longus" },
        { id: "fb", text: "Fibularis brevis" },
      ],
      correct: ["tp", "fhl", "fdl"],
      explanation:
        "Tibialis posterior, flexor hallucis longus and flexor digitorum longus (and popliteus). Soleus and plantaris are superficial; fibularis brevis is lateral.",
    },
    tags: tags(["compartments"], ["muscular"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-compartment-syndrome",
    title: "Compartment syndrome",
    neutralTitle: testTitle(7, "Clinical anatomy"),
    concept: "Compartment syndrome",
    reviewStepId: "a-compartment-case",
    required: true,
    objectiveIds: ["o4", "o7"],
    visual: diagram("leg-section", false),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "In anterior compartment syndrome, where is sensation lost first?",
      options: [
        { id: "web", text: "The first web space" },
        { id: "sole", text: "The sole of the foot" },
        { id: "lateral", text: "The lateral border of the foot" },
        { id: "medial", text: "The medial side of the leg" },
      ],
      correct: "web",
      explanation:
        "The deep fibular nerve runs in the anterior compartment and supplies the first web space.",
    },
    tags: tags(["clinical"], ["nervous"], "advanced"),
    sourceIds: SRC_DIAGRAM,
  },
  {
    id: "t-label-calf",
    title: "Label the calf",
    neutralTitle: testTitle(8, "Identification"),
    concept: "Posterior compartments",
    reviewStepId: "d-post-reveal",
    required: true,
    objectiveIds: ["o3"],
    visual: bare([...BONES, ...SUPERFICIAL], back()),
    activity: {
      template: "label_anchors",
      completion: "submitted",
      prompt: "Give each numbered marker its name. One label is not used.",
      surface: { kind: "scene" },
      anchors: [
        { id: "m1", ref: CT },
        { id: "m2", ref: GL },
        { id: "m3", ref: SOL },
        { id: "m4", ref: GM },
      ],
      labels: [
        { id: "ct", text: "Calcaneal tendon" },
        { id: "gl", text: "Lateral head of gastrocnemius" },
        { id: "soleus", text: "Soleus" },
        { id: "gm", text: "Medial head of gastrocnemius" },
        { id: "tp", text: "Tibialis posterior" },
      ],
      answer: { m1: "ct", m2: "gl", m3: "soleus", m4: "gm" },
      explanation:
        "1 calcaneal tendon, 2 lateral head of gastrocnemius, 3 soleus, 4 medial head of gastrocnemius. Tibialis posterior is deep.",
    },
    tags: tags(["identification"], ["muscular"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-achilles",
    title: "Calcaneal tendon rupture",
    neutralTitle: testTitle(9, "Clinical anatomy"),
    concept: "Calcaneal tendon rupture",
    reviewStepId: "a-achilles-case",
    required: true,
    objectiveIds: ["o6", "o7"],
    visual: bare([...BONES, ...SUPERFICIAL], back()),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "After a complete calcaneal tendon rupture, which finding is expected?",
      options: [
        { id: "squeeze", text: "Squeezing the calf no longer plantarflexes the foot" },
        { id: "drop", text: "Foot drop with a numb dorsum" },
        { id: "evert", text: "Loss of eversion" },
        { id: "knee", text: "Inability to extend the knee" },
      ],
      correct: "squeeze",
      explanation:
        "The calf squeeze test fails because gastrocnemius and soleus no longer pull on the heel.",
    },
    tags: tags(["clinical"], ["muscular"], "advanced"),
    sourceIds: SRC,
  },
  {
    id: "t-artery",
    title: "Into the anterior compartment",
    neutralTitle: testTitle(10, "Vessels"),
    concept: "Vessels and function",
    reviewStepId: "d-vessel-reveal",
    required: true,
    objectiveIds: ["o5"],
    visual: bare([...BONES, IOM], front()),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt:
        "Which artery passes forwards above the interosseous membrane to supply the anterior compartment?",
      options: [
        { id: "ata", text: "Anterior tibial artery" },
        { id: "pta", text: "Posterior tibial artery" },
        { id: "fibular", text: "Fibular artery" },
        { id: "dpa", text: "Dorsalis pedis artery" },
      ],
      correct: "ata",
      explanation:
        "The anterior tibial artery; it continues as the dorsalis pedis artery. The fibular artery is a branch of the posterior tibial.",
    },
    tags: tags(["vessel-courses"], ["arterial"], "intermediate"),
    sourceIds: SRC,
  },
  {
    id: "t-malleolus",
    title: "Lateral malleolus",
    neutralTitle: testTitle(11, "Landmarks"),
    concept: "Regional orientation",
    reviewStepId: "d-orient-tour",
    required: true,
    objectiveIds: ["o1"],
    visual: bare(BONES, front()),
    activity: {
      template: "single_choice",
      completion: "submitted",
      prompt: "Which bone forms the lateral malleolus, and which tendons pass behind it?",
      options: [
        { id: "fibula", text: "The fibula; the tendons of fibularis longus and brevis" },
        { id: "tibia", text: "The tibia; the tendons of fibularis longus and brevis" },
        { id: "fibula-tp", text: "The fibula; the tendon of tibialis posterior" },
        { id: "tibia-ta", text: "The tibia; the tendon of tibialis anterior" },
      ],
      correct: "fibula",
      explanation:
        "The lateral malleolus is the lower end of the fibula; the fibularis tendons groove its back. Tibialis posterior passes behind the MEDIAL malleolus.",
    },
    tags: tags(["landmarks"], ["skeletal"], "intermediate"),
    sourceIds: SRC,
  },
];

// ============================================================================ module

export const LEG_COMPARTMENTS_MODULE: ModuleDef = {
  id: "leg-compartments",
  title: "Leg compartments and neurovascular supply",
  description:
    "Four fascial compartments, the muscles in each and what they do, one nerve per compartment, the arteries and veins of the leg, and why closed compartments matter clinically.",
  status: "published",
  version: "1.0.0",
  stepIdMigrations: {},
  difficulty: "intermediate",
  side: "right",
  estimatedMinutes: 50,
  preparation: "The popliteal fossa module shows where the leg's nerves and vessels come from.",
  objectives: [
    {
      id: "o1",
      text: "Orient the leg: tibia, fibula, interosseous membrane, malleoli and the subcutaneous shin.",
    },
    { id: "o2", text: "Describe the four compartments and the partitions that form them." },
    { id: "o3", text: "Identify the muscles of each compartment with their main actions." },
    {
      id: "o4",
      text: "Trace the nerves of the leg — common, superficial and deep fibular, tibial, sural and saphenous — and their skin territories.",
    },
    {
      id: "o5",
      text: "Trace the arteries and veins of the leg, including the great and small saphenous veins and the calf pump.",
    },
    { id: "o6", text: "Relate each compartment's nerve to the movement it controls." },
    {
      id: "o7",
      text: "Apply the anatomy to compartment syndrome, calcaneal tendon rupture and deep vein thrombosis.",
    },
  ],
  stages: [
    { key: "discover", summary: "Six guided units, from bones to vessels.", steps: DISCOVER },
    {
      key: "interact",
      summary: "Name, label, rebuild, order and sort — with less help.",
      steps: INTERACT,
    },
    { key: "apply", summary: "Two cases, surface anatomy and lesion level.", steps: APPLY },
    { key: "test", summary: "Eleven retrieval items. Nothing is scored or stored.", steps: TEST },
  ],
  coverage: {
    orientation: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-orient-tour", "d-orient-rotate", "i-orient-posterior"],
    },
    terminology: {
      status: "covered",
      objectiveIds: ["o1", "o2"],
      stepIds: ["d-orient-tour", "d-comp-reveal"],
    },
    landmarks: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-orient-tour", "d-orient-check", "t-malleolus"],
    },
    surfaces: {
      status: "covered",
      objectiveIds: ["o1"],
      stepIds: ["d-orient-tour", "d-orient-check"],
    },
    boundaries: {
      status: "covered",
      objectiveIds: ["o2"],
      stepIds: ["d-comp-reveal", "i-label-section"],
      note: "Boundaries of the compartments (fascia, septa, membrane) in a schematic.",
    },
    compartments: {
      status: "covered",
      objectiveIds: ["o2"],
      stepIds: [
        "d-comp-reveal",
        "d-comp-region",
        "d-post-sort",
        "i-categorize-compartments",
        "t-compartments",
      ],
    },
    "identification-multiple-views": {
      status: "covered",
      objectiveIds: ["o3", "o4"],
      stepIds: ["i-identify-deep", "d-nerve-identify", "d-ant-identify"],
    },
    relationships: {
      status: "covered",
      objectiveIds: ["o2", "o5"],
      stepIds: ["d-post-reveal", "i-order-artery", "a-gsv"],
    },
    "nerve-courses": {
      status: "covered",
      objectiveIds: ["o4"],
      stepIds: ["d-nerve-reveal", "d-nerve-identify"],
    },
    "vessel-courses": {
      status: "covered",
      objectiveIds: ["o5"],
      stepIds: ["d-vessel-reveal", "i-order-artery", "t-artery"],
    },
    "muscle-attachments": {
      status: "covered",
      objectiveIds: ["o3"],
      stepIds: ["d-ant-reveal", "d-post-reveal"],
    },
    "muscle-actions": {
      status: "covered",
      objectiveIds: ["o3", "o6"],
      stepIds: ["d-ant-match", "d-post-reveal", "t-ta"],
    },
    innervation: {
      status: "covered",
      objectiveIds: ["o4", "o6"],
      stepIds: ["d-nerve-reveal", "d-nerve-sort", "i-match-skin", "t-skin"],
    },
    "arterial-supply": {
      status: "covered",
      objectiveIds: ["o5"],
      stepIds: ["d-vessel-reveal", "a-variation"],
      note: "The fibular artery is not modelled; taught in text.",
    },
    "venous-drainage": {
      status: "covered",
      objectiveIds: ["o5"],
      stepIds: ["d-vessel-reveal", "d-pump-check", "a-gsv"],
    },
    "lymphatic-drainage": {
      status: "not-applicable",
      reason:
        "Lymph from the leg follows the saphenous veins to the popliteal and inguinal nodes (other modules).",
    },
    "joint-anatomy": {
      status: "not-applicable",
      reason: "The knee and ankle joints have their own modules.",
    },
    "functional-significance": {
      status: "covered",
      objectiveIds: ["o6"],
      stepIds: ["d-pump-check", "d-nerve-sort", "a-which-nerve"],
    },
    "clinical-significance": {
      status: "covered",
      objectiveIds: ["o7"],
      stepIds: ["a-compartment-case", "a-achilles-case", "d-pump-check", "t-compartment-syndrome"],
    },
    "independent-retrieval": {
      status: "covered",
      objectiveIds: ["o1", "o2", "o3", "o4", "o5", "o6", "o7"],
      stepIds: TEST.map((t) => t.id),
    },
    "alternative-representations": {
      status: "covered",
      objectiveIds: ["o2", "o4"],
      stepIds: ["d-comp-region", "i-label-section", "i-match-skin", "t-deep-region"],
    },
  },
  sceneStructures: [
    SKIN,
    FEM,
    PAT,
    TIB,
    FIB,
    TAL,
    CALC,
    IOM,
    TA,
    EHL,
    EDL,
    FT,
    FL,
    FB,
    GM,
    GL,
    SOL,
    PLANT,
    CT,
    POP,
    FDL,
    FHL,
    TP,
    CFN,
    SFN,
    DFN,
    TN,
    SURAL,
    SAPH,
    POPA,
    ATA,
    PTA,
    DPA,
    GSV,
    SSV,
  ],
  viewAnchors: LEG_COMPARTMENTS_ANCHORS,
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
      "Check especially: the compartment syndrome case, the dorsalis pedis variation wording, and the cross-section's neurovascular positions (the 3D anterior tibial vessels are approximate in this dataset).",
    ],
  },
};
