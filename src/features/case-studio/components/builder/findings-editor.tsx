import { Plus, Trash2 } from "lucide-react";
import { catalogueEntry } from "@/features/case-challenge/catalogue/index";
import type { ClinicalFinding } from "@/features/case-challenge/schema";
import { cn } from "@/lib/utils";
import { FINDING_STATUS_META, type FindingStatus } from "../../vocabulary";
import { FOCUS_RING, IconButton, SelectInput, TextInput } from "../studio-ui";
import { AddRow } from "./small-editors";

const STATUSES = Object.keys(FINDING_STATUS_META) as FindingStatus[];

/**
 * Labelled findings, one row each: what was asked or looked for, what was
 * found, and whether it is present, a negative, unknown or not applicable.
 */
export function FindingsEditor({
  entryId,
  findings,
  onChange,
}: {
  entryId: string | undefined;
  findings: readonly ClinicalFinding[];
  onChange: (findings: ClinicalFinding[]) => void;
}) {
  const entry = catalogueEntry(entryId);
  const expected = entry?.kind === "history" ? entry.fields : [];
  const missing = expected.filter(
    (field) => !findings.some(({ label }) => label.trim().toLowerCase() === field.toLowerCase()),
  );
  const replace = (index: number, next: ClinicalFinding) =>
    onChange(findings.map((finding, i) => (i === index ? next : finding)));

  return (
    <div className="space-y-2">
      {findings.length > 0 && (
        <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_10rem_2.25rem] gap-2 px-1 text-[13px] font-bold text-muted-foreground md:grid">
          <span>Finding</span>
          <span>What it shows</span>
          <span>Status</span>
          <span />
        </div>
      )}
      {findings.map((finding, index) => {
        const status: FindingStatus = finding.status ?? "present";
        const silent = status === "undocumented" || status === "not_applicable";
        return (
          <div
            key={index}
            className="grid grid-cols-[minmax(0,1fr)_2.25rem] gap-2 rounded-2xl bg-muted/50 p-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_10rem_2.25rem] md:bg-transparent md:p-0"
          >
            <TextInput
              value={finding.label}
              onChange={(label) => replace(index, { ...finding, label })}
              placeholder="e.g. Radiation"
              ariaLabel={`Finding ${index + 1} name`}
              className="col-span-2 md:col-span-1"
            />
            <TextInput
              value={finding.value}
              onChange={(value) => replace(index, { ...finding, value })}
              placeholder={silent ? "Left blank" : "e.g. Does not spread"}
              ariaLabel={`Finding ${index + 1} detail`}
              className="col-span-2 md:col-span-1"
            />
            <SelectInput
              value={status}
              ariaLabel={`Finding ${index + 1} status`}
              options={STATUSES.map((value) => ({ value, label: FINDING_STATUS_META[value] }))}
              onChange={(next) => {
                const { status: _status, ...rest } = finding;
                replace(index, next === "present" ? rest : { ...rest, status: next });
              }}
            />
            <IconButton
              label={`Remove finding ${index + 1}`}
              onClick={() => onChange(findings.filter((_, i) => i !== index))}
            >
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        );
      })}
      <AddRow onClick={() => onChange([...findings, { label: "", value: "" }])}>
        Add a finding
      </AddRow>
      {missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[13px] font-bold text-muted-foreground">
            Shown as “Not documented” until you add them:
          </span>
          {missing.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => onChange([...findings, { label, value: "" }])}
              className={cn(
                "inline-flex items-center gap-1 rounded-full bg-blue-soft px-2.5 py-1 text-xs font-extrabold text-[#1d4a85] hover:bg-[#dbe9fb]",
                FOCUS_RING,
              )}
            >
              <Plus aria-hidden className="size-3" /> {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
