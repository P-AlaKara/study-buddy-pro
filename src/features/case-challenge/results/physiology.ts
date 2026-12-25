import { clamp, type RuntimeVitals } from "../live-results.js";
import type { ReadAnalyte } from "./analytes.js";
import { shock, type ConditionContext } from "./conditions.js";

/*
 * What the patient's live vital signs say about results nobody wrote: gases
 * follow breathing and oxygen, lactate follows blood pressure, and an
 * examination of someone in shock does not read as normal.
 */

/** Arterial oxygen (kPa) for a saturation (%): Severinghaus, inverted by Ellis. */
function oxygenTension(spo2: number): number {
  const saturation = clamp(spo2, 40, 97.5) / 100;
  const a = 11700 / (1 / saturation - 1);
  const b = Math.sqrt(50 ** 3 + a ** 2);
  const mmHg = Math.cbrt(a + b) + Math.cbrt(a - b);
  return mmHg / 7.5;
}

/** A value set by physiology, or null when vital signs say nothing about it. */
export function physiologyValue(
  id: string,
  context: ConditionContext,
  read: ReadAnalyte,
  baseline: number,
): number | null {
  const { vitals } = context;
  switch (id) {
    case "pao2":
      return Math.min(oxygenTension(vitals.spo2), 12.9);
    case "paco2":
      // Fast breathing blows carbon dioxide off.
      return clamp(5.3 - 0.11 * (vitals.rr - 16), 3.1, 7.5);
    case "lactate": {
      const severity = shock(context);
      return severity < 0.15 ? null : baseline + 3.4 * severity;
    }
    case "bicarbonate": {
      const lactate = read("lactate");
      return lactate === null || lactate <= 2.2 ? null : baseline - (lactate - 1.5) * 1.1;
    }
    case "ph": {
      const [bicarbonate, paco2] = [read("bicarbonate"), read("paco2")];
      if (bicarbonate === null || paco2 === null) return null;
      return 6.1 + Math.log10(bicarbonate / (0.2256 * paco2));
    }
    default:
      return null;
  }
}

/** Findings that follow from vital signs alone. Null keeps the normal finding. */
export function physiologyFinding(
  componentId: string,
  vitals: RuntimeVitals,
  context: ConditionContext,
): string | null {
  const severity = shock(context);
  const fast = vitals.hr >= 100;
  switch (componentId) {
    case "ex.general.appearance":
      if (vitals.systolicBp < 88) return "Pale, clammy and drowsy.";
      if (vitals.spo2 < 88) return "Distressed, with blue lips.";
      if (vitals.rr >= 25) return "Alert but breathing fast and visibly unwell.";
      return null;
    case "ex.general.hands":
      if (severity >= 0.45) return "Cold, clammy hands. Capillary refill 5 seconds.";
      if (severity >= 0.25) return "Cool hands. Capillary refill 3 seconds.";
      if (vitals.spo2 < 85) return "Blue fingertips. Capillary refill 2 seconds.";
      return null;
    case "ex.cardiovascular.pulse":
      if (severity >= 0.25) return "Weak, thready pulse at {hr} bpm.";
      if (fast) return "Regular, fast pulse at {hr} bpm.";
      return null;
    case "ex.cardiovascular.postural_bp":
      if (severity >= 0.1) {
        return "Lying {bp} mmHg, sitting {sbp-24}/{dbp-12} mmHg. A significant postural drop, with dizziness.";
      }
      return null;
    case "ex.vascular.pulses":
      if (severity >= 0.45) return "Foot pulses are difficult to feel on both sides.";
      return null;
    case "ex.respiratory.inspection":
      if (vitals.rr >= 30) {
        return "Respiratory rate {rr}/min, using accessory muscles and speaking in short phrases.";
      }
      if (vitals.rr >= 21) {
        return "Respiratory rate {rr}/min. The chest is symmetrical and expands equally.";
      }
      return null;
    case "ex.neurological.consciousness":
      // Drowsiness follows pressure and oxygen; a fast heart alone does not cause it.
      if (vitals.systolicBp < 75 || vitals.spo2 < 80) return "GCS 13. Drowsy and slow to answer.";
      if (vitals.systolicBp < 88) return "GCS 14. Drowsy but orientated.";
      return null;
    case "ex.mental_state.mood":
      if (vitals.systolicBp < 88) return "Quiet and slow to respond.";
      return vitals.hr >= 110 ? "Anxious but appropriate." : null;
    default:
      return null;
  }
}
