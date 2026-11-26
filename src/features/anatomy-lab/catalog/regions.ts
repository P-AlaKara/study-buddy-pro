import type { SystemId } from "../engine/anatomy";
import type { ViewPreset } from "../engine/viewer-types";

/**
 * Regional navigation for Free Anatomy Exploration.
 *
 * Membership is deterministic and derived only from verified dataset metadata:
 *  - the BodyParts3D source name of each mesh (and its side-stripped "base" name),
 *  - FMA "is-a" groupings shipped in the manifest (e.g. "muscle of medial compartment of thigh"),
 *  - each mesh's bounding box, compared with skeletal landmarks measured from the same dataset
 *    (top of the femur, patella, talus, humerus, …) — see `measureLandmarks`.
 * Nothing is inferred from mesh proximity to other meshes, and no structure is invented: a curated
 * list that names something the dataset lacks simply resolves to fewer meshes.
 */

export type Side = "right" | "left";
export type SideFilter = Side | "both";

export interface PartFeatures {
  index: number;
  /** Lower-case source name, e.g. "right femoral artery". */
  name: string;
  /** Lower-case name with the side words removed, e.g. "femoral artery". */
  base: string;
  system: SystemId;
  cx: number;
  cy: number;
  cz: number;
  minY: number;
  maxY: number;
  /** Subject side from position (+x is the subject's left in this dataset). */
  side: Side | "midline";
  /** Lower-case names of the FMA groupings (see RULE_CONCEPTS) whose elements include this mesh. */
  concepts: Set<string>;
}

export interface Landmarks {
  ankle: number;
  knee: number;
  hip: number;
  pubis: number;
  shoulder: number;
  elbow: number;
  wrist: number;
  thoracicInlet: number;
  headNeck: number;
  thoraxAbdomen: number;
  abdomenPelvis: number;
}

export interface RegionNode {
  id: string;
  name: string;
  /** Limb regions can be explored one side at a time. Inherited by descendants. */
  lateral?: boolean;
  /** Preferred camera orientation when the region scene opens. */
  view?: ViewPreset;
  /** Educational record for the region or space itself (see content/records). */
  contentId?: string;
  /** Short wayfinding hint shown in navigation (not educational content). */
  hint?: string;
  children?: RegionNode[];
}

export const REGION_TREE: RegionNode[] = [
  {
    id: "head-neck",
    name: "Head and neck",
    children: [
      { id: "hn-brain", name: "Brain" },
      { id: "hn-eye", name: "Eye and orbit" },
      { id: "hn-skull", name: "Skull" },
      { id: "hn-mouth", name: "Mouth, tongue and teeth" },
      { id: "hn-neck", name: "Neck" },
    ],
  },
  {
    id: "thorax",
    name: "Thorax",
    children: [
      { id: "th-wall", name: "Thoracic wall" },
      { id: "th-heart", name: "Heart", view: "oblique" },
      { id: "th-vessels", name: "Great vessels" },
      { id: "th-lungs", name: "Lungs and airways" },
      { id: "th-mediastinum", name: "Oesophagus and thymus" },
      { id: "th-diaphragm", name: "Diaphragm" },
    ],
  },
  {
    id: "abdomen",
    name: "Abdomen",
    children: [
      { id: "ab-wall", name: "Abdominal wall" },
      { id: "ab-gi", name: "Stomach and intestines" },
      { id: "ab-hepatobiliary", name: "Liver, pancreas and spleen" },
      { id: "ab-renal", name: "Kidneys and adrenal glands" },
      { id: "ab-vessels", name: "Abdominal blood vessels" },
    ],
  },
  {
    id: "pelvis",
    name: "Pelvis and perineum",
    children: [
      { id: "pe-bony", name: "Bony pelvis" },
      { id: "pe-floor", name: "Pelvic floor and perineum" },
      { id: "pe-organs", name: "Pelvic organs" },
      { id: "pe-genitalia", name: "External genitalia" },
      { id: "pe-vessels", name: "Pelvic blood vessels" },
    ],
  },
  {
    id: "upper-limb",
    name: "Upper limb",
    lateral: true,
    children: [
      { id: "ul-shoulder", name: "Shoulder and axilla" },
      {
        id: "ul-arm",
        name: "Arm",
        children: [
          { id: "ul-arm-anterior", name: "Anterior compartment" },
          { id: "ul-arm-posterior", name: "Posterior compartment", view: "posterior" },
        ],
      },
      {
        id: "ul-forearm",
        name: "Forearm",
        children: [
          { id: "ul-forearm-anterior", name: "Anterior compartment" },
          { id: "ul-forearm-posterior", name: "Posterior compartment", view: "posterior" },
        ],
      },
      { id: "ul-hand", name: "Wrist and hand" },
    ],
  },
  {
    id: "lower-limb",
    name: "Lower limb",
    lateral: true,
    children: [
      { id: "ll-gluteal", name: "Gluteal region", view: "posterior" },
      {
        id: "ll-thigh",
        name: "Thigh",
        children: [
          { id: "ll-thigh-anterior", name: "Anterior thigh" },
          { id: "ll-thigh-medial", name: "Medial thigh" },
          { id: "ll-thigh-posterior", name: "Posterior thigh", view: "posterior" },
          {
            id: "ll-femoral-triangle",
            name: "Femoral triangle",
            contentId: "medley:femoral-triangle",
            hint: "Boundaries, floor and contents",
          },
          {
            id: "ll-adductor-canal",
            name: "Adductor canal",
            hint: "Walls and contents",
          },
        ],
      },
      { id: "ll-knee", name: "Knee", contentId: "medley:knee-joint" },
      {
        id: "ll-leg",
        name: "Leg",
        children: [
          { id: "ll-leg-anterior", name: "Anterior compartment" },
          { id: "ll-leg-lateral", name: "Lateral compartment" },
          { id: "ll-leg-posterior", name: "Posterior compartment", view: "posterior" },
        ],
      },
      { id: "ll-foot", name: "Ankle and foot" },
    ],
  },
  {
    id: "back",
    name: "Back and vertebral column",
    view: "posterior",
    children: [
      { id: "bk-column", name: "Vertebral column" },
      { id: "bk-deep", name: "Deep back muscles" },
      { id: "bk-superficial", name: "Superficial back muscles" },
    ],
  },
  {
    id: "neuro",
    name: "Neuroanatomy",
    view: "left-lateral",
    children: [
      { id: "nr-cerebrum", name: "Cerebral hemispheres" },
      { id: "nr-deep", name: "Deep grey matter and limbic structures" },
      { id: "nr-brainstem", name: "Brainstem and cerebellum" },
      { id: "nr-ventricles", name: "Ventricular system" },
      { id: "nr-cranial-nerves", name: "Cranial nerves" },
      { id: "nr-spinal", name: "Spinal cord and nerve roots" },
      {
        id: "nr-peripheral",
        name: "Peripheral nerves",
        hint: "Plexuses and limb, trunk and pelvic nerves",
      },
      { id: "nr-autonomic", name: "Sympathetic trunk and nerves" },
    ],
  },
];

