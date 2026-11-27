import { isAuthoredModule, type ModuleDef, type PathwayDef } from "../schema";
import { FEMORAL_TRIANGLE_MODULE } from "./femoral-triangle";

/**
 * Pathways catalogue. Planned pathways and modules are listed so students can see what is coming,
 * but they are clearly marked and never openable — no placeholder lessons exist.
 */

export const LOWER_LIMB: PathwayDef = {
  id: "lower-limb",
  title: "Lower Limb Anatomy",
  category: "lower-limb",
  description:
    "From the gluteal region to the foot: the regions, compartments, joints and neurovascular pathways of the lower limb.",
  overview:
    "Work region by region down the limb. Each module follows the same four stages — Discover, Interact, Apply and Test Yourself — and you can enter any stage, skip ahead or revisit whenever you like.",
  illustration: "lower-limb",
  regionLabel: "Lower limb",
  systems: ["Musculoskeletal", "Neurovascular"],
  difficulty: "intermediate",
  status: "draft",
  version: "0.1.0",
  outcomes: [
    "Describe the boundaries, contents and relationships of the main regions of the lower limb.",
    "Trace the major nerves and vessels from the trunk into the limb.",
    "Explain the functional groups of muscles and the nerves that supply them.",
    "Apply regional anatomy to common injuries and clinical presentations.",
  ],
  scope: ["Gluteal region", "Thigh", "Hip", "Knee", "Leg", "Ankle and foot"],
  modules: [
    {
      id: "gluteal-posterior-thigh",
      title: "Gluteal region and posterior thigh",
      description: "Gluteal muscles, the sciatic nerve and the hamstrings.",
      status: "planned",
    },
    FEMORAL_TRIANGLE_MODULE,
    {
      id: "adductor-canal-medial-thigh",
      title: "Adductor canal and medial thigh",
      description: "The adductor canal, the adductor compartment and the obturator nerve.",
      status: "planned",
    },
    {
      id: "hip-joint",
      title: "Hip joint",
      description:
        "Articular surfaces, capsule and ligaments, movements and blood supply of the femoral head.",
      status: "planned",
    },
    {
      id: "popliteal-fossa-knee",
      title: "Popliteal fossa and knee joint",
      description: "Boundaries and contents of the popliteal fossa, and the knee joint.",
      status: "planned",
    },
    {
      id: "leg-compartments",
      title: "Leg compartments and neurovascular supply",
      description: "Anterior, lateral and posterior compartments with their nerves and vessels.",
      status: "planned",
    },
    {
      id: "ankle-foot",
      title: "Ankle and foot",
      description: "The ankle joint, arches, and the neurovascular supply of the foot.",
      status: "planned",
    },
  ],
};

const planned = (
  id: string,
  title: string,
  category: PathwayDef["category"],
  illustration: PathwayDef["illustration"],
  regionLabel: string,
  systems: string[],
  description: string,
  scope: string[],
): PathwayDef => ({
  id,
  title,
  category,
  description,
  overview: description,
  illustration,
  regionLabel,
  systems,
  status: "planned",
  version: "0.0.0",
  outcomes: [],
  scope,
  modules: [],
});

export const PATHWAYS: PathwayDef[] = [
  LOWER_LIMB,
  planned(
    "upper-limb",
    "Upper Limb Anatomy",
    "upper-limb",
    "upper-limb",
    "Upper limb",
    ["Musculoskeletal", "Neurovascular"],
    "The shoulder, axilla, arm, forearm, wrist and hand, with the brachial plexus.",
    ["Shoulder", "Axilla", "Arm", "Forearm", "Wrist", "Hand"],
  ),
  planned(
    "thorax",
    "Thorax",
    "thorax",
    "thorax",
    "Thorax",
    ["Cardiovascular", "Respiratory"],
    "The thoracic wall, lungs and pleura, mediastinum and heart.",
    ["Thoracic wall", "Lungs", "Pleura", "Mediastinum", "Heart"],
  ),
  planned(
    "abdomen-pelvis",
    "Abdomen and Pelvis",
    "abdomen-pelvis",
    "abdomen-pelvis",
    "Abdomen and pelvis",
    ["Digestive", "Urogenital"],
    "The abdominal wall, abdominal viscera, pelvis and perineum.",
    ["Abdominal wall", "Viscera", "Pelvis", "Perineum"],
  ),
  planned(
    "head-neck",
    "Head and Neck",
    "head-neck",
    "head-neck",
    "Head and neck",
    ["Musculoskeletal", "Neurovascular"],
    "The skull, face and scalp, oral cavity and the regions of the neck.",
    ["Skull", "Face", "Scalp", "Oral cavity", "Cervical regions"],
  ),
  planned(
    "back",
    "Back and Vertebral Column",
    "back",
    "back",
    "Back",
    ["Musculoskeletal", "Nervous"],
    "Vertebrae and joints of the column, back muscles and the vertebral canal.",
    ["Vertebral column", "Back muscles", "Vertebral canal"],
  ),
  planned(
    "neuroanatomy",
    "Neuroanatomy",
    "neuroanatomy",
    "neuro",
    "Nervous system",
    ["Nervous"],
    "The brain, spinal cord, meninges and the major neural pathways.",
    ["Brain", "Spinal cord", "Meninges", "Neural pathways"],
  ),
];

export function findPathway(id: string): PathwayDef | undefined {
  return PATHWAYS.find((p) => p.id === id);
}

export function findModule(pathwayId: string, moduleId: string): ModuleDef | undefined {
  const m = findPathway(pathwayId)?.modules.find((x) => x.id === moduleId);
  return m && isAuthoredModule(m) ? m : undefined;
}

/** The next authored module in the pathway after `moduleId`, if any. */
export function nextModule(pathwayId: string, moduleId: string): ModuleDef | undefined {
  const p = findPathway(pathwayId);
  if (!p) return undefined;
  const i = p.modules.findIndex((m) => m.id === moduleId);
  return p.modules.slice(i + 1).find(isAuthoredModule);
}

/** Pathways with at least one module students can open. */
export const isPathwayAvailable = (p: PathwayDef) =>
  p.status !== "planned" && p.modules.some(isAuthoredModule);
