import type { LoggedChoice } from "../encounter-log.js";
import type { CaseActionResult, LabRow, MedicalCase } from "../schema.js";
import { CaseImageViewer } from "./case-image-viewer.js";
import { resultMedia } from "./result-media.js";

/** Laboratory rows, with abnormal values picked out. */
export function LabTable({ labs }: { labs: readonly LabRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--case-border)]">
      <table className="w-full min-w-[260px] text-left text-xs">
        <thead className="bg-slate-50 text-[9px] uppercase tracking-wider text-slate-500">
          <tr>
            <th className="px-2.5 py-2">Test</th>
            <th className="px-2.5 py-2">Result</th>
            <th className="px-2.5 py-2">Reference</th>
          </tr>
        </thead>
        <tbody>
          {labs.map((lab) => (
            <tr key={lab.test} className="border-t border-slate-100">
              <td className="px-2.5 py-2 font-bold">{lab.test}</td>
              <td
                className={`px-2.5 py-2 font-mono font-black ${
                  lab.flag && lab.flag !== "normal"
                    ? "text-[var(--case-critical)]"
                    : "text-slate-700"
                }`}
              >
                {lab.result}
              </td>
              <td className="px-2.5 py-2 text-slate-500">{lab.reference ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The table and picture that come with a result, if any. */
export function ResultExtras({
  result,
  caseDefinition,
}: {
  result: CaseActionResult;
  caseDefinition: MedicalCase;
}) {
  const media = resultMedia(caseDefinition, result);
  return (
    <>
      {result.type === "lab_table" && result.labs && result.labs.length > 0 && (
        <LabTable labs={result.labs} />
      )}
      {media && (
        <div className="overflow-hidden rounded-xl">
          <CaseImageViewer media={media} result={result} />
        </div>
      )}
    </>
  );
}

/** Labelled findings. Documented negatives are quieter than what was found. */
export function FindingRows({
  rows,
}: {
  rows: ReadonlyArray<{ label: string; value: string; absent?: boolean }>;
}) {
  return (
    <dl className="case-findings">
      {rows.map(({ label, value, absent }, index) => (
        <div key={`${label}-${index}`} data-absent={absent || undefined}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * What one choice showed: labelled findings, the patient's words, reports,
 * tables and pictures. What nobody documented is said in one quiet line, so
 * it is never mistaken for a negative.
 */
export function ChoiceResult({
  choice,
  caseDefinition,
  extras = true,
}: {
  choice: LoggedChoice;
  caseDefinition: MedicalCase;
  /** Leave out tables and pictures where there is no room for them. */
  extras?: boolean;
}) {
  const { findings, quotes, text, undocumented, notApplicable, results } = choice;
  return (
    <div className="space-y-2">
      {findings.length > 0 && (
        <FindingRows
          rows={findings.map(({ label, value, status }) => ({
            label,
            value,
            absent: status === "absent",
          }))}
        />
      )}
      {quotes.map((quote) => (
        <p key={quote} className="case-patient-quote">
          “{quote}”
        </p>
      ))}
      {text.map((line) => (
        <p key={line} className="text-[13px] font-bold leading-relaxed text-slate-700">
          {line}
        </p>
      ))}
      {extras &&
        results.map(({ action, result }) => (
          <ResultExtras key={action.id} result={result} caseDefinition={caseDefinition} />
        ))}
      {notApplicable && <p className="case-undocumented">Not applicable to this patient.</p>}
      {undocumented.length > 0 && (
        <p className="case-undocumented">
          <span className="font-black">Not documented:</span> {undocumented.join(", ")}
        </p>
      )}
    </div>
  );
}
