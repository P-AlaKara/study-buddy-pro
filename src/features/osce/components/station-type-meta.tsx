import {
  ArrowRightLeft,
  BrainCircuit,
  ChartSpline,
  MessageCircleHeart,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import type { OsceMode, OsceStationType } from "../schema.js";

export interface StationTypeMeta {
  type: OsceStationType;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  /** Soft pastel surface + ink for icon tiles. */
  tile: string;
  /** Header gradient for library pages. */
  hero: string;
  assessed: string[];
}

export const STATION_TYPE_META: Record<OsceStationType, StationTypeMeta> = {
  history_taking: {
    type: "history_taking",
    label: "History Taking",
    shortLabel: "History",
    description: "Interview a simulated patient, uncover relevant symptoms and identify red flags.",
    icon: Stethoscope,
    tile: "bg-blue-soft text-sky-800",
    hero: "from-blue-soft via-card to-lavender-soft",
    assessed: [
      "Structured, focused questioning",
      "Red flags and relevant risk factors",
      "Rapport and the patient's perspective",
    ],
  },
  communication: {
    type: "communication",
    label: "Communication & Counselling",
    shortLabel: "Counselling",
    description:
      "Explain, counsel, obtain consent and respond to a patient's emotions and concerns.",
    icon: MessageCircleHeart,
    tile: "bg-pink-soft text-rose-800",
    hero: "from-pink-soft via-card to-peach/40",
    assessed: [
      "Clear, staged explanation",
      "Empathy and response to emotion",
      "Shared planning and checking understanding",
    ],
  },
  data_interpretation: {
    type: "data_interpretation",
    label: "Data Interpretation",
    shortLabel: "Data",
    description:
      "Interpret laboratory results, ECGs, imaging and other investigations systematically.",
    icon: ChartSpline,
    tile: "bg-yellow-soft text-amber-900",
    hero: "from-yellow-soft via-card to-mint-soft",
    assessed: [
      "Systematic interpretation",
      "Recognition of important abnormalities",
      "Clinical significance and next steps",
    ],
  },
  clinical_reasoning: {
    type: "clinical_reasoning",
    label: "Clinical Reasoning & Management",
    shortLabel: "Reasoning",
    description: "Prioritise, investigate and manage a time-sensitive clinical problem.",
    icon: BrainCircuit,
    tile: "bg-lavender-soft text-violet-800",
    hero: "from-lavender-soft via-card to-blue-soft",
    assessed: [
      "Differential diagnosis",
      "Prioritisation and investigations",
      "Management plan and patient safety",
    ],
  },
  handover: {
    type: "handover",
    label: "Clinical Handover & Case Presentation",
    shortLabel: "Handover",
    description:
      "Hand over to a receiving clinician using SBAR, or present a case on a ward round.",
    icon: ArrowRightLeft,
    tile: "bg-mint-soft text-emerald-800",
    hero: "from-mint-soft via-card to-yellow-soft",
    assessed: [
      "Completeness and organisation",
      "Clinical accuracy and prioritisation",
      "Clear recommendations",
    ],
  },
};

export const STATION_TYPE_ORDER: OsceStationType[] = [
  "history_taking",
  "communication",
  "data_interpretation",
  "clinical_reasoning",
  "handover",
];

export const MODE_COPY: Record<OsceMode, { label: string; detail: string }> = {
  learn: { label: "Learn", detail: "Coaching as you go, relaxed clock and teaching points." },
  practice: { label: "Practice", detail: "Timed, with up to three hints. Feedback at the end." },
  exam: { label: "Exam", detail: "Strict timing, no hints, feedback only after the station." },
};

export function isOsceStationType(value: string): value is OsceStationType {
  return value in STATION_TYPE_META;
}