/** Regions shown on the body map (neuroanatomy is reached through the navigation catalogue). */
export const BODY_MAP_REGIONS = [
  "head-neck",
  "thorax",
  "abdomen",
  "pelvis",
  "upper-limb",
  "lower-limb",
  "back",
] as const;

// ---------------------------------------------------------------------------------------------
// Membership rules

type Rule = (f: PartFeatures, l: Landmarks) => boolean;

/** FMA groupings (lower-case concept names) referenced by the rules below. */
export const RULE_CONCEPTS = new Set([
  "muscle of upper limb",
  "right upper limb",
  "left upper limb",
  "muscle of lower limb",
  "right free lower limb",
  "left free lower limb",
  "right lower limb",
  "left lower limb",
  "muscle of vertebral column",
  "postvertebral muscle",
  "deep postvertebral muscle",
  "intermediate postvertebral muscle",
  "back of thorax",
  "back of neck",
  "back of abdomen",
  "muscle of head",
  "muscle of neck",
  "heart",
  "muscle of abdomen",
  "muscle of anterior abdominal wall",
  "muscle of arm",
  "muscle of anterior compartment of arm",
  "muscle of posterior compartment of arm",
  "muscle of forearm",
  "muscle of anterior compartment of forearm",
  "muscle of posterior compartment of forearm",
  "muscle of hand",
  "gluteal muscle",
  "muscle of thigh",
  "muscle of medial compartment of thigh",
  "muscle of posterior compartment of thigh",
  "muscle of leg",
  "muscle of anterior compartment of leg",
  "muscle of lateral compartment of leg",
  "muscle of posterior compartment of leg",
  "muscle of foot",
]);

const has = (f: PartFeatures, ...concepts: string[]) => concepts.some((c) => f.concepts.has(c));
const test = (re: RegExp) => (f: PartFeatures) => re.test(f.name);
/** Fraction of the mesh's own vertical extent that lies within [lo, hi]. */
const overlap = (f: PartFeatures, lo: number, hi: number) => {
  const h = Math.max(1e-4, f.maxY - f.minY);
  return Math.max(0, Math.min(hi, f.maxY) - Math.max(lo, f.minY)) / h;
};
const baseIn = (list: string[]) => {
  const set = new Set(list);
  return (f: PartFeatures) => set.has(f.base);
};

