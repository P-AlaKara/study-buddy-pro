import { isAuthoredModule, type ModuleDef, type PathwayDef } from "../schema";
import { ADDUCTOR_CANAL_MEDIAL_THIGH_MODULE } from "./adductor-canal-medial-thigh";
import { ANKLE_FOOT_MODULE } from "./ankle-foot";
import { FEMORAL_TRIANGLE_MODULE } from "./femoral-triangle";
import { GLUTEAL_POSTERIOR_THIGH_MODULE } from "./gluteal-posterior-thigh";
import { HIP_JOINT_MODULE } from "./hip-joint";
import { LEG_COMPARTMENTS_MODULE } from "./leg-compartments";
import { POPLITEAL_FOSSA_KNEE_MODULE } from "./popliteal-fossa-knee";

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
  status: "published",
  version: "1.0.0",
  outcomes: [
    "Describe the boundaries, contents and relationships of the main regions of the lower limb.",
    "Trace the major nerves and vessels from the trunk into the limb.",
    "Explain the functional groups of muscles and the nerves that supply them.",
    "Apply regional anatomy to common injuries and clinical presentations.",
  ],
  scope: ["Gluteal region", "Thigh", "Hip", "Knee", "Leg", "Ankle and foot"],
  modules: [
    GLUTEAL_POSTERIOR_THIGH_MODULE,
    FEMORAL_TRIANGLE_MODULE,
    ADDUCTOR_CANAL_MEDIAL_THIGH_MODULE,
    HIP_JOINT_MODULE,
    POPLITEAL_FOSSA_KNEE_MODULE,
    LEG_COMPARTMENTS_MODULE,
    ANKLE_FOOT_MODULE,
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
