import { assertValidTaskStation } from "../../task-validator.js";
import { FEVER_CONFUSION_STATION, POSTPARTUM_HAEMORRHAGE_STATION } from "./clinical-reasoning.js";
import {
  ABG_DKA_STATION,
  CHEST_PAIN_IMAGING_STATION,
  FBC_ANAEMIA_STATION,
} from "./data-interpretation.js";
import { PNEUMONIA_PRESENTATION_STATION, POSTOP_SBAR_STATION } from "./handover.js";

/** Data Interpretation, Clinical Reasoning and Handover stations. */
export const OSCE_TASK_STATIONS = [
  FBC_ANAEMIA_STATION,
  CHEST_PAIN_IMAGING_STATION,
  ABG_DKA_STATION,
  FEVER_CONFUSION_STATION,
  POSTPARTUM_HAEMORRHAGE_STATION,
  POSTOP_SBAR_STATION,
  PNEUMONIA_PRESENTATION_STATION,
] as const;

for (const station of OSCE_TASK_STATIONS) assertValidTaskStation(station);
