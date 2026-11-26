import { NERVE_META, NERVE_RECORDS } from "./nerve-records";
import type { AnatomyContentRecord, AnatomyRelationship } from "./schema";

type DraftFields = Pick<
  AnatomyContentRecord,
  "sourceIds" | "contentStatus" | "contentVersion" | "authoring"
>;

/**
 * Representative educational records (content version 0.1.0).
 *
 * They demonstrate one record per structure type the template system supports — artery, vein,
 * nerve, muscle, bone, joint, organ, organ component and anatomical region/space — including
 * anatomy this dataset does not model in 3D (the femoral nerve, deep femoral artery) and anatomy
 * represented by its components (the knee joint).
 *
 * Every record is a DRAFT: written for Medley from standard anatomical knowledge, not yet reviewed
 * by an anatomist and not yet cited to a specific reference. Clinical notes are intentionally
 * absent until reviewed clinical content exists (see the feature README to-do list).
 */

const DRAFT: DraftFields = {
  sourceIds: ["bodyparts3d", "fma", "medley-notes"],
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

const BASE_RECORDS: AnatomyContentRecord[] = [
  {
    id: "FMA70248",
    name: "Femoral artery",
    aliases: ["common femoral artery", "superficial femoral artery"],
    type: "artery",
    regionIds: ["ll-thigh-anterior", "ll-femoral-triangle", "ll-adductor-canal"],
    systemIds: ["arterial"],
    geometry: "dataset",
    externalIdentifiers: { fmaId: "FMA70248" },
    description:
      "The main artery of the lower limb. It begins as the continuation of the external iliac artery behind the inguinal ligament, descends through the femoral triangle and adductor canal, and becomes the popliteal artery behind the knee.",
    facts: {
      origin: {
        text: "Continuation of the external iliac artery as it passes deep to the inguinal ligament, at the mid-inguinal point (midway between the anterior superior iliac spine and the pubic symphysis).",
      },
      course: {
        items: [
          "Descends through the femoral triangle within the femoral sheath, lateral to the femoral vein.",
          "Leaves the apex of the triangle to enter the adductor canal, covered by sartorius.",
          "Passes through the adductor hiatus in adductor magnus to become the popliteal artery.",
        ],
      },
      branches: {
        items: [
          "Superficial epigastric artery",
          "Superficial circumflex iliac artery",
          "Superficial and deep external pudendal arteries",
          "Deep femoral (profunda femoris) artery — its largest branch",
          "Descending genicular artery (in the adductor canal)",
        ],
      },
      areasSupplied: {
        text: "The principal arterial supply of the lower limb: directly and through the deep femoral artery to the thigh, and through its continuation, the popliteal artery, to the knee, leg and foot.",
      },
      anastomoses: {
        items: [
          "Around the hip, the circumflex femoral branches of the deep femoral artery anastomose with the gluteal arteries (trochanteric and cruciate anastomoses).",
          "Around the knee, the descending genicular artery joins the genicular anastomosis.",
        ],
      },
    },
    relationships: [
      rel(
        "fa-eia",
        "FMA18805",
        "continuation-of",
        "Continuation of",
        "The femoral artery is the continuation of the external iliac artery beyond the inguinal ligament.",
        "At the inguinal ligament",
      ),
      rel(
        "fa-fn",
        "medley:femoral-nerve",
        "spatial",
        "Lateral relationship in the femoral triangle",
        "The femoral nerve lies lateral to the artery, outside the femoral sheath.",
        "Femoral triangle",
      ),
      rel(
        "fa-fv",
        "FMA21185",
        "spatial",
        "Medial relationship in the proximal femoral triangle",
        "The femoral vein lies medial to the artery within the femoral sheath near the inguinal ligament, and comes to lie posterior to it towards the apex of the triangle and in the adductor canal.",
        "Femoral triangle to adductor canal",
      ),
      rel(
        "fa-dfa",
        "medley:deep-femoral-artery",
        "branch",
        "Branch",
        "The deep femoral artery arises from the lateral side of the femoral artery within the femoral triangle.",
        "Femoral triangle",
      ),
      rel(
        "fa-dga",
        "FMA22506",
        "branch",
        "Branch",
        "The descending genicular artery arises in the adductor canal and contributes to the anastomosis around the knee.",
        "Adductor canal",
      ),
      rel(
        "fa-sea",
        "FMA20734",
        "branch",
        "Branch",
        "The superficial epigastric artery arises just below the inguinal ligament and ascends towards the umbilicus.",
        "Just below the inguinal ligament",
      ),
      rel(
        "fa-sar",
        "FMA22353",
        "spatial",
        "Covers it in the adductor canal",
        "Sartorius forms the roof of the adductor canal, overlying the artery.",
        "Adductor canal",
      ),
      rel(
        "fa-pa",
        "FMA77155",
        "continues-as",
        "Continues as",
        "The femoral artery becomes the popliteal artery as it passes through the adductor hiatus.",
        "Adductor hiatus",
      ),
      rel(
        "fa-ft",
        "medley:femoral-triangle",
        "content-of",
        "Content of",
        "The artery is one of the main contents of the femoral triangle.",
      ),
    ],
    ...DRAFT,
  },
  {
    id: "FMA21185",
    name: "Femoral vein",
    aliases: [],
    type: "vein",
    regionIds: ["ll-thigh-anterior", "ll-femoral-triangle", "ll-adductor-canal"],
    systemIds: ["venous"],
    geometry: "dataset",
    externalIdentifiers: { fmaId: "FMA21185" },
    description:
      "The main deep vein of the thigh. It accompanies the femoral artery from the adductor hiatus to the inguinal ligament, where it becomes the external iliac vein.",
    facts: {
      formation: {
        text: "Continuation of the popliteal vein at the adductor hiatus.",
      },
      tributaries: {
        items: [
          "Deep femoral (profunda femoris) vein",
          "Great saphenous vein, through the saphenous opening",
          "Veins accompanying the branches of the femoral artery",
        ],
      },
      course: {
        text: "Ascends through the adductor canal posterior to the femoral artery, then through the femoral triangle, where it lies medial to the artery within the femoral sheath. The femoral canal lies medial to the vein.",
      },
      drainage: {
        text: "Receives blood from the deep veins of the lower limb and, via the great saphenous vein, from much of its superficial venous network.",
      },
      termination: {
        text: "Becomes the external iliac vein as it passes deep to the inguinal ligament.",
      },
    },
    relationships: [
      rel(
        "fv-pv",
        "FMA44327",
        "continuation-of",
        "Continuation of",
        "The femoral vein begins as the continuation of the popliteal vein.",
        "Adductor hiatus",
      ),
      rel(
        "fv-fa",
        "FMA70248",
        "spatial",
        "Lateral to the vein in the femoral triangle",
        "The femoral artery lies lateral to the vein near the inguinal ligament and anterior to it in the adductor canal.",
        "Femoral triangle to adductor canal",
      ),
      rel(
        "fv-gsv",
        "FMA21376",
        "tributary",
        "Tributary",
        "The great saphenous vein passes through the saphenous opening in the fascia lata to join the femoral vein.",
        "Saphenous opening",
      ),
      rel(
        "fv-dfv",
        "FMA51041",
        "tributary",
        "Tributary",
        "The deep femoral vein drains the thigh and joins the femoral vein in the femoral triangle.",
        "Femoral triangle",
      ),
      rel(
        "fv-eiv",
        "FMA18883",
        "continues-as",
        "Continues as",
        "The femoral vein becomes the external iliac vein deep to the inguinal ligament.",
        "At the inguinal ligament",
      ),
      rel(
        "fv-ft",
        "medley:femoral-triangle",
        "content-of",
        "Content of",
        "The vein is one of the main contents of the femoral triangle.",
      ),
    ],
    ...DRAFT,
  },
  {
    id: "medley:femoral-nerve",
    name: "Femoral nerve",
    aliases: [],
    type: "nerve",
    regionIds: ["ll-thigh-anterior", "ll-femoral-triangle"],
    systemIds: ["nervous"],
    geometry: "dataset",
    description:
      "The largest branch of the lumbar plexus and the nerve of the anterior compartment of the thigh.",
    facts: {
      rootValues: { text: "L2, L3 and L4 (posterior divisions of the anterior rami)." },
      origin: { text: "Lumbar plexus, within the psoas major muscle." },
      course: {
        items: [
          "Emerges from the lateral border of psoas major.",
          "Descends in the groove between psoas major and iliacus, deep to the iliac fascia.",
          "Passes deep to the inguinal ligament into the thigh, lateral to the femoral sheath.",
          "Divides into anterior and posterior divisions a short distance below the inguinal ligament.",
        ],
      },
      branches: {
        items: [
          "Muscular branches to iliacus and pectineus",
          "Anterior cutaneous branches of the thigh",
          "Muscular branches to sartorius",
          "Muscular branches to the quadriceps femoris",
          "Saphenous nerve (its longest cutaneous branch)",
          "Articular branches to the hip and knee joints",
        ],
      },
      motorDistribution: {
        text: "Iliacus, pectineus, sartorius and quadriceps femoris (rectus femoris and the three vasti): flexion of the hip and extension of the knee.",
      },
      sensoryDistribution: {
        text: "Skin of the anterior and medial thigh (anterior cutaneous branches) and of the medial leg and medial side of the foot (saphenous nerve).",
      },
      functionalSignificance: {
        text: "Supplies the knee extensors, which are essential for standing up, climbing stairs and stabilising the knee during walking.",
      },
    },
    relationships: [
      rel(
        "fn-fa",
        "FMA70248",
        "spatial",
        "Medial to the nerve in the femoral triangle",
        "The femoral artery lies medial to the nerve; the nerve lies outside the femoral sheath.",
        "Femoral triangle",
      ),
      rel(
        "fn-psoas",
        "FMA18060",
        "spatial",
        "Emerges from its lateral border",
        "The nerve forms within psoas major and emerges from its lateral border.",
        "Posterior abdominal wall",
      ),
      rel(
        "fn-ilia",
        "FMA22310",
        "innervates",
        "Innervates · lies on it",
        "The nerve descends in the groove between psoas major and iliacus and supplies iliacus.",
        "Iliac fossa",
      ),
      rel("fn-sar", "FMA22353", "innervates", "Innervates", "Supplies sartorius."),
      rel("fn-rf", "FMA22430", "innervates", "Innervates", "Supplies rectus femoris."),
      rel("fn-vl", "FMA22431", "innervates", "Innervates", "Supplies vastus lateralis."),
      rel("fn-vm", "FMA22432", "innervates", "Innervates", "Supplies vastus medialis."),
      rel("fn-vi", "FMA22433", "innervates", "Innervates", "Supplies vastus intermedius."),
      rel(
        "fn-pect",
        "FMA22440",
        "innervates",
        "Innervates",
        "Usually supplies pectineus (sometimes jointly with the obturator nerve).",
      ),
      rel(
        "fn-ft",
        "medley:femoral-triangle",
        "content-of",
        "Content of",
        "The nerve is the most lateral of the main contents of the femoral triangle.",
      ),
    ],
    ...NERVE_META,
  },
  {
    id: "medley:deep-femoral-artery",
    name: "Deep femoral artery",
    aliases: ["profunda femoris artery", "deep artery of thigh"],
    type: "artery",
    regionIds: ["ll-thigh-anterior", "ll-femoral-triangle"],
    systemIds: ["arterial"],
    geometry: "none",
    description:
      "The largest branch of the femoral artery and the main artery of the thigh itself. It is not modelled as a separate structure in this dataset.",
    facts: {
      origin: {
        text: "Arises from the lateral side of the femoral artery within the femoral triangle, a few centimetres below the inguinal ligament.",
      },
      course: {
        text: "Descends deep to the femoral vessels, passing behind adductor longus.",
      },
      branches: {
        items: [
          "Medial and lateral circumflex femoral arteries (either may arise directly from the femoral artery)",
          "Perforating arteries",
        ],
      },
      areasSupplied: { text: "The muscles of the thigh and the femur." },
    },
    relationships: [
      rel(
        "dfa-fa",
        "FMA70248",
        "branch-of",
        "Branch of",
        "Arises from the femoral artery in the femoral triangle.",
        "Femoral triangle",
      ),
      rel(
        "dfa-al",
        "FMA22441",
        "spatial",
        "Passes behind it",
        "The deep femoral artery descends posterior to adductor longus.",
        "Medial thigh",
      ),
    ],
    ...DRAFT,
  },
  {
    id: "FMA22353",
    name: "Sartorius",
    aliases: ["tailor's muscle"],
    type: "muscle",
    regionIds: ["ll-thigh-anterior", "ll-femoral-triangle", "ll-adductor-canal"],
    systemIds: ["muscular"],
    geometry: "dataset",
    externalIdentifiers: { fmaId: "FMA22353" },
    description:
      "A long, strap-like muscle that crosses the front of the thigh obliquely from lateral to medial. It is the most superficial muscle of the anterior compartment and the longest muscle in the body.",
    facts: {
      location: {
        text: "Runs from the anterior superior iliac spine across the anterior thigh to the medial side of the knee.",
      },
      origin: { text: "Anterior superior iliac spine." },
      insertion: {
        text: "Upper part of the medial surface of the tibia, as part of the pes anserinus with gracilis and semitendinosus.",
      },
      actions: {
        items: [
          "Flexes, abducts and laterally rotates the thigh at the hip",
          "Flexes the leg at the knee",
        ],
      },
      innervation: { text: "Femoral nerve (L2, L3)." },
      bloodSupply: { text: "Muscular branches of the femoral artery along its length." },
      functionalRelevance: {
        text: "Acting at both hip and knee, it helps bring the limb into the cross-legged sitting position.",
      },
    },
    relationships: [
      rel(
        "sar-ft",
        "medley:femoral-triangle",
        "boundary",
        "Lateral boundary of",
        "Its medial border forms the lateral boundary of the femoral triangle.",
        "Femoral triangle",
      ),
      rel(
        "sar-al",
        "FMA22441",
        "spatial",
        "Crosses it at the apex of the femoral triangle",
        "Sartorius crosses adductor longus where the two muscles meet at the apex of the femoral triangle.",
        "Apex of the femoral triangle",
      ),
      rel(
        "sar-fa",
        "FMA70248",
        "spatial",
        "Lies over it in the adductor canal",
        "Sartorius forms the roof of the adductor canal, covering the femoral vessels.",
        "Adductor canal",
      ),
      rel(
        "sar-fn",
        "medley:femoral-nerve",
        "innervated-by",
        "Innervated by",
        "Supplied by the femoral nerve.",
      ),
      rel(
        "sar-hip",
        "FMA16585",
        "attachment",
        "Origin on",
        "Arises from the anterior superior iliac spine of the hip bone.",
      ),
      rel(
        "sar-tib",
        "FMA24476",
        "attachment",
        "Inserts on",
        "Inserts on the upper medial surface of the tibia (pes anserinus).",
      ),
      rel(
        "sar-gra",
        "FMA43882",
        "spatial",
        "Shares the pes anserinus insertion",
        "Gracilis inserts on the tibia just behind sartorius.",
        "Medial tibia",
      ),
      rel(
        "sar-st",
        "FMA22357",
        "spatial",
        "Shares the pes anserinus insertion",
        "Semitendinosus inserts on the tibia behind gracilis.",
        "Medial tibia",
      ),
    ],
    ...DRAFT,
  },
  {
    id: "FMA9611",
    name: "Femur",
    aliases: ["thigh bone"],
    type: "bone",
    regionIds: ["ll-thigh", "ll-knee"],
    systemIds: ["skeletal"],
    geometry: "dataset",
    externalIdentifiers: { fmaId: "FMA9611" },
    description:
      "The bone of the thigh and the longest, strongest bone in the body. It transmits body weight from the hip bone to the tibia.",
    facts: {
      location: { text: "Between the hip joint above and the knee joint below." },
      landmarks: {
        items: [
          "Head (with the fovea for the ligament of the head) and neck",
          "Greater and lesser trochanters, joined by the intertrochanteric line anteriorly and crest posteriorly",
          "Linea aspera on the posterior shaft, with the gluteal tuberosity and pectineal line above it",
          "Medial and lateral condyles and epicondyles, the adductor tubercle and the intercondylar fossa",
          "Patellar surface on the anterior distal end",
        ],
      },
      articulations: {
        items: [
          "Hip joint: head of femur with the acetabulum of the hip bone",
          "Knee joint: condyles with the tibial condyles, and the patellar surface with the patella",
        ],
      },
      attachments: {
        items: [
          "Greater trochanter: gluteus medius and gluteus minimus",
          "Lesser trochanter: iliopsoas",
          "Linea aspera: the adductors and the vastus muscles",
          "Adductor tubercle: adductor magnus",
          "Above the condyles: the heads of gastrocnemius",
        ],
      },
      functionalSignificance: {
        text: "Bears body weight in standing and walking and provides long lever arms for the muscles acting on the hip and knee.",
      },
    },
    relationships: [
      rel(
        "fem-hip",
        "FMA16585",
        "articulation",
        "Articulates with (hip joint)",
        "The femoral head articulates with the acetabulum of the hip bone.",
      ),
      rel(
        "fem-tib",
        "FMA24476",
        "articulation",
        "Articulates with (knee joint)",
        "The femoral condyles articulate with the condyles of the tibia.",
      ),
      rel(
        "fem-pat",
        "FMA24485",
        "articulation",
        "Articulates with (patellofemoral)",
        "The patella glides on the patellar surface of the femur.",
      ),
      rel(
        "fem-knee",
        "medley:knee-joint",
        "part-of",
        "Forms part of",
        "The distal femur forms the upper articular surfaces of the knee joint.",
      ),
      rel(
        "fem-vl",
        "FMA22431",
        "attachment",
        "Attachment",
        "Vastus lateralis arises from the femur, including the lateral lip of the linea aspera.",
      ),
      rel(
        "fem-am",
        "FMA22443",
        "attachment",
        "Attachment",
        "Adductor magnus inserts along the linea aspera and on the adductor tubercle.",
      ),
    ],
    ...DRAFT,
  },
  {
    id: "medley:femoral-triangle",
    name: "Femoral triangle",
    aliases: ["scarpa's triangle"],
    type: "region",
    regionIds: ["ll-femoral-triangle"],
    systemIds: [],
    geometry: "components",
    componentStructureIds: ["FMA22353", "FMA22441", "FMA22310", "FMA18060", "FMA22440"],
    description:
      "A triangular, subfascial space in the upper anterior thigh, just below the inguinal ligament. It is the gateway through which the main nerve and vessels of the lower limb enter the thigh.",
    facts: {
      location: {
        text: "Upper third of the anterior thigh, immediately below the inguinal ligament.",
      },
      boundaries: {
        items: [
          "Superior (base): inguinal ligament (not modelled in this dataset)",
          "Medial: medial border of adductor longus",
          "Lateral: medial border of sartorius",
          "Apex: where sartorius crosses adductor longus; continuous with the adductor canal",
        ],
      },
      roof: {
        text: "Fascia lata, including the cribriform fascia over the saphenous opening, with subcutaneous tissue and skin.",
      },
      floor: {
        text: "Iliopsoas laterally and pectineus medially, with adductor longus most medially.",
      },
      contents: {
        items: [
          "From lateral to medial: femoral nerve, femoral artery, femoral vein, femoral canal (with deep inguinal lymph nodes)",
          "The artery, vein and canal lie within the femoral sheath; the nerve lies outside it",
          "Terminal part of the great saphenous vein, joining the femoral vein",
        ],
      },
      functionalSignificance: {
        text: "Carries the main neurovascular supply of the lower limb from the abdomen into the thigh.",
      },
    },
    relationships: [
      rel("ft-sar", "FMA22353", "boundary", "Lateral boundary", "Medial border of sartorius."),
      rel("ft-al", "FMA22441", "boundary", "Medial boundary", "Medial border of adductor longus."),
      rel(
        "ft-ilia",
        "FMA22310",
        "floor",
        "Floor (lateral part)",
        "Iliacus, with psoas major, forms the lateral floor.",
      ),
      rel(
        "ft-psoas",
        "FMA18060",
        "floor",
        "Floor (lateral part)",
        "Psoas major, with iliacus, forms the lateral floor.",
      ),
      rel(
        "ft-pect",
        "FMA22440",
        "floor",
        "Floor (medial part)",
        "Pectineus forms the medial floor.",
      ),
      rel(
        "ft-fn",
        "medley:femoral-nerve",
        "contains",
        "Content",
        "The most lateral of the main contents.",
      ),
      rel(
        "ft-fa",
        "FMA70248",
        "contains",
        "Content",
        "Lies between the nerve and the vein, within the femoral sheath.",
      ),
      rel(
        "ft-fv",
        "FMA21185",
        "contains",
        "Content",
        "Lies medial to the artery, within the femoral sheath.",
      ),
      rel(
        "ft-gsv",
        "FMA21376",
        "contains",
        "Terminal part",
        "Joins the femoral vein after passing through the saphenous opening.",
      ),
    ],
    ...DRAFT,
  },
  {
    id: "medley:knee-joint",
    name: "Knee joint",
    aliases: ["knee", "tibiofemoral joint"],
    type: "joint",
    regionIds: ["ll-knee"],
    systemIds: ["skeletal", "connective"],
    geometry: "components",
    componentStructureIds: ["FMA9611", "FMA24476", "FMA24485"],
    description:
      "The largest synovial joint in the body, linking the femur, tibia and patella. The dataset models its bones but not its capsule, menisci or ligaments.",
    facts: {
      classification: {
        text: "Synovial joint: a modified hinge joint between the femur and tibia (tibiofemoral) together with a gliding articulation between the patella and femur (patellofemoral).",
      },
      articularSurfaces: {
        items: [
          "Femoral condyles with the tibial condyles, with the medial and lateral menisci between them",
          "Patellar surface of the femur with the posterior surface of the patella",
        ],
      },
      capsule: {
        text: "A fibrous capsule attached near the articular margins, replaced anteriorly by the quadriceps tendon, patella and patellar ligament. The synovial membrane is extensive and continues above the patella as the suprapatellar bursa.",
      },
      ligaments: {
        items: [
          "Patellar ligament",
          "Tibial (medial) and fibular (lateral) collateral ligaments",
          "Anterior and posterior cruciate ligaments",
          "Oblique and arcuate popliteal ligaments",
        ],
      },
      movements: {
        items: [
          "Flexion and extension",
          "Some medial and lateral rotation when the knee is flexed",
          "Locking by a small rotation in full extension, and unlocking by popliteus",
        ],
      },
      musclesProducingMovements: {
        items: [
          "Extension: quadriceps femoris",
          "Flexion: hamstrings (semitendinosus, semimembranosus, biceps femoris), with gracilis, sartorius and gastrocnemius",
          "Unlocking: popliteus",
        ],
      },
      stability: {
        text: "Depends more on ligaments (especially the cruciate and collateral ligaments) and muscles (especially quadriceps) than on the shape of the bones.",
      },
    },
    relationships: [
      rel(
        "kj-fem",
        "FMA9611",
        "has-part",
        "Articulating bone",
        "The femoral condyles and patellar surface.",
      ),
      rel(
        "kj-tib",
        "FMA24476",
        "has-part",
        "Articulating bone",
        "The tibial condyles (tibial plateau).",
      ),
      rel(
        "kj-pat",
        "FMA24485",
        "has-part",
        "Articulating bone",
        "Articulates with the patellar surface of the femur.",
      ),
      rel(
        "kj-pop",
        "FMA22590",
        "spatial",
        "Unlocks the joint",
        "Popliteus rotates the femur laterally on the tibia to unlock the extended knee.",
      ),
      rel(
        "kj-pa",
        "FMA77155",
        "spatial",
        "Posterior relation",
        "The popliteal artery lies deep in the popliteal fossa, directly behind the joint.",
        "Popliteal fossa",
      ),
      rel(
        "kj-rf",
        "FMA22430",
        "spatial",
        "Extends the knee",
        "Part of quadriceps femoris, the extensor of the knee.",
      ),
    ],
    ...DRAFT,
  },
  {
    id: "FMA7088",
    name: "Heart",
    aliases: [],
    type: "organ",
    regionIds: ["th-heart"],
    systemIds: ["cardiac"],
    geometry: "dataset",
    externalIdentifiers: { fmaId: "FMA7088" },
    description:
      "A four-chambered muscular pump in the middle mediastinum. Its right side pumps blood through the lungs; its left side pumps blood around the systemic circulation.",
    facts: {
      location: {
        text: "Middle mediastinum, within the pericardium, behind the sternum. About two-thirds of it lies to the left of the midline.",
      },
      parts: {
        items: [
          "Four chambers: right atrium, right ventricle, left atrium and left ventricle",
          "Four valves: tricuspid and pulmonary (right side), mitral and aortic (left side)",
        ],
      },
      surfaces: {
        items: [
          "Anterior (sternocostal) surface — mainly the right ventricle",
          "Inferior (diaphragmatic) surface — mainly the left ventricle",
          "Base (posterior surface) — mainly the left atrium",
          "Left and right pulmonary surfaces",
        ],
      },
      arterialSupply: { text: "Right and left coronary arteries, from the aortic sinuses." },
      venousDrainage: {
        text: "Mostly through cardiac veins into the coronary sinus, which opens into the right atrium; some small veins drain directly into the chambers.",
      },
      innervation: {
        text: "Cardiac plexus: sympathetic fibres increase heart rate and force; parasympathetic fibres from the vagus nerves slow the heart rate.",
      },
      function: {
        text: "Pumps blood through the pulmonary circulation (right side) and the systemic circulation (left side), with valves keeping flow one-way.",
      },
    },
    relationships: [
      rel("h-ra", "FMA7096", "has-part", "Chamber", "Receives systemic venous blood."),
      rel("h-rv", "FMA7098", "has-part", "Chamber", "Pumps blood into the pulmonary trunk."),
      rel(
        "h-la",
        "FMA7097",
        "has-part",
        "Chamber",
        "Receives oxygenated blood from the pulmonary veins.",
      ),
      rel("h-lv", "FMA7101", "has-part", "Chamber", "Pumps blood into the aorta."),
      rel("h-tv", "FMA7234", "has-part", "Valve", "Between the right atrium and right ventricle."),
      rel(
        "h-pv",
        "FMA7246",
        "has-part",
        "Valve",
        "At the outflow of the right ventricle into the pulmonary trunk.",
      ),
      rel("h-mv", "FMA7235", "has-part", "Valve", "Between the left atrium and left ventricle."),
      rel(
        "h-av",
        "FMA7236",
        "has-part",
        "Valve",
        "At the outflow of the left ventricle into the aorta.",
      ),
      rel(
        "h-aa",
        "FMA3736",
        "spatial",
        "Outflow vessel",
        "The ascending aorta leaves the left ventricle.",
      ),
      rel(
        "h-pt",
        "FMA8612",
        "spatial",
        "Outflow vessel",
        "The pulmonary trunk leaves the right ventricle.",
      ),
    ],
    ...DRAFT,
  },
  {
    id: "FMA7096",
    name: "Right atrium",
    aliases: [],
    type: "organ-component",
    regionIds: ["th-heart"],
    systemIds: ["cardiac"],
    geometry: "dataset",
    externalIdentifiers: { fmaId: "FMA7096" },
    description:
      "The chamber of the heart that receives deoxygenated blood from the body and the heart wall, and passes it to the right ventricle.",
    facts: {
      location: { text: "Forms the right border of the heart in the anterior view." },
      parts: {
        items: [
          "A smooth-walled posterior part (sinus venarum) that receives the venae cavae",
          "A rough-walled anterior part with pectinate muscles, extending into the right auricle",
          "The crista terminalis, the internal ridge separating these two parts",
          "The interatrial septum with the fossa ovalis, the remnant of the fetal foramen ovale",
        ],
      },
      arterialSupply: {
        text: "Mainly branches of the right coronary artery, which in most people also gives the sinoatrial nodal artery.",
      },
      function: {
        text: "Collects blood from the superior and inferior venae cavae and the coronary sinus and delivers it through the tricuspid valve to the right ventricle.",
      },
    },
    relationships: [
      rel("ra-h", "FMA7088", "part-of", "Part of", "One of the four chambers of the heart."),
      rel(
        "ra-svc",
        "FMA4720",
        "receives",
        "Opens into it",
        "The superior vena cava returns blood from the upper body.",
      ),
      rel(
        "ra-ivc",
        "FMA10951",
        "receives",
        "Opens into it",
        "The inferior vena cava returns blood from the lower body.",
      ),
      rel(
        "ra-cs",
        "FMA4706",
        "receives",
        "Opens into it",
        "The coronary sinus returns most of the blood from the heart wall.",
      ),
      rel(
        "ra-tv",
        "FMA7234",
        "spatial",
        "Outflow valve",
        "The tricuspid valve guards the opening into the right ventricle.",
      ),
      rel(
        "ra-rv",
        "FMA7098",
        "drains-to",
        "Empties into",
        "Blood passes into the right ventricle during diastole.",
      ),
      rel(
        "ra-la",
        "FMA7097",
        "spatial",
        "Separated by the interatrial septum",
        "The left atrium lies posterior and to the left.",
      ),
    ],
    ...DRAFT,
  },
];

export const CONTENT_RECORDS: AnatomyContentRecord[] = [...BASE_RECORDS, ...NERVE_RECORDS];