const UL_NAME =
  /\b(scapula|clavicle|humerus|radius|ulna|scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate|metacarpal|axillary|brachial|brachii|brachialis|brachioradialis|cephalic vein|basilic|median cubital|antebrachial|palmar|thoraco-?acromial|circumflex humeral|subscapular|suprascapular|deltoid|hand|finger|thumb|wrist|forearm|pollicis|carpal|carpi|(radial|ulnar) (artery|vein|recurrent|collateral)|pectoralis major|latissimus dorsi|trapezius|(radial|ulnar|median|musculocutaneous) nerve|pectoral nerve|long thoracic|thoracodorsal|dorsal scapular|subclavian nerve|interosseous nerve of forearm)\b/;
const LL_NAME =
  /\b(femur|femoral|patella|tibia|tibial|fibula|fibular|talus|calcaneus|calcaneal|cuboid|cuneiform|metatarsal|toe|hallux|hallucis|foot|plantar|popliteal|genicular|saphenous|sural|dorsalis pedis|gluteal|perforating|thigh|leg|knee|ankle|rectus femoris|vastus|biceps femoris|gastrocnemius|sciatic|obturator nerve|branch of obturator nerve|nerve to (piriformis|quadratus femoris))\b/;
const WHOLE_BODY = /^(skin)$/;

const THORAX_NAME =
  /\b(rib|costal|sternum|manubrium|xiphoid|intercostal|thymus|azygos|hemiazygos|thoracic|pericardi|pleura|oesophag|esophag|esophagus|pulmonary|bronch|bronchial|coronary|cardiac|aorta|vena cava|brachiocephalic|subclavian|trachea|diaphragm)\b/;
const ABDOMEN_NAME =
  /\b(kidney|adrenal|suprarenal|spleen|splenic|stomach|gastric|gastro|duodenum|duodenal|jejunum|jejunal|ileum|ileal|ileocecal|colon|colic|caecum|cecum|appendix|mesoappendix|mesentery|mesenteric|mesocolon|taenia|pancreas|pancreatic|liver|hepatic|biliary|gallbladder|cystic|portal|renal|ureter|lumbar|abdominal|coeliac|celiac|linea alba|rectus abdominis|external oblique|internal oblique|transversus abdominis|quadratus lumborum|psoas|pyramidalis|caudate)\b/;
const PELVIS_NAME =
  /\b(bladder|vesical|prostate|prostatic|seminal|deferent|urethra|rectum|rectal|anal|levator ani|iliococcygeus|pubococcygeus|puborectalis|coccygeus|coccyx|sacrum|sacral|hip bone|pubic|perineal|ischiocavernosus|bulbospongiosus|penis|glans|corpus cavernosum|corpus spongiosum|testis|epididymis|internal iliac|obturator (artery|vein)|pudendal)\b/;
const BACK_NAME =
  /\b(vertebra|intervertebral|sacrum|coccyx|atlas|axis|trapezius|latissimus dorsi|rhomboid|levator scapulae|serratus posterior|erector spinae|spinalis|longissimus|iliocostalis|multifidus|rotator|semispinalis|interspinales|interspinalis|intertransversarius|splenius|rectus capitis posterior|obliquus capitis|quadratus lumborum|levatores costarum)\b/;
const BACK_CONCEPTS = [
  "muscle of vertebral column",
  "postvertebral muscle",
  "back of thorax",
  "back of neck",
  "back of abdomen",
];

function isUpperLimb(f: PartFeatures, l: Landmarks) {
  if (WHOLE_BODY.test(f.name)) return false;
  if (has(f, "muscle of upper limb", "right upper limb", "left upper limb")) return true;
  const ax = Math.abs(f.cx);
  if (UL_NAME.test(f.name) && ax > 0.06 && f.cy > 0.6 && f.cy < l.thoracicInlet + 0.03) return true;
  return ax >= 0.175 && f.cy > 0.6 && f.cy < l.thoracicInlet + 0.02;
}

function isLowerLimb(f: PartFeatures, l: Landmarks) {
  if (WHOLE_BODY.test(f.name)) return false;
  if (/hip bone|sacrum|coccyx/.test(f.name)) return false; // bony pelvis (added back as an extra)
  if (has(f, "muscle of lower limb", "right free lower limb", "left free lower limb")) return true;
  if (has(f, "right lower limb", "left lower limb")) return true;
  if (LL_NAME.test(f.name) && f.cy < l.abdomenPelvis + 0.04 && Math.abs(f.cx) < 0.2) return true;
  return (
    f.cy < l.pubis &&
    Math.abs(f.cx) > 0.025 &&
    Math.abs(f.cx) < 0.175 &&
    !["reproductive", "urinary", "integumentary"].includes(f.system)
  );
}

