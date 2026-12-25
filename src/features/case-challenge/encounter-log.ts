import { catalogueEntry, entryName } from "./catalogue/index.js";
import { resultForAction, type GameState } from "./engine.js";
import { knownFindings } from "./live-results.js";
import type {
  ActionCategory,
  CaseAction,
  CaseActionResult,
  ClinicalFinding,
  MedicalCase,
} from "./schema.js";
import { actionIndex, mergeFindings } from "./workbench.js";

/*
 * What the student has done, one entry per choice. A choice can complete
 * several of the case's own actions; the student sees a single result.
 */

export interface LoggedChoice {
  /** The catalogue entry, or the action when none was chosen. */
  id: string;
  category: ActionCategory;
  /** As listed beside others from the same workbench. */
  label: string;
  /** As written on its own. */
  name: string;
  minute: number;
  /** Choices carried out together share a step. */
  step: number | undefined;
  results: Array<{ action: CaseAction; result: CaseActionResult }>;
  /** What is known, positive and negative. */
  findings: ClinicalFinding[];
  /** The patient's own words. */
  quotes: string[];
  /** Results in words: reports, examination findings, test summaries. */
  text: string[];
  /** Parts of a full history nobody documented. */
  undocumented: string[];
  /** The choice makes no sense for this patient. */
  notApplicable: boolean;
}

export function encounterLog(
  game: GameState,
  caseDefinition: Pick<MedicalCase, "actions">,
): LoggedChoice[] {
  const index = actionIndex(caseDefinition);
  const choices: Array<Pick<LoggedChoice, "id" | "minute" | "step" | "results">> = [];
  for (const completed of game.completedActions) {
    const action = index.get(completed.actionId);
    if (!action) continue;
    const id = completed.entryId ?? completed.actionId;
    const part = { action, result: resultForAction(game, action) };
    const open = choices.at(-1);
    if (open && completed.entryId && open.id === id && open.step === completed.step) {
      open.results.push(part);
    } else {
      choices.push({
        id,
        minute: completed.completedAtMinute,
        step: completed.step,
        results: [part],
      });
    }
  }

  return choices.flatMap((choice) => {
    const [first] = choice.results;
    if (!first) return [];
    const entry = catalogueEntry(choice.id);
    const results = choice.results.map(({ result }) => result);
    const written = results.flatMap((result) => result.findings ?? []);
    // Words with no structured findings may cover any of the fields, so
    // nothing is called undocumented unless the case structured the topic.
    const findings = written.length > 0 ? mergeFindings(entry, written) : [];
    const notApplicable = written.some((finding) => finding.status === "not_applicable");
    const silent = (result: CaseActionResult) =>
      Boolean(result.findings?.length) && knownFindings(result).length === 0;
    return [
      {
        ...choice,
        category: first.action.category,
        label: entry?.label ?? first.action.label,
        name: entry ? entryName(entry) : first.action.label,
        findings: knownFindings({ findings }),
        quotes: results
          .filter((result) => result.type === "patient_reply")
          .map((result) => result.content),
        text: results
          .filter((result) => result.type !== "patient_reply" && !silent(result))
          .map((result) => result.content),
        undocumented: notApplicable
          ? []
          : findings.filter(({ status }) => status === "undocumented").map(({ label }) => label),
        notApplicable: notApplicable && knownFindings({ findings }).length === 0,
      },
    ];
  });
}

/** A choice in one line, for places with no room for its rows. */
export function choiceSummary(choice: LoggedChoice): string {
  if (choice.notApplicable) return "Not applicable to this patient.";
  if (choice.findings.length > 0) {
    return choice.findings.map(({ label, value }) => `${label}: ${value}`).join(" · ");
  }
  return (
    [...choice.quotes.map((quote) => `“${quote}”`), ...choice.text].join(" ") ||
    "Nothing documented."
  );
}
