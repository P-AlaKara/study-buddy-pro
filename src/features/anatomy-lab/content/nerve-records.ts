import type { AnatomyContentRecord, AnatomyRelationship } from "./schema";

/**
 * Records for the major limb nerves (content version 0.1.0). Their 3D geometry comes from the
 * Z-Anatomy supplement (`public/models/anatomy/nerves/`); ids are that supplement's side-less
 * `medley:` groups, so each record serves the right and left nerve. Internal status: draft, written
 * from standard anatomical knowledge and pending expert review (see the repository README to-do list).
 */

type Meta = Pick<
  AnatomyContentRecord,
  "sourceIds" | "contentStatus" | "contentVersion" | "authoring"
>;
export const NERVE_META: Meta = {
  sourceIds: ["z-anatomy", "medley-notes"],
  contentStatus: "draft",
  contentVersion: "0.1.0",
  authoring: { origin: "Medley draft — pending expert review" },
};

const rel = (
  id: string,
  targetStructureId: string,
  relationshipType: AnatomyRelationship["relationshipType"],
  label: string,
  description: string,
  anatomicalContext?: string,
): AnatomyRelationship => ({
  id,
  targetStructureId,
  relationshipType,
  label,
  description,
  ...(anatomicalContext ? { anatomicalContext } : {}),
  sourceIds: ["medley-notes"],
});

const nerve = (
  r: Omit<AnatomyContentRecord, "type" | "systemIds" | "geometry" | keyof Meta | "aliases"> & {
    aliases?: string[];
  },
): AnatomyContentRecord => ({
  type: "nerve",
  systemIds: ["nervous"],
  geometry: "dataset",
  aliases: [],
  ...r,
  ...NERVE_META,
});

