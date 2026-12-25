import { KIND_CATEGORY, catalogueEntry } from "../catalogue/index.js";
import type { CaseAction, ClinicalFinding, LabRow, ResultVariant } from "../schema.js";

/* Shorthand for writing the seed cases. The case studio does not use it. */

/** Something the patient has or reports. */
export const has = (label: string, value: string): ClinicalFinding => ({ label, value });

/** A documented negative. */
export const no = (label: string, value = "None"): ClinicalFinding => ({
  label,
  value,
  status: "absent",
});

interface Extra extends Partial<Omit<CaseAction, "id" | "entry" | "label" | "result">> {
  content?: string;
}

function filed(
  id: string,
  entryId: string,
  label: string,
  result: CaseAction["result"],
  extra: Omit<Extra, "content"> = {},
): CaseAction {
  const entry = catalogueEntry(entryId);
  if (!entry) throw new Error(`Unknown catalogue entry: ${entryId}`);
  return {
    id,
    category: KIND_CATEGORY[entry.kind],
    entry: entryId,
    label,
    timeCostMin: entry.minutes,
    moneyCost: entry.cost,
    riskNote: "",
    result,
    clueTier: "none",
    supports: [],
    against: [],
    triggersEvent: "",
    ...extra,
  };
}

/** Part of the history: the patient's words and what they establish. */
export function history(
  id: string,
  entryId: string,
  label: string,
  words: string,
  findings: ClinicalFinding[],
  extra?: Omit<Extra, "content">,
): CaseAction {
  return filed(id, entryId, label, { type: "patient_reply", content: words, findings }, extra);
}

/** An examination finding or a test reported in words. */
export function report(
  id: string,
  entryId: string,
  label: string,
  content: string,
  extra?: Omit<Extra, "content">,
): CaseAction {
  return filed(id, entryId, label, { type: "text", content }, extra);
}

type Row = [test: string, result: string, reference: string, flag: NonNullable<LabRow["flag"]>];

const rows = (values: Row[]): LabRow[] =>
  values.map(([test, result, reference, flag]) => ({ test, result, reference, flag }));

/** A laboratory result. */
export function labs(
  id: string,
  entryId: string,
  label: string,
  content: string,
  values: Row[],
  extra?: Omit<Extra, "content">,
): CaseAction {
  return filed(id, entryId, label, { type: "lab_table", content, labs: rows(values) }, extra);
}

/** The same laboratory result once the patient has changed. */
export function labsWhen(
  when: ResultVariant["when"],
  content: string,
  values: Row[],
): ResultVariant {
  return { when, result: { content, labs: rows(values) } };
}