/** Primary top-level region (exactly one, or none for whole-body meshes such as the skin). */
export function primaryRegion(f: PartFeatures, l: Landmarks): string | null {
  if (WHOLE_BODY.test(f.name)) return null;
  if (isUpperLimb(f, l)) return "upper-limb";
  if (isLowerLimb(f, l)) return "lower-limb";
  if (f.cy > l.thoracicInlet) return "head-neck";
  if (f.system === "cardiac") return "thorax";
  if (ABDOMEN_NAME.test(f.name) && !/thoracic/.test(f.name)) return "abdomen";
  if (PELVIS_NAME.test(f.name)) return "pelvis";
  if (THORAX_NAME.test(f.name) || (f.system === "respiratory" && f.cy > 1.15)) return "thorax";
  if (f.cy > l.thoraxAbdomen) return "thorax";
  if (f.cy > l.abdomenPelvis) return "abdomen";
  return "pelvis";
}

/** Additional top-level regions for structures that genuinely belong to more than one. */
export function extraRegions(f: PartFeatures, l: Landmarks, primary: string | null): string[] {
  const out = new Set<string>();
  if (BACK_NAME.test(f.name) || has(f, ...BACK_CONCEPTS)) out.add("back");
  if (/diaphragm/.test(f.name)) out.add("thorax").add("abdomen");
  if (/\b(psoas|iliacus)\b/.test(f.name)) out.add("abdomen").add("lower-limb");
  if (/hip bone/.test(f.name)) out.add("lower-limb");
  if (/\b(pectoralis (major|minor)|serratus anterior|subclavius)\b/.test(f.name)) out.add("thorax");
  if (f.system === "nervous") out.add("neuro");
  if (f.system === "endocrine" && f.cy > l.headNeck) out.add("neuro");
  // The brachial plexus begins in the neck (roots and trunks) before entering the axilla.
  if (/brachial plexus/.test(f.name)) out.add("head-neck").add("upper-limb");
  if (/central canal of spinal cord/.test(f.name)) out.add("neuro");
  // Trunk structures spanning a boundary (e.g. the inferior vena cava, trachea) also appear in the
  // neighbouring trunk region when a substantial share of their length lies within it.
  if (primary && ["head-neck", "thorax", "abdomen", "pelvis"].includes(primary)) {
    const slabs: [string, number, number][] = [
      ["head-neck", l.thoracicInlet, 9],
      ["thorax", l.thoraxAbdomen, l.thoracicInlet],
      ["abdomen", l.abdomenPelvis, l.thoraxAbdomen],
      ["pelvis", -9, l.abdomenPelvis],
    ];
    for (const [id, lo, hi] of slabs) {
      if (id === primary) continue;
      const span = Math.max(0, Math.min(hi, f.maxY) - Math.max(lo, f.minY));
      if (span > 0.04 && overlap(f, lo, hi) >= 0.3) out.add(id);
    }
  }
  if (primary) out.delete(primary);
  return [...out];
}

const EYE =
  /\b(eye|eyeball|ocular|orbit|lacrimal|ophthalmic|ciliary|cornea|iris|lens|retina|sclera|vitreous|eyelid|tarsal plate|palpebr|nasociliary|ethmoidal nerve|frontal nerve|supra-?orbital|supratrochlear|infratrochlear|trochlear|oculomotor|abducent|optic nerve|common tendinous ring|check ligament|trochlea of|levator palpebrae)\b|\b(superior|inferior|lateral|medial) rectus$|\b(superior|inferior) oblique$|^(left|right) choroid$/;
const BRAIN =
  /cerebr|cerebell|basilar|communicating artery|choroid|pontine|thalam|hypophys|pituitary|pineal|tentorium|falx|dura|labyrinthine|striate|intracranial/;

const CRANIAL_NERVE =
  /\(cn [ivx]+\)|olfactory|optic nerve|optic chiasm|optic tract|oculomotor|trochlear|trigeminal|abducens|abducent|facial nerve|vestibul|cochlear|glossopharyngeal|vagus|accessory nerve|hypoglossal|ophthalmic|maxillary nerve|mandibular nerve|lingual nerve|alveolar nerve|mental nerve|buccal nerve|mylohyoid|ciliary|nasociliary|lacrimal nerve|frontal nerve|supratrochlear|supra-?orbital|infratrochlear|ethmoidal nerve/;
const SPINAL = /spinal cord|cauda equina|root of spinal|roots of|spinal ganglion|rami of .*nerves/;
const AUTONOMIC = /sympathetic/;

const CEREBRUM =
  /gyrus|lobule|lobe|white matter|corpus callosum|commissure|internal capsule|insula|septum of telencephalon|lamina terminalis/;