export const NERVE_RECORDS: AnatomyContentRecord[] = [
  nerve({
    id: "medley:sciatic-nerve",
    name: "Sciatic nerve",
    aliases: ["ischiadic nerve"],
    regionIds: ["ll-gluteal", "ll-thigh-posterior"],
    description:
      "The largest nerve in the body. It leaves the pelvis through the greater sciatic foramen, descends through the gluteal region and back of the thigh, and divides into the tibial and common fibular nerves.",
    facts: {
      rootValues: { text: "L4, L5, S1, S2 and S3." },
      origin: {
        text: "Sacral plexus, formed on the anterior surface of piriformis from the lumbosacral trunk and the anterior rami of S1–S3.",
      },
      course: {
        items: [
          "Leaves the pelvis through the greater sciatic foramen, usually below piriformis.",
          "Descends deep to gluteus maximus, about midway between the greater trochanter and the ischial tuberosity.",
          "Runs down the back of the thigh on adductor magnus, crossed posteriorly by the long head of biceps femoris.",
          "Divides into the tibial and common fibular nerves, usually near the apex of the popliteal fossa (the level varies).",
        ],
      },
      branches: {
        items: [
          "Articular branches to the hip joint",
          "Muscular branches to the hamstrings and the hamstring part of adductor magnus",
          "Terminal branches: tibial nerve and common fibular nerve",
        ],
      },
      motorDistribution: {
        text: "Semitendinosus, semimembranosus, both heads of biceps femoris and the hamstring part of adductor magnus; through its terminal branches, every muscle of the leg and foot.",
      },
      sensoryDistribution: {
        text: "No skin of the thigh (that is the posterior femoral cutaneous nerve). Through its terminal branches, most of the leg and foot except the medial side, which the saphenous nerve supplies.",
      },
      functionalSignificance: {
        text: "Knee flexion, hip extension by the hamstrings, and every movement of the ankle and foot depend on it.",
      },
    },
    relationships: [
      rel(
        "sn-pir",
        "FMA19082",
        "spatial",
        "Usually emerges below it",
        "The nerve normally enters the gluteal region inferior to piriformis.",
        "Greater sciatic foramen",
      ),
      rel(
        "sn-gmax",
        "FMA22314",
        "spatial",
        "Lies deep to it",
        "Gluteus maximus covers the nerve in the gluteal region.",
        "Gluteal region",
      ),
      rel(
        "sn-bf",
        "FMA45887",
        "spatial",
        "Crosses it posteriorly",
        "The long head of biceps femoris crosses superficial to the nerve in the thigh.",
        "Posterior thigh",
      ),
      rel(
        "sn-am",
        "FMA22443",
        "spatial",
        "Lies on it",
        "The nerve descends on the posterior surface of adductor magnus.",
        "Posterior thigh",
      ),
      rel("sn-st", "FMA22357", "innervates", "Innervates", "Supplies semitendinosus."),
      rel("sn-sm", "FMA22438", "innervates", "Innervates", "Supplies semimembranosus."),
      rel(
        "sn-bfs",
        "FMA45890",
        "innervates",
        "Innervates",
        "Supplies the short head of biceps femoris (through its common fibular part).",
      ),
      rel(
        "sn-tib",
        "medley:tibial-nerve",
        "branch",
        "Terminal branch",
        "The larger terminal branch, continuing into the popliteal fossa.",
        "Apex of the popliteal fossa",
      ),
      rel(
        "sn-cf",
        "medley:common-fibular-nerve",
        "branch",
        "Terminal branch",
        "The smaller, lateral terminal branch.",
        "Apex of the popliteal fossa",
      ),
    ],
  }),
  nerve({
    id: "medley:tibial-nerve",
    name: "Tibial nerve",
    regionIds: ["ll-knee", "ll-leg-posterior"],
    description:
      "The larger terminal branch of the sciatic nerve. It supplies the posterior compartment of the leg and, through the plantar nerves, the sole of the foot.",
    facts: {
      rootValues: { text: "L4, L5, S1, S2 and S3." },
      origin: { text: "Sciatic nerve, usually near the apex of the popliteal fossa." },
      course: {
        items: [
          "Descends through the popliteal fossa as its most superficial neurovascular structure, posterior to the popliteal vein and artery.",
          "Passes deep to the tendinous arch of soleus into the posterior compartment of the leg, with the posterior tibial vessels.",
          "Passes behind the medial malleolus beneath the flexor retinaculum (tarsal tunnel) and divides into the medial and lateral plantar nerves.",
        ],
      },
      branches: {
        items: [
          "Medial sural cutaneous nerve (helps form the sural nerve)",
          "Muscular branches to the posterior compartment of the leg",
          "Articular branches to the knee and ankle",
          "Medial calcaneal branches",
          "Terminal medial and lateral plantar nerves",
        ],
      },
      motorDistribution: {
        text: "Gastrocnemius, soleus, plantaris, popliteus, tibialis posterior, flexor digitorum longus and flexor hallucis longus; through the plantar nerves, the intrinsic muscles of the sole.",
      },
      sensoryDistribution: {
        text: "The heel (medial calcaneal branches) and the sole of the foot (plantar nerves); it contributes to the sural nerve for the lateral foot.",
      },
      functionalSignificance: {
        text: "Plantarflexion and inversion of the foot and flexion of the toes, including the push-off phase of walking.",
      },
    },
    relationships: [
      rel(
        "tn-sn",
        "medley:sciatic-nerve",
        "branch-of",
        "Branch of",
        "Terminal branch of the sciatic nerve.",
      ),
      rel(
        "tn-pa",
        "FMA77155",
        "spatial",
        "Superficial to it in the popliteal fossa",
        "From superficial to deep: tibial nerve, popliteal vein, popliteal artery.",
        "Popliteal fossa",
      ),
      rel(
        "tn-pta",
        "FMA43895",
        "spatial",
        "Accompanies it",
        "The nerve descends with the posterior tibial artery in the leg.",
        "Posterior compartment of the leg",
      ),
      rel(
        "tn-gas",
        "FMA45956",
        "innervates",
        "Innervates",
        "Supplies both heads of gastrocnemius.",
      ),
      rel(
        "tn-sol",
        "FMA22542",
        "innervates",
        "Innervates · passes deep to it",
        "Supplies soleus and passes deep to its tendinous arch.",
      ),
      rel("tn-tp", "FMA51099", "innervates", "Innervates", "Supplies tibialis posterior."),
      rel("tn-fhl", "FMA22593", "innervates", "Innervates", "Supplies flexor hallucis longus."),
      rel(
        "tn-mpn",
        "medley:medial-plantar-nerve",
        "branch",
        "Terminal branch",
        "Supplies the medial sole and medial three and a half toes.",
        "Behind the medial malleolus",
      ),
      rel(
        "tn-lpn",
        "medley:lateral-plantar-nerve",
        "branch",
        "Terminal branch",
        "Supplies most intrinsic muscles of the sole and the lateral toes.",
        "Behind the medial malleolus",
      ),
    ],
  }),
  nerve({
    id: "medley:common-fibular-nerve",
    name: "Common fibular nerve",
    aliases: ["common peroneal nerve"],
    regionIds: ["ll-knee", "ll-leg-lateral"],
    description:
      "The smaller terminal branch of the sciatic nerve. It winds around the neck of the fibula, where it lies just under the skin, and supplies the anterior and lateral compartments of the leg.",
    facts: {
      rootValues: { text: "L4, L5, S1 and S2." },
      origin: { text: "Sciatic nerve, usually near the apex of the popliteal fossa." },
      course: {
        items: [
          "Follows the medial border of biceps femoris along the lateral side of the popliteal fossa.",
          "Passes behind the head of the fibula and winds around the lateral side of its neck, where it is superficial.",
          "Enters fibularis longus and divides into the superficial and deep fibular nerves.",
        ],
      },
      branches: {
        items: [
          "Lateral sural cutaneous nerve and the sural communicating branch",
          "Articular branches to the knee",
          "Terminal superficial fibular nerve (lateral compartment)",
          "Terminal deep fibular nerve (anterior compartment)",
        ],
      },
      motorDistribution: {
        text: "Through its terminal branches: fibularis longus and brevis (superficial fibular nerve); tibialis anterior, extensor digitorum longus, extensor hallucis longus and fibularis tertius, and extensor digitorum brevis on the foot (deep fibular nerve).",
      },
      sensoryDistribution: {
        text: "Lateral leg, most of the dorsum of the foot, and the skin between the first and second toes (deep fibular nerve).",
      },
      functionalSignificance: {
        text: "Dorsiflexion and eversion of the foot and extension of the toes, which keep the foot clear of the ground as the leg swings forward.",
      },
    },
    relationships: [
      rel(
        "cf-sn",
        "medley:sciatic-nerve",
        "branch-of",
        "Branch of",
        "Terminal branch of the sciatic nerve.",
      ),
      rel(
        "cf-bf",
        "FMA45887",
        "spatial",
        "Runs along its medial border",
        "The nerve follows the medial border of biceps femoris to the head of the fibula.",
        "Popliteal fossa",
      ),
      rel(
        "cf-fib",
        "FMA24479",
        "spatial",
        "Winds around the neck of the fibula",
        "The nerve lies on the bone just under the skin here.",
        "Neck of the fibula",
      ),
      rel(
        "cf-fl",
        "FMA22539",
        "spatial",
        "Divides within it",
        "The nerve enters fibularis longus, where it divides.",
        "Lateral leg",
      ),
      rel(
        "cf-sfn",
        "medley:superficial-fibular-nerve",
        "branch",
        "Terminal branch",
        "Supplies the lateral compartment and the skin of the dorsum of the foot.",
      ),
      rel(
        "cf-dfn",
        "medley:deep-fibular-nerve",
        "branch",
        "Terminal branch",
        "Supplies the anterior compartment of the leg.",
      ),
      rel(
        "cf-ta",
        "FMA22532",
        "innervates",
        "Innervates (deep fibular nerve)",
        "Tibialis anterior is supplied through the deep fibular nerve.",
      ),
    ],
  }),
  nerve({
    id: "medley:obturator-nerve",
    name: "Obturator nerve",
    regionIds: ["ll-thigh-medial"],
    description:
      "A branch of the lumbar plexus that runs through the obturator canal to supply the adductor muscles of the medial thigh.",
    facts: {
      rootValues: { text: "L2, L3 and L4 (anterior divisions of the anterior rami)." },
      origin: { text: "Lumbar plexus, within psoas major." },
      course: {
        items: [
          "Emerges from the medial border of psoas major.",
          "Descends on the lateral wall of the pelvis.",
          "Passes through the obturator canal into the thigh and divides into anterior and posterior branches around adductor brevis.",
        ],
      },
      branches: {
        items: [
          "Anterior branch: in front of adductor brevis, behind pectineus and adductor longus",
          "Posterior branch: behind adductor brevis, in front of adductor magnus",
          "Articular branches to the hip and knee",
        ],
      },
      motorDistribution: {
        text: "Adductor longus, adductor brevis, the adductor part of adductor magnus, gracilis and obturator externus (and sometimes pectineus).",
      },
      sensoryDistribution: { text: "A variable area of skin on the medial thigh." },
      functionalSignificance: {
        text: "Adduction of the thigh, which helps stabilise the pelvis and control the swinging leg during walking.",
      },
    },
    relationships: [
      rel(
        "on-psoas",
        "FMA18060",
        "spatial",
        "Emerges from its medial border",
        "The nerve forms within psoas major and emerges medially.",
        "Posterior abdominal wall",
      ),
      rel(
        "on-ov",
        "FMA18914",
        "spatial",
        "Accompanies it",
        "The obturator vessels travel with the nerve through the obturator canal.",
        "Obturator canal",
      ),
      rel(
        "on-ab",
        "FMA22442",
        "spatial",
        "Its branches pass either side of it",
        "The anterior and posterior branches lie in front of and behind adductor brevis.",
        "Medial thigh",
      ),
      rel("on-al", "FMA22441", "innervates", "Innervates", "Supplies adductor longus."),
      rel(
        "on-am",
        "FMA22443",
        "innervates",
        "Innervates",
        "Supplies the adductor part of adductor magnus.",
      ),
      rel("on-gr", "FMA43882", "innervates", "Innervates", "Supplies gracilis."),
      rel("on-oe", "FMA22299", "innervates", "Innervates", "Supplies obturator externus."),
      rel(
        "on-fn",
        "medley:femoral-nerve",
        "spatial",
        "Neighbouring branch of the lumbar plexus",
        "Both arise from L2–L4; the femoral nerve from the posterior divisions, the obturator nerve from the anterior divisions.",
      ),
    ],
  }),
  nerve({
    id: "medley:median-nerve",
    name: "Median nerve",
    regionIds: ["ul-arm-anterior", "ul-forearm-anterior", "ul-hand"],
    description:
      "The nerve of most of the forearm flexors and of the thenar muscles. It travels with the brachial artery in the arm and enters the hand through the carpal tunnel.",
    facts: {
      rootValues: { text: "C6, C7, C8 and T1 (often with a contribution from C5)." },
      origin: {
        text: "Lateral and medial cords of the brachial plexus, which unite anterior to the axillary artery.",
      },
      course: {
        items: [
          "Descends in the arm with the brachial artery, lateral to it above and crossing to its medial side by mid-arm.",
          "Enters the cubital fossa medial to the brachial artery and passes between the two heads of pronator teres.",
          "Descends in the forearm between flexor digitorum superficialis and flexor digitorum profundus.",
          "Enters the hand through the carpal tunnel, deep to the flexor retinaculum.",
        ],
      },
      branches: {
        items: [
          "Muscular branches to the superficial forearm flexors",
          "Anterior interosseous nerve",
          "Palmar cutaneous branch (arises before the carpal tunnel)",
          "Recurrent (thenar) branch",
          "Common and proper palmar digital nerves",
        ],
      },
      motorDistribution: {
        text: "Pronator teres, flexor carpi radialis, palmaris longus, flexor digitorum superficialis; through the anterior interosseous nerve, flexor pollicis longus, the lateral half of flexor digitorum profundus and pronator quadratus; in the hand, the thenar muscles and the lateral two lumbricals.",
      },
      sensoryDistribution: {
        text: "Lateral palm and the palmar surface of the thumb, index and middle fingers and the lateral half of the ring finger, including their nail beds.",
      },
      functionalSignificance: {
        text: "Pronation, flexion of the wrist and fingers, and opposition of the thumb — the basis of precision grip.",
      },
    },
    relationships: [
      rel(
        "mn-ba",
        "FMA22689",
        "spatial",
        "Travels with it in the arm",
        "The nerve crosses from the lateral to the medial side of the brachial artery.",
        "Arm",
      ),
      rel(
        "mn-pt",
        "FMA38558",
        "spatial",
        "Passes between its two heads",
        "The nerve enters the forearm between the humeral and ulnar heads of pronator teres.",
        "Cubital fossa",
      ),
      rel(
        "mn-fds",
        "FMA38469",
        "innervates",
        "Innervates · runs deep to it",
        "Supplies flexor digitorum superficialis and descends on its deep surface.",
        "Forearm",
      ),
      rel(
        "mn-fdp",
        "FMA38478",
        "innervates",
        "Innervates (lateral half)",
        "Supplies the lateral half of flexor digitorum profundus through the anterior interosseous nerve.",
      ),
      rel(
        "mn-ain",
        "medley:anterior-interosseous-nerve-of-forearm",
        "branch",
        "Branch",
        "Supplies the deep flexors of the forearm.",
        "Forearm",
      ),
      rel(
        "mn-op",
        "FMA37379",
        "innervates",
        "Innervates",
        "Supplies opponens pollicis through the recurrent branch.",
      ),
      rel(
        "mn-apb",
        "FMA37373",
        "innervates",
        "Innervates",
        "Supplies abductor pollicis brevis through the recurrent branch.",
      ),
    ],
  }),
  nerve({
    id: "medley:ulnar-nerve",
    name: "Ulnar nerve",
    regionIds: ["ul-arm-anterior", "ul-forearm-anterior", "ul-hand"],
    description:
      "The nerve of most of the small muscles of the hand. It passes behind the medial epicondyle of the humerus — the 'funny bone' — where it can be felt.",
    facts: {
      rootValues: { text: "C8 and T1 (sometimes C7)." },
      origin: { text: "Medial cord of the brachial plexus." },
      course: {
        items: [
          "Descends medial to the brachial artery, then pierces the medial intermuscular septum.",
          "Passes behind the medial epicondyle of the humerus.",
          "Enters the forearm between the two heads of flexor carpi ulnaris and descends on flexor digitorum profundus, with the ulnar artery on its lateral side.",
          "Enters the hand superficial to the flexor retinaculum, through the ulnar canal, and divides into superficial and deep branches.",
        ],
      },
      branches: {
        items: [
          "Muscular branches in the forearm",
          "Palmar cutaneous and dorsal branches",
          "Superficial branch (sensory, palmaris brevis)",
          "Deep branch (most intrinsic hand muscles)",
        ],
      },
      motorDistribution: {
        text: "Flexor carpi ulnaris and the medial half of flexor digitorum profundus; in the hand, the hypothenar muscles, all interossei, the medial two lumbricals, adductor pollicis and the deep head of flexor pollicis brevis.",
      },
      sensoryDistribution: {
        text: "Palmar and dorsal surfaces of the little finger and the medial half of the ring finger, and the adjoining medial hand.",
      },
      functionalSignificance: {
        text: "Fine finger movements, grip strength and adduction of the thumb.",
      },
    },
    relationships: [
      rel(
        "un-ba",
        "FMA22689",
        "spatial",
        "Medial to it in the upper arm",
        "The nerve runs medial to the brachial artery before leaving it.",
        "Upper arm",
      ),
      rel(
        "un-hum",
        "FMA13303",
        "spatial",
        "Passes behind the medial epicondyle",
        "The nerve lies in a groove on the back of the medial epicondyle.",
        "Elbow",
      ),
      rel(
        "un-fcu",
        "FMA38615",
        "spatial",
        "Passes between its two heads",
        "The nerve enters the forearm between the humeral and ulnar heads of flexor carpi ulnaris.",
        "Elbow",
      ),
      rel(
        "un-fdp",
        "FMA38478",
        "innervates",
        "Innervates (medial half) · lies on it",
        "The nerve descends on flexor digitorum profundus and supplies its medial half.",
        "Forearm",
      ),
      rel(
        "un-ua",
        "FMA22796",
        "spatial",
        "Lateral to the nerve in the distal forearm",
        "The ulnar artery accompanies the nerve on its lateral side.",
        "Distal forearm",
      ),
      rel(
        "un-db",
        "medley:dorsal-branch-of-ulnar-nerve",
        "branch",
        "Branch",
        "Supplies the skin of the medial dorsum of the hand.",
        "Distal forearm",
      ),
      rel(
        "un-deep",
        "medley:deep-branch-of-ulnar-nerve",
        "branch",
        "Branch",
        "Supplies most of the intrinsic muscles of the hand.",
        "Hand",
      ),
    ],
  }),
  nerve({
    id: "medley:radial-nerve",
    name: "Radial nerve",
    regionIds: ["ul-arm-posterior", "ul-forearm-posterior"],
    description:
      "The largest branch of the brachial plexus. It winds around the back of the humerus and supplies the extensor muscles of the arm and forearm.",
    facts: {
      rootValues: { text: "C5, C6, C7, C8 and T1." },
      origin: { text: "Posterior cord of the brachial plexus." },
      course: {
        items: [
          "Descends posterior to the axillary artery, then passes between the long and medial heads of triceps with the deep brachial artery.",
          "Winds around the back of the humerus in the radial groove.",
          "Pierces the lateral intermuscular septum and enters the cubital region between brachialis and brachioradialis.",
          "Divides anterior to the lateral epicondyle into superficial and deep branches; the deep branch passes through supinator to become the posterior interosseous nerve.",
        ],
      },
      branches: {
        items: [
          "Posterior cutaneous nerves of the arm and forearm and the inferior lateral cutaneous nerve of the arm",
          "Muscular branches to triceps, anconeus, brachioradialis and extensor carpi radialis longus",
          "Superficial branch (sensory)",
          "Deep branch, continuing as the posterior interosseous nerve",
        ],
      },
      motorDistribution: {
        text: "Triceps and anconeus, brachioradialis and extensor carpi radialis longus; through the deep branch, supinator and all the extensors of the wrist, fingers and thumb, and abductor pollicis longus.",
      },
      sensoryDistribution: {
        text: "Back of the arm and forearm, and the lateral dorsum of the hand and the dorsal lateral three and a half digits short of the nail beds (superficial branch).",
      },
      functionalSignificance: {
        text: "Extension of the elbow, wrist and fingers and supination; wrist extension is what makes an effective grip possible.",
      },
    },
    relationships: [
      rel(
        "rn-pc",
        "medley:posterior-cord-of-brachial-plexus",
        "branch-of",
        "Branch of",
        "The largest branch of the posterior cord.",
      ),
      rel(
        "rn-hum",
        "FMA13303",
        "spatial",
        "Winds around it in the radial groove",
        "The nerve lies against the posterior shaft of the humerus.",
        "Mid-arm",
      ),
      rel(
        "rn-dba",
        "FMA22695",
        "spatial",
        "Accompanies it",
        "The deep brachial artery runs with the nerve in the radial groove.",
        "Radial groove",
      ),
      rel(
        "rn-tri",
        "FMA37692",
        "innervates",
        "Innervates",
        "Supplies all three heads of triceps brachii.",
      ),
      rel(
        "rn-br",
        "FMA38485",
        "innervates",
        "Innervates · lies beside it at the elbow",
        "Supplies brachioradialis; the nerve lies between brachioradialis and brachialis.",
        "Elbow",
      ),
      rel(
        "rn-sup",
        "FMA38512",
        "spatial",
        "Its deep branch passes through it",
        "The deep branch pierces supinator to reach the back of the forearm.",
        "Proximal forearm",
      ),
      rel(
        "rn-deep",
        "medley:deep-branch-of-radial-nerve",
        "branch",
        "Branch",
        "The motor branch to the extensor compartment.",
        "Elbow",
      ),
      rel(
        "rn-pin",
        "medley:posterior-interosseous-nerve-of-forearm",
        "continues-as",
        "Deep branch continues as",
        "After passing through supinator, the deep branch is called the posterior interosseous nerve.",
      ),
    ],
  }),
  nerve({
    id: "medley:musculocutaneous-nerve",
    name: "Musculocutaneous nerve",
    regionIds: ["ul-arm-anterior"],
    description:
      "The nerve of the anterior compartment of the arm. After supplying its muscles it becomes the lateral cutaneous nerve of the forearm.",
    facts: {
      rootValues: { text: "C5, C6 and C7." },
      origin: { text: "Lateral cord of the brachial plexus." },
      course: {
        items: [
          "Pierces coracobrachialis.",
          "Descends between biceps brachii and brachialis.",
          "Emerges lateral to the biceps tendon above the elbow as the lateral cutaneous nerve of the forearm.",
        ],
      },
      branches: {
        items: [
          "Muscular branches to coracobrachialis, biceps brachii and brachialis",
          "Lateral cutaneous nerve of the forearm",
        ],
      },
      motorDistribution: { text: "Coracobrachialis, biceps brachii and brachialis." },
      sensoryDistribution: { text: "Lateral side of the forearm." },
      functionalSignificance: {
        text: "Flexion of the elbow and, through biceps, supination of the forearm.",
      },
    },
    relationships: [
      rel(
        "mc-cb",
        "FMA37664",
        "innervates",
        "Pierces and innervates it",
        "The nerve passes through coracobrachialis and supplies it.",
        "Upper arm",
      ),
      rel(
        "mc-bb",
        "FMA37683",
        "innervates",
        "Innervates",
        "Supplies both heads of biceps brachii.",
      ),
      rel(
        "mc-br",
        "FMA37667",
        "innervates",
        "Innervates · runs on it",
        "The nerve descends between biceps brachii and brachialis and supplies brachialis.",
        "Arm",
      ),
      rel(
        "mc-lac",
        "medley:lateral-antebrachial-cutaneous-nerve",
        "continues-as",
        "Continues as",
        "Becomes the lateral cutaneous nerve of the forearm above the elbow.",
        "Elbow",
      ),
    ],
  }),
  nerve({
    id: "medley:axillary-nerve",
    name: "Axillary nerve",
    aliases: ["circumflex nerve"],
    regionIds: ["ul-shoulder"],
    description:
      "A branch of the posterior cord that passes behind the surgical neck of the humerus to supply deltoid and teres minor.",
    facts: {
      rootValues: { text: "C5 and C6." },
      origin: { text: "Posterior cord of the brachial plexus." },
      course: {
        items: [
          "Passes posteriorly through the quadrangular space with the posterior circumflex humeral artery.",
          "Winds around the surgical neck of the humerus, deep to deltoid.",
        ],
      },
      branches: {
        items: [
          "Anterior and posterior branches",
          "Muscular branches to deltoid and teres minor",
          "Superior lateral cutaneous nerve of the arm",
          "Articular branch to the shoulder joint",
        ],
      },
      motorDistribution: { text: "Deltoid and teres minor." },
      sensoryDistribution: {
        text: "Skin over the lower part of deltoid (the superior lateral cutaneous nerve of the arm).",
      },
      functionalSignificance: {
        text: "Abduction of the arm by deltoid and lateral rotation by teres minor.",
      },
    },
    relationships: [
      rel(
        "ax-pc",
        "medley:posterior-cord-of-brachial-plexus",
        "branch-of",
        "Branch of",
        "A terminal branch of the posterior cord.",
      ),
      rel(
        "ax-pcha",
        "FMA22684",
        "spatial",
        "Accompanies it",
        "The posterior circumflex humeral artery passes with the nerve through the quadrangular space.",
        "Quadrangular space",
      ),
      rel(
        "ax-hum",
        "FMA13303",
        "spatial",
        "Winds around the surgical neck",
        "The nerve lies against the bone behind the surgical neck of the humerus.",
        "Shoulder",
      ),
      rel("ax-del", "FMA34678", "innervates", "Innervates", "Supplies all parts of deltoid."),
      rel("ax-tm", "FMA32550", "innervates", "Innervates", "Supplies teres minor."),
      rel(
        "ax-slc",
        "medley:superior-lateral-brachial-cutaneous-nerve",
        "branch",
        "Branch",
        "Supplies the skin over the lower deltoid.",
      ),
    ],
  }),
];
