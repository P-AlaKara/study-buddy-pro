import { z } from "zod";

const SPECIALTY_ALIASES = new Map([
  ["emergency", "Emergency Medicine"],
  ["emergency medicine", "Emergency Medicine"],
  ["general surgery", "Surgery"],
  ["surgery", "Surgery"],
  ["infectious disease", "Infectious Diseases"],
  ["infectious diseases", "Infectious Diseases"],
  ["internal medicine", "Internal Medicine"],
  ["medicine", "Internal Medicine"],
  ["obstetrics", "Obstetrics & Gynaecology"],
  ["obstetrics & gynaecology", "Obstetrics & Gynaecology"],
  ["obstetrics & gynecology", "Obstetrics & Gynaecology"],
  ["paediatrics", "Paediatrics"],
  ["pediatrics", "Paediatrics"],
]);

export function studySpecialtyLabel(tag: string): string {
  const label = tag.trim().replace(/\s+/g, " ");
  return SPECIALTY_ALIASES.get(label.toLowerCase()) ?? label;
}

export const specialtySearch = z
  .string()
  .trim()
  .min(1)
  .transform(studySpecialtyLabel)
  .optional()
  .catch(undefined);

export function matchesStudySpecialty(tags: readonly string[], specialty?: string): boolean {
  if (!specialty) return true;
  const selected = studySpecialtyLabel(specialty).toLowerCase();
  return tags.some((tag) => studySpecialtyLabel(tag).toLowerCase() === selected);
}

export interface StudySpecialtyOption {
  label: string;
  count: number;
}

export function countStudySpecialties(
  entries: Iterable<readonly string[]>,
): StudySpecialtyOption[] {
  const options = new Map<string, StudySpecialtyOption>();
  for (const tags of entries) {
    const labels = new Map(
      tags
        .map(studySpecialtyLabel)
        .filter(Boolean)
        .map((label) => [label.toLowerCase(), label]),
    );
    for (const [key, label] of labels) {
      const option = options.get(key);
      if (option) option.count += 1;
      else options.set(key, { label, count: 1 });
    }
  }
  return [...options.values()].sort((a, b) => a.label.localeCompare(b.label));
}