const DEEP_GREY =
  /thalamus|hypothalamus|caudate nucleus|putamen|globus pallidus|amygdala|hippocampus|fornix|mammillary|habenula|stria|geniculate|tuber cinereum/;
const BRAINSTEM = /midbrain|pons|medulla|cerebellum|colliculus|peduncle|interpeduncular/;
const VENTRICLES =
  /ventricle|aqueduct|interventricular foramen|central canal|choroid plexus|tentorium/;

const RULES: Record<string, Rule> = {
  // Head and neck
  "hn-brain": (f, l) =>
    f.cy > l.headNeck &&
    ((f.system === "nervous" && !/\bnerve\b|ganglion/.test(f.name)) ||
      f.system === "endocrine" ||
      (BRAIN.test(f.name) && !EYE.test(f.name))),
  "hn-eye": (f) => EYE.test(f.name) && !/capitis/.test(f.name),
  "hn-skull": (f, l) =>
    f.system === "skeletal" &&
    f.cy > l.headNeck - 0.03 &&
    !/tooth|molar|incisor|canine|gingiva|vertebra|hyoid|cartilage/.test(f.name),
  "hn-mouth": (f) =>
    /tooth|molar|incisor|canine|gingiva|tongue|lingual|sublingual|submandibular|parotid|palat|uvula|\blip\b/.test(
      f.name,
    ) ||
    (f.system === "muscular" && has(f, "muscle of head") && !EYE.test(f.name)),
  "hn-neck": (f, l) =>
    (f.cy <= l.headNeck && !EYE.test(f.name)) ||
    has(f, "muscle of neck") ||
    /laryn|thyroid|cricoid|arytenoid|epiglott|hyoid|pharyn|vocal|cervical|carotid|jugular/.test(
      f.name,
    ),

  // Thorax
  "th-wall": test(
    /\b(rib|costal|sternum|manubrium|xiphoid|intercostal|internal thoracic|subcostal|transversus thoracis|serratus anterior|pectoralis|subclavius|lateral thoracic)\b|body of sternum/,
  ),
  "th-heart": (f) =>
    f.system === "cardiac" ||
    has(f, "heart") ||
    /coronary|cardiac vein|interventricular branch|marginal branch|conus|atrial branch|ventricular branch|sinoatrial|atrioventricular|diagonal branch|coronary sinus/.test(
      f.name,
    ),
  "th-vessels": (f) =>
    /\b(aorta|pulmonary trunk|pulmonary artery|pulmonary vein|vena cava|brachiocephalic|azygos|hemiazygos)\b/.test(
      f.name,
    ) && !/abdominal|branch/.test(f.name),
  "th-lungs": (f) => f.system === "respiratory" || /bronch/.test(f.name),
  "th-mediastinum": test(/esophag|oesophag|thymus|thoracic duct/),
  "th-diaphragm": test(/diaphragm/),

  // Abdomen
  // Named muscles and vessels only: the FMA "wall of abdomen" grouping also contains the lumbar
  // vertebrae, sacrum and hip bone, which students expect under the back and pelvis instead.
  "ab-wall": (f) =>
    has(f, "muscle of abdomen", "muscle of anterior abdominal wall") ||
    /linea alba|rectus abdominis|external oblique|internal oblique|transversus abdominis|pyramidalis|quadratus lumborum|psoas|iliacus|epigastric/.test(
      f.name,
    ),
  "ab-gi": (f) =>
    /stomach|duodenum|jejunum|ileum|ileocecal|colon|caecum|cecum|appendix|mesoappendix|mesentery|mesocolon|taenia|esophag/.test(
      f.name,
    ) && !/artery|vein/.test(f.name),
  "ab-hepatobiliary": test(
    /liver|hepatic|biliary|gallbladder|cystic|pancrea|portal|spleen|splenic/,
  ),
  "ab-renal": test(/kidney|renal|ureter|adrenal|suprarenal/),
  "ab-vessels": (f) => f.system === "arterial" || f.system === "venous",

  // Pelvis and perineum
  "pe-bony": test(/hip bone|sacrum|coccyx|pubic symphysis/),
  "pe-floor": test(
    /levator ani|iliococcygeus|pubococcygeus|puborectalis|coccygeus|perine|anal sphincter|ischiocavernosus|bulbospongiosus|sphincter urethrae/,
  ),
  "pe-organs": test(/bladder|prostate|seminal|deferent|urethra|rectum|ureter/),
  "pe-genitalia": test(/penis|glans|corpus cavernosum|corpus spongiosum|testis|epididymis/),
  "pe-vessels": (f) => f.system === "arterial" || f.system === "venous",

  // Upper limb
  "ul-shoulder": (f, l) =>
    /scapula|clavicle|deltoid|supraspinatus|infraspinatus|teres (major|minor)|subscapularis|axillary|thoraco-?acromial|circumflex humeral|subscapular|suprascapular|pectoral|serratus anterior|subclavius|trapezius|latissimus|rhomboid|levator scapulae|brachial plexus|long thoracic|thoracodorsal|dorsal scapular|subclavian nerve/.test(
      f.name,
    ) || f.cy > l.shoulder - 0.05,
  "ul-arm": (f, l) =>
    has(f, "muscle of arm") ||
    /humerus|brachii|brachialis|coracobrachialis|brachial/.test(f.name) ||
    overlap(f, l.elbow + 0.02, l.shoulder - 0.03) >= 0.4,
  "ul-arm-anterior": (f) =>
    has(f, "muscle of anterior compartment of arm") ||
    /biceps brachii|brachialis|coracobrachialis|brachial artery|brachial vein|musculocutaneous nerve/.test(
      f.name,
    ) ||
    /^(humerus|median nerve|ulnar nerve)$/.test(f.base),
  "ul-arm-posterior": (f) =>
    has(f, "muscle of posterior compartment of arm") ||
    /triceps brachii|anconeus|deep brachial|lateral brachial cutaneous|posterior antebrachial cutaneous/.test(
      f.name,
    ) ||
    /^(humerus|radial nerve)$/.test(f.base),
  "ul-forearm": (f, l) =>
    has(f, "muscle of forearm") ||
    /\b(radius|ulna)\b|interosseous membrane of forearm|antebrachial/.test(f.name) ||
    overlap(f, l.wrist + 0.01, l.elbow + 0.03) >= 0.3,
  "ul-forearm-anterior": (f) =>
    has(f, "muscle of anterior compartment of forearm") ||
    /(radial|ulnar) (artery|vein)|anterior interosseous|\b(median|ulnar) nerve$|branches of (median|ulnar) nerve|superficial branch of radial nerve|lateral antebrachial cutaneous/.test(
      f.name,
    ) ||
    /^(radius|ulna|interosseous membrane of forearm)$/.test(f.base),
  "ul-forearm-posterior": (f) =>
    has(f, "muscle of posterior compartment of forearm") ||
    /posterior interosseous|deep branch of radial nerve|posterior antebrachial cutaneous/.test(
      f.name,
    ) ||
    /^(radius|ulna|interosseous membrane of forearm)$/.test(f.base),
  "ul-hand": (f, l) =>
    has(f, "muscle of hand") ||
    /scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate|metacarpal|of hand|finger|thumb|palmar|flexor retinaculum|digital branches|dorsal branch of ulnar|(deep|superficial) branch of ulnar/.test(
      f.name,
    ) ||
    f.cy < l.wrist + 0.01,

  // Lower limb
  "ll-gluteal": (f) =>
    has(f, "gluteal muscle") ||
    /gluteal|piriformis|gemellus|quadratus femoris|obturator internus|tensor fasciae latae|sciatic nerve|posterior femoral cutaneous/.test(
      f.name,
    ),
  "ll-thigh": (f, l) =>
    has(f, "muscle of thigh") ||
    /rectus femoris|vastus|biceps femoris|sartorius|iliotibial tract/.test(f.name) ||
    (overlap(f, l.knee + 0.05, l.hip) >= 0.3 &&
      !has(f, "gluteal muscle") &&
      !/gluteal|psoas|iliacus/.test(f.name)),
  "ll-thigh-anterior": baseIn([
    "sartorius",
    "rectus femoris",
    "vastus lateralis",
    "vastus medialis",
    "vastus intermedius",
    "iliacus",
    "psoas major",
    "pectineus",
    "femoral artery",
    "femoral vein",
    "lateral circumflex femoral artery",
    "descending branch of lateral circumflex femoral artery",
    "descending genicular artery",
    "great saphenous vein",
    "femoral nerve",
    "anterior cutaneous branches of femoral nerve",
    "saphenous nerve",
    "lateral femoral cutaneous nerve",
    "femur",
    "patella",
    "hip bone",
  ]),
  "ll-thigh-medial": (f) =>
    has(f, "muscle of medial compartment of thigh") ||
    /^(obturator externus|obturator vein|obturator nerve|anterior branch of obturator nerve|posterior branch of obturator nerve|femur|hip bone)$/.test(
      f.base,
    ),
  "ll-thigh-posterior": (f, l) =>
    has(f, "muscle of posterior compartment of thigh") ||
    /biceps femoris/.test(f.name) ||
    /^(sciatic nerve|posterior femoral cutaneous nerve|femur|hip bone)$/.test(f.base) ||
    // The dataset also has "perforating" vessels in the foot; keep only the thigh's.
    (/^set of perforating (arteries|veins)$/.test(f.base) && f.cy > l.knee),
  "ll-femoral-triangle": baseIn([
    // Boundaries (the inguinal ligament is not modelled in this dataset)
    "sartorius",
    "adductor longus",
    // Floor
    "iliacus",
    "psoas major",
    "pectineus",
    // Contents (the femoral nerve comes from the Z-Anatomy supplement)
    "femoral nerve",
    "femoral branch of genitofemoral nerve",
    "femoral artery",
    "femoral vein",
    "great saphenous vein",
    "superficial epigastric artery",
    "lateral circumflex femoral artery",
    "deep femoral vein",
    // Skeletal context
    "femur",
    "hip bone",
  ]),
  "ll-adductor-canal": baseIn([
    "sartorius",
    "vastus medialis",
    "adductor longus",
    "adductor magnus",
    "femoral artery",
    "femoral vein",
    "descending genicular artery",
    "saphenous nerve",
    "femur",
  ]),
  "ll-knee": (f, l) =>
    /patella|genicular|popliteal|popliteus|menisc|cruciate|^(right|left) (tibial|common fibular) nerve$|infrapatellar/.test(
      f.name,
    ) ||
    /^(femur|tibia|fibula)$/.test(f.base) ||
    overlap(f, l.knee - 0.06, l.knee + 0.06) >= 0.4,
  "ll-leg": (f, l) =>
    has(f, "muscle of leg") ||
    /\b(tibia|fibula|tibial|fibular|soleus|gastrocnemius|plantaris|popliteus|sural)\b|interosseous membrane of leg|calcaneal tendon/.test(
      f.name,
    ) ||
    overlap(f, l.ankle + 0.02, l.knee - 0.04) >= 0.3,
  "ll-leg-anterior": (f) =>
    has(f, "muscle of anterior compartment of leg") ||
    /anterior tibial|deep fibular nerve/.test(f.name) ||
    /^(tibia|fibula|interosseous membrane of leg)$/.test(f.base),
  "ll-leg-lateral": (f) =>
    has(f, "muscle of lateral compartment of leg") ||
    /superficial fibular nerve$|^(right|left) common fibular nerve$/.test(f.name) ||
    /^(tibia|fibula)$/.test(f.base),
  "ll-leg-posterior": (f) =>
    has(f, "muscle of posterior compartment of leg") ||
    /gastrocnemius|calcaneal tendon|posterior tibial|fibular (artery|vein)|tibial nerve|sural/.test(
      f.name,
    ) ||
    /^(tibia|fibula|interosseous membrane of leg)$/.test(f.base),
  "ll-foot": (f, l) =>
    has(f, "muscle of foot") ||
    /\b(foot|toe|hallux|hallucis|calcaneus|talus|navicular|cuboid|cuneiform|metatarsal|plantar|dorsalis pedis|long plantar ligament)\b/.test(
      f.name,
    ) ||
    f.cy < l.ankle + 0.03,

  // Back
  "bk-column": test(/vertebra|intervertebral|sacrum|coccyx|^atlas$|^axis$/),
  "bk-deep": (f) =>
    has(
      f,
      "muscle of vertebral column",
      "postvertebral muscle",
      "deep postvertebral muscle",
      "intermediate postvertebral muscle",
    ) ||
    /erector spinae|spinalis|longissimus|iliocostalis|multifidus|rotator|semispinalis|interspinal|intertransvers|splenius|rectus capitis posterior|obliquus capitis|quadratus lumborum|levatores costarum/.test(
      f.name,
    ),
  "bk-superficial": test(/trapezius|latissimus dorsi|rhomboid|levator scapulae|serratus posterior/),

  // Neuroanatomy
  "nr-cerebrum": (f) => CEREBRUM.test(f.name) && !VENTRICLES.test(f.name) && !/spinal/.test(f.name),
  "nr-deep": (f) => DEEP_GREY.test(f.name),
  "nr-brainstem": (f) => BRAINSTEM.test(f.name),
  "nr-ventricles": (f) => VENTRICLES.test(f.name),
  "nr-cranial-nerves": (f) => CRANIAL_NERVE.test(f.name),
  "nr-spinal": (f) => SPINAL.test(f.name) && !/brachial plexus/.test(f.name),
  "nr-autonomic": (f) => AUTONOMIC.test(f.name),
  "nr-peripheral": (f) =>
    f.system === "nervous" &&
    /nerve|plexus|branch|division of|cord of/.test(f.name) &&
    !CRANIAL_NERVE.test(f.name) &&
    !SPINAL.test(f.name) &&
    !AUTONOMIC.test(f.name),
};

