import { countStudySpecialties, matchesStudySpecialty } from "@/lib/study-specialties";
import { OSCE_SCENARIOS } from "./catalog";

/** Active specialty tab colour: the OSCE pink, deepened for text contrast. */
export const OSCE_SPECIALTY_ACCENT = "oklch(0.56 0.19 5)";

export const OSCE_SPECIALTY_OPTIONS = countStudySpecialties(
  OSCE_SCENARIOS.map((station) => [station.scenario.specialty]),
);

export function osceScenariosBySpecialty(specialty?: string) {
  return OSCE_SCENARIOS.filter((station) =>
    matchesStudySpecialty([station.scenario.specialty], specialty),
  );
}
