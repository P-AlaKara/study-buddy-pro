import { assertValidOsceStation } from "../validator.js";
import { CHEST_TIGHTNESS_STATION } from "./chest-tightness-on-the-stairs.js";
import { FEVER_YOUNG_CHILD_STATION } from "./fever-in-a-young-child.js";
import { NEW_HIV_DIAGNOSIS_STATION } from "./new-hiv-diagnosis.js";
import { NEW_TYPE_2_DIABETES_STATION } from "./new-type-2-diabetes.js";
import { RIGHT_LOWER_ABDOMINAL_PAIN_STATION } from "./right-lower-abdominal-pain.js";

/** Conversation stations (History Taking and Communication & Counselling). */
export const OSCE_STATIONS = [
  CHEST_TIGHTNESS_STATION,
  RIGHT_LOWER_ABDOMINAL_PAIN_STATION,
  FEVER_YOUNG_CHILD_STATION,
  NEW_HIV_DIAGNOSIS_STATION,
  NEW_TYPE_2_DIABETES_STATION,
] as const;

for (const station of OSCE_STATIONS) assertValidOsceStation(station);

export {
  CHEST_TIGHTNESS_STATION,
  FEVER_YOUNG_CHILD_STATION,
  NEW_HIV_DIAGNOSIS_STATION,
  NEW_TYPE_2_DIABETES_STATION,
  RIGHT_LOWER_ABDOMINAL_PAIN_STATION,
};