/** Regions whose scene adds a small skeletal/visceral context outside the parent's membership. */
const CROSS_PARENT = new Set([
  "ll-thigh-anterior",
  "ll-thigh-medial",
  "ll-thigh-posterior",
  "ll-femoral-triangle",
  "ll-adductor-canal",
]);

export interface RegionIndex {
  nodes: Map<string, RegionNode>;
  parent: Map<string, string | undefined>;
  /** Part indices per region (all sides). */
  parts: Map<string, number[]>;
  /** Most specific regions per part. */
  partRegions: string[][];
  /** Every region (including ancestors) per part. */
  partRegionsAll: Set<string>[];
}

export function walkRegions(
  nodes: RegionNode[],
  visit: (node: RegionNode, parent?: RegionNode) => void,
  parent?: RegionNode,
) {
  for (const n of nodes) {
    visit(n, parent);
    if (n.children) walkRegions(n.children, visit, n);
  }
}

export function buildRegionIndex(features: PartFeatures[], l: Landmarks): RegionIndex {
  const nodes = new Map<string, RegionNode>();
  const parent = new Map<string, string | undefined>();
  walkRegions(REGION_TREE, (n, p) => {
    nodes.set(n.id, n);
    parent.set(n.id, p?.id);
  });
  const sets = new Map<string, Set<number>>();
  for (const id of nodes.keys()) sets.set(id, new Set());
  for (const f of features) {
    const primary = primaryRegion(f, l);
    const tops = primary ? [primary, ...extraRegions(f, l, primary)] : [];
    if (!primary && (f.system === "nervous" || f.system === "endocrine")) tops.push("neuro");
    for (const t of tops) sets.get(t)?.add(f.index);
  }
  // Children are evaluated against the parent membership — except curated scenes, whose explicit
  // name lists may include context from a neighbouring region (hip bone, psoas major, the
  // superficial epigastric artery that crosses the inguinal ligament).
  const allTop = new Set(features.map((f) => f.index));
  walkRegions(REGION_TREE, (n, p) => {
    if (!p) return;
    const rule = RULES[n.id];
    if (!rule) return;
    const pool = CROSS_PARENT.has(n.id) ? allTop : sets.get(p.id)!;
    const target = sets.get(n.id)!;
    for (const i of pool) if (rule(features[i]!, l)) target.add(i);
  });
  const parts = new Map<string, number[]>();
  sets.forEach((s, id) =>
    parts.set(
      id,
      [...s].sort((a, b) => a - b),
    ),
  );
  const partRegionsAll = features.map(() => new Set<string>());
  sets.forEach((s, id) => s.forEach((i) => partRegionsAll[i]!.add(id)));
  const partRegions = partRegionsAll.map((all) => {
    const list = [...all];
    return list.filter((id) => !list.some((other) => isAncestor(parent, id, other)));
  });
  return { nodes, parent, parts, partRegions, partRegionsAll };
}

