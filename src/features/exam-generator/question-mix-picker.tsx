// "Question types" on the upload screen: a checkbox per type (MCQs, SAQs,
// LAQs) and, next to each, its count: General (sized to the notes, as before)
// or an exact number. Everything starts on, and on General, which is the
// original behaviour. Server-rendered with the rest of the upload panel, so
// nothing here touches browser-only APIs while rendering.
import { type ReactNode, useId, useRef } from "react";
import { AlertCircle, Check, ListChecks, PenLine, ScrollText } from "lucide-react";
import {
  MAX_EXAM_QUESTIONS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  SUGGESTED_EXACT_COUNT,
  draftToMix,
  exactTotal,
  generalTypes,
  type CountMode,
  type MixIssue,
  type QuestionMixDraft,
  type TypeDraft,
} from "./question-mix";
import type { QuestionType } from "./types";

const ICONS: Record<QuestionType, ReactNode> = {
  mcq: <ListChecks size={18} />,
  short: <PenLine size={18} />,
  long: <ScrollText size={18} />,
};

function listNames(types: QuestionType[]): string {
  const names = types.map((t) => QUESTION_TYPE_LABELS[t].plural);
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function QuestionMixPicker({
  draft,
  onChange,
  issues,
}: {
  draft: QuestionMixDraft;
  onChange: (next: QuestionMixDraft) => void;
  issues: MixIssue[];
}) {
  const inputs = useRef<Partial<Record<QuestionType, HTMLInputElement | null>>>({});

  const update = (type: QuestionType, patch: Partial<TypeDraft>) =>
    onChange({ ...draft, [type]: { ...draft[type], ...patch } });

  const chooseMode = (type: QuestionType, mode: CountMode) => {
    if (mode === "exact") {
      update(type, {
        mode,
        value: draft[type].value.trim() ? draft[type].value : String(SUGGESTED_EXACT_COUNT),
      });
      // Straight into the number box, with the suggestion selected to type over.
      requestAnimationFrame(() => {
        const input = inputs.current[type];
        input?.focus();
        try {
          input?.select();
        } catch {
          // Some browsers don't allow selecting inside number inputs.
        }
      });
    } else {
      update(type, { mode });
    }
  };

  const mix = draftToMix(draft);
  const anyEnabled = QUESTION_TYPES.some((t) => draft[t].enabled);
  const exact = exactTotal(mix);
  const general = generalTypes(mix);
  const typeIssue = (t: QuestionType) => issues.find((i) => i.type === t)?.message ?? null;
  const overall = issues.filter((i) => i.type === null);

  let total: ReactNode;
  let totalNote: string | null = null;
  if (!anyEnabled) {
    total = "No question types chosen";
  } else if (exact === 0) {
    total = "Sized to your notes";
  } else if (general.length === 0) {
    total = (
      <>
        {`${exact} question${exact === 1 ? "" : "s"}`}{" "}
        <span className="font-semibold text-muted-foreground">{`(max ${MAX_EXAM_QUESTIONS})`}</span>
      </>
    );
  } else {
    total = `${exact} set + General`;
    totalNote = `${listNames(general)} on General ${general.length === 1 ? "is" : "are"} sized to your notes, up to ${MAX_EXAM_QUESTIONS} questions in total.`;
  }

  return (
    <section className="mt-8">
      <h2 className="font-display text-lg font-black">Question types</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Choose the formats to include. Leave a count on General and we’ll size it to your notes, or
        set an exact number.
      </p>
      <div className="mt-3 space-y-2.5" role="group" aria-label="Question types">
        {QUESTION_TYPES.map((type) => (
          <TypeRow
            key={type}
            type={type}
            draft={draft[type]}
            issue={typeIssue(type)}
            inputRef={(el) => {
              inputs.current[type] = el;
            }}
            onToggle={(enabled) => update(type, { enabled })}
            onMode={(mode) => chooseMode(type, mode)}
            onValue={(value) => update(type, { value })}
          />
        ))}
      </div>

      <div
        className="mt-3 rounded-2xl bg-muted/60 px-4 py-3 text-sm"
        aria-live="polite"
        aria-atomic="true"
      >
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span className="font-bold">Total</span>
          <span className="font-extrabold">{total}</span>
        </p>
        {totalNote && <p className="mt-1 text-xs text-ink-soft">{totalNote}</p>}
      </div>
      {overall.map((issue) => (
        <p
          key={issue.message}
          className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-[color:var(--case-pink-ink)]"
        >
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {issue.message}
        </p>
      ))}
    </section>
  );
}

function TypeRow({
  type,
  draft,
  issue,
  inputRef,
  onToggle,
  onMode,
  onValue,
}: {
  type: QuestionType;
  draft: TypeDraft;
  issue: string | null;
  inputRef: (el: HTMLInputElement | null) => void;
  onToggle: (enabled: boolean) => void;
  onMode: (mode: CountMode) => void;
  onValue: (value: string) => void;
}) {
  const id = useId();
  const issueId = `${id}-issue`;
  const { plural, description } = QUESTION_TYPE_LABELS[type];
  const { enabled, mode, value } = draft;

  return (
    <div
      className={`rounded-2xl border-2 p-4 transition-colors max-lg:p-3.5 ${
        enabled ? "border-blue bg-blue-soft" : "border-border bg-card"
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <label className="flex min-w-0 flex-1 basis-56 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => onToggle(e.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={`grid size-5 shrink-0 place-items-center rounded-md border-2 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue ${
              enabled ? "border-blue bg-blue text-foreground" : "border-muted-foreground/40 bg-card"
            }`}
          >
            {enabled && <Check size={13} strokeWidth={3} />}
          </span>
          <span
            aria-hidden="true"
            className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
              enabled ? "bg-blue text-foreground" : "bg-muted text-muted-foreground"
            }`}
          >
            {ICONS[type]}
          </span>
          <span className="min-w-0">
            <span className="block font-display font-black">{plural}</span>
            <span className="block text-xs text-ink-soft">{description}</span>
          </span>
        </label>

        <div className="flex shrink-0 items-center gap-2 max-sm:w-full">
          <div
            role="radiogroup"
            aria-label={`How many ${plural}`}
            className={`inline-flex rounded-full bg-card p-1 shadow-[inset_0_0_0_1.5px_var(--border)] max-sm:flex-1 ${
              enabled ? "" : "opacity-50"
            }`}
          >
            {(["general", "exact"] as const).map((m) => (
              <label
                key={m}
                className={`rounded-full px-3.5 py-1.5 text-center text-xs font-extrabold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-blue max-lg:py-2.5 max-lg:text-sm max-sm:flex-1 ${
                  mode === m ? "bg-blue text-foreground" : "text-ink-soft"
                } ${enabled ? `cursor-pointer ${mode === m ? "" : "hover:text-foreground"}` : "cursor-not-allowed"}`}
              >
                <input
                  type="radio"
                  name={`${id}-mode`}
                  value={m}
                  checked={mode === m}
                  disabled={!enabled}
                  onChange={() => onMode(m)}
                  className="sr-only"
                />
                {m === "general" ? "General" : "Exact"}
              </label>
            ))}
          </div>
          {mode === "exact" && (
            <input
              ref={inputRef}
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_EXAM_QUESTIONS}
              step={1}
              value={value}
              disabled={!enabled}
              onChange={(e) => onValue(e.target.value)}
              aria-label={`Number of ${plural}`}
              aria-invalid={issue ? true : undefined}
              aria-describedby={issue ? issueId : undefined}
              className={`h-9 w-20 rounded-xl border bg-background px-2 text-center text-sm font-bold soft-inset focus:outline-none focus:ring-2 focus:ring-blue disabled:cursor-not-allowed disabled:opacity-50 max-lg:h-11 max-lg:text-base ${
                issue ? "border-pink" : "border-border"
              }`}
            />
          )}
        </div>
      </div>
      {issue && (
        <p
          id={issueId}
          className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-[color:var(--case-pink-ink)]"
        >
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {issue}
        </p>
      )}
    </div>
  );
}
