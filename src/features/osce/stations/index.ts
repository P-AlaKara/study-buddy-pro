import { assertValidOsceStation } from "../validator.js";
import { BREAKING_BAD_NEWS_BREAST_STATION } from "./breaking-bad-news-breast.js";
import { BREATHLESS_SWOLLEN_ANKLES_STATION } from "./breathless-with-swollen-ankles.js";
import { CHEST_TIGHTNESS_STATION } from "./chest-tightness-on-the-stairs.js";
import { COLLAPSE_ON_THE_PITCH_STATION } from "./collapse-on-the-pitch.js";
import { FEVER_YOUNG_CHILD_STATION } from "./fever-in-a-young-child.js";
import { HEADACHE_IN_PREGNANCY_STATION } from "./headache-in-pregnancy.js";
import { HOT_SWOLLEN_KNEE_STATION } from "./hot-swollen-knee.js";
import { LOW_MOOD_RISK_STATION } from "./low-mood-risk-assessment.js";
import { NEW_HIV_DIAGNOSIS_STATION } from "./new-hiv-diagnosis.js";
import { NEW_TYPE_2_DIABETES_STATION } from "./new-type-2-diabetes.js";
import { PALPITATIONS_WEIGHT_LOSS_STATION } from "./palpitations-and-weight-loss.js";
import { PERSISTENT_COUGH_STATION } from "./persistent-cough.js";
import { POSTMENOPAUSAL_BLEEDING_STATION } from "./postmenopausal-bleeding.js";
import { RIGHT_LOWER_ABDOMINAL_PAIN_STATION } from "./right-lower-abdominal-pain.js";
import { SMOKING_CESSATION_STATION } from "./smoking-cessation.js";
import { SUDDEN_SEVERE_HEADACHE_STATION } from "./sudden-severe-headache.js";
import { THIRST_WEIGHT_LOSS_STATION } from "./thirst-and-weight-loss.js";
import { TIRED_ALL_THE_TIME_STATION } from "./tired-all-the-time.js";
import { VACCINE_HESITANT_PARENT_STATION } from "./vaccine-hesitant-parent.js";
import { WHEEZY_CHILD_STATION } from "./wheezy-child.js";

/** Conversation stations (History Taking and Communication & Counselling), grouped by type in ID order. */
export const OSCE_STATIONS = [
  CHEST_TIGHTNESS_STATION,
  RIGHT_LOWER_ABDOMINAL_PAIN_STATION,
  FEVER_YOUNG_CHILD_STATION,
  BREATHLESS_SWOLLEN_ANKLES_STATION,
  SUDDEN_SEVERE_HEADACHE_STATION,
  PERSISTENT_COUGH_STATION,
  THIRST_WEIGHT_LOSS_STATION,
  TIRED_ALL_THE_TIME_STATION,
  HOT_SWOLLEN_KNEE_STATION,
  PALPITATIONS_WEIGHT_LOSS_STATION,
  COLLAPSE_ON_THE_PITCH_STATION,
  POSTMENOPAUSAL_BLEEDING_STATION,
  HEADACHE_IN_PREGNANCY_STATION,
  WHEEZY_CHILD_STATION,
  LOW_MOOD_RISK_STATION,
  NEW_HIV_DIAGNOSIS_STATION,
  NEW_TYPE_2_DIABETES_STATION,
  BREAKING_BAD_NEWS_BREAST_STATION,
  SMOKING_CESSATION_STATION,
  VACCINE_HESITANT_PARENT_STATION,
] as const;

for (const station of OSCE_STATIONS) assertValidOsceStation(station);