/** True when `ancestor` is a strict ancestor of `id`. */
export function isAncestor(
  parent: Map<string, string | undefined>,
  ancestor: string,
  id: string,
): boolean {
  let p = parent.get(id);
  while (p) {
    if (p === ancestor) return true;
    p = parent.get(p);
  }
  return false;
}

export function regionPath(parent: Map<string, string | undefined>, id: string): string[] {
  const out = [id];
  let p = parent.get(id);
  while (p) {
    out.unshift(p);
    p = parent.get(p);
  }
  return out;
}

export function isLateralRegion(index: RegionIndex, id: string) {
  return regionPath(index.parent, id).some((r) => index.nodes.get(r)?.lateral);
}

/** Landmark heights measured from the dataset's own bones, with documented fallbacks. */
export function measureLandmarks(features: PartFeatures[]): Landmarks {
  const find = (name: string) => features.find((f) => f.name === name);
  const top = (name: string, fallback: number) => find(name)?.maxY ?? fallback;
  const bottom = (name: string, fallback: number) => find(name)?.minY ?? fallback;
  const centre = (name: string, fallback: number) => find(name)?.cy ?? fallback;
  return {
    ankle: top("right talus", 0.081),
    knee: centre("right patella", 0.46),
    hip: top("right femur", 0.912),
    pubis: bottom("right hip bone", 0.83),
    shoulder: top("right humerus", 1.415),
    elbow: bottom("right humerus", 1.107),
    wrist: bottom("right radius", 0.884),
    // Thoracic inlet ≈ the top of the first rib; above it lies the neck.
    thoracicInlet: top("right first rib", 1.449) - 0.004,
    // The mandible's lower border separates the head from the neck.
    headNeck: bottom("mandible", 1.5) + 0.025,
    // Between the diaphragm's dome and the costal margin; organ rules refine it.
    thoraxAbdomen: 1.235,
    // Pelvic inlet: between the sacral promontory and the top of the pubic symphysis.
    abdomenPelvis: 0.96,
  };
}
