import { useId, useMemo, useReducer, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Hash,
  Lightbulb,
  Maximize2,
  SkipForward,
  TriangleAlert,
  Undo2,
  X,
} from "lucide-react";
import {
  attemptReducer,
  canCheck,
  canReveal,
  initialAttempt,
  type AttemptAction,
  type AttemptState,
} from "../../pathways/engine/lifecycle";
import type { Choice, CompareSide, MicroscopyActivityDef } from "../../pathways/engine/types";
import type { Response } from "../../pathways/engine/validate";
import { derivativesOf, getSpecimen, VALIDATION_CONTEXT } from "../content";
import { isResolved } from "./activity-overlay";
import { isImeComposing } from "@/lib/ime";

/**
 * Histology activity panel: instruction → interaction → validation → feedback →
 * retry / show solution / skip / continue. Runs on the shared engine's reducer; attempts live in
 * React state only and nothing here can emit pathway completion or persist anything.
 *
 * Every control works with keyboard and touch; drag-and-drop always has select-then-place and
 * per-target menus as alternatives. Results are shown with icons and words, never colour alone.
 */

export function useAttempt(def: MicroscopyActivityDef) {
  return useReducer(attemptReducer(def, VALIDATION_CONTEXT), def, initialAttempt);
}

export function stableShuffle<T>(items: T[], seed: string, key: (t: T) => string): T[] {
  const h = (s: string) => {
    let x = 2166136261;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
    return x >>> 0;
  };
  return [...items].sort((a, b) => h(seed + key(a)) - h(seed + key(b)));
}

export interface ActivityPanelProps {
  def: MicroscopyActivityDef;
  seed: string;
  attempt: AttemptState;
  act: (a: AttemptAction) => void;
  /** Independent practice: hints only after a first attempt; neutral wording. */
  independent?: boolean;
  numbered: boolean;
  setNumbered: (v: boolean) => void;
  pendingTerm: string | null;
  setPendingTerm: (id: string | null) => void;
  /** classify_tissue: open a specimen in the viewer. */
  onOpenSpecimen?: (id: string) => void;
  /** Names of compared specimens (A/B) once allowed. */
  compareNames?: { a: string; b: string };
  header?: ReactNode;
  footer?: ReactNode;
  nav?: {
    onPrev?: (() => void) | null;
    onSkip?: (() => void) | null;
    onNext?: (() => void) | null;
    nextLabel?: string;
  };
}

const respond = (act: (a: AttemptAction) => void, response: Response) =>
  act({ type: "respond", response });

function Mark({ ok, label }: { ok: boolean; label?: string }) {
  return (
    <span className={`gw-mark ${ok ? "ok" : "no"}`}>
      {ok ? (
        <Check size={13} strokeWidth={3} aria-hidden />
      ) : (
        <X size={13} strokeWidth={3} aria-hidden />
      )}
      {label ?? (ok ? "Correct" : "Incorrect")}
    </span>
  );
}

export function ActivityPanel(p: ActivityPanelProps) {
  const { def, attempt: a, act } = p;
  const resolved = isResolved(a);
  const checked = a.phase !== "answering" && !!a.result;
  const locked = resolved;
  const hintsAllowed = !p.independent || a.attempts > 0;
  const hintsLeft = (def.hints?.length ?? 0) - a.hintsShown;
  return (
    <div className="hl-activity">
      {p.header}
      <p className="gw-prompt">{def.prompt}</p>
      <Controls {...p} locked={locked} checked={checked} />
      <div aria-live="polite" className="gw-feedback-wrap">
        {(def.hints ?? []).slice(0, a.hintsShown).map((h, i) => (
          <p key={i} className="gw-callout hint">
            <Lightbulb size={15} aria-hidden />
            <span>
              <strong>Hint {i + 1}.</strong> {h}
            </span>
          </p>
        ))}
        {checked && a.result && (
          <div className={`gw-callout ${a.result.correct ? "ok" : "warn"}`}>
            {a.result.correct ? (
              <CheckCircle2 size={16} aria-hidden />
            ) : (
              <TriangleAlert size={16} aria-hidden />
            )}
            <div>
              <p className="gw-callout-title">
                {a.result.correct ? "Correct." : "Not quite yet."}
                {a.result.total && !a.result.correct
                  ? ` ${a.result.correctCount} of ${a.result.total} right.`
                  : ""}
              </p>
              {a.result.messages.map((m) => (
                <p key={m}>{m}</p>
              ))}
              {!a.result.correct && (
                <p className="gw-muted">
                  Try again
                  {canReveal(def, a)
                    ? ", ask for a hint, or show the solution."
                    : " or ask for a hint."}
                </p>
              )}
            </div>
          </div>
        )}
        {a.phase === "revealed" && (
          <p className="gw-callout">
            <Eye size={15} aria-hidden />
            <span>Solution shown — compare it with your answer on the image.</span>
          </p>
        )}
        {resolved && def.explanation && (
          <p className="gw-explanation">
            <strong>Why.</strong> {def.explanation}
          </p>
        )}
      </div>
      {p.footer}
      <div className="gw-tray" role="group" aria-label="Activity controls">
        <div className="gw-tray-main">
          {hintsAllowed && hintsLeft > 0 && !resolved && (
            <button type="button" className="al-action" onClick={() => act({ type: "hint" })}>
              <Lightbulb size={15} /> Hint {a.hintsShown + 1} of {def.hints!.length}
            </button>
          )}
          {canReveal(def, a) && (
            <button type="button" className="al-action" onClick={() => act({ type: "reveal" })}>
              <Eye size={15} /> Show solution
            </button>
          )}
          {a.phase === "incorrect" && (
            <button
              type="button"
              className="al-action"
              onClick={() => {
                p.setPendingTerm(null);
                act({ type: "retry", clear: true });
              }}
            >
              <Undo2 size={15} /> Try again
            </button>
          )}
          {!resolved && a.phase !== "incorrect" && (
            <button
              type="button"
              className="al-action primary"
              disabled={!canCheck(def, a)}
              onClick={() => act({ type: "check" })}
            >
              <Check size={15} /> Check
            </button>
          )}
        </div>
        {p.nav && (
          <div className="gw-tray-nav">
            {p.nav.onPrev !== undefined && (
              <button
                type="button"
                className="al-action"
                disabled={!p.nav.onPrev}
                onClick={() => p.nav?.onPrev?.()}
              >
                <ArrowLeft size={15} /> Previous
              </button>
            )}
            {p.nav.onSkip && !resolved && (
              <button type="button" className="al-action" onClick={p.nav.onSkip}>
                <SkipForward size={15} /> Skip
              </button>
            )}
            {p.nav.onNext && (
              <button
                type="button"
                className={`al-action ${resolved ? "primary" : ""}`}
                onClick={p.nav.onNext}
              >
                {p.nav.nextLabel ?? "Next"} <ArrowRight size={15} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Controls(p: ActivityPanelProps & { locked: boolean; checked: boolean }) {
  const { def, attempt: a, act, locked } = p;
  const name = useId();
  const r = a.response;
  const done = p.checked || isResolved(a);
  switch (def.template) {
    case "identify_image_region": {
      if (!("specimenId" in def)) return null;
      const cands = def.candidates ?? [];
      return (
        <div className="gw-identify">
          <p className="gw-pick-status" aria-live="polite">
            {r?.kind === "point" && locked
              ? "Your point is shown on the image, with the accepted region outlined."
              : r?.kind === "point"
                ? "Point marked. Check when you're ready — you can move it first."
                : r?.kind === "region" && r.id
                  ? `Region ${cands.indexOf(r.id) + 1} selected.`
                  : p.numbered
                    ? "Choose a numbered region on the image or below."
                    : "Nothing marked yet. Click or tap the image — or focus it and press Enter at the crosshair. Panning and zooming never count as an answer."}
          </p>
          {!locked && cands.length > 0 && (
            <div className="gw-alt">
              <button
                type="button"
                className="al-link-btn"
                aria-pressed={p.numbered}
                onClick={() => {
                  p.setNumbered(!p.numbered);
                  respond(act, { kind: "region", id: null });
                }}
              >
                <Hash size={14} />
                {p.numbered ? "Mark a point instead" : "Choose from numbered regions instead"}
              </button>
              {p.numbered && (
                <div className="gw-marker-choices" role="radiogroup" aria-label="Numbered regions">
                  {cands.map((id, i) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={r?.kind === "region" && r.id === id}
                      aria-label={`Region ${i + 1}`}
                      onClick={() => respond(act, { kind: "region", id })}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      );
    }
    case "identify_tissue":
      if (def.answerMode === "text") {
        const text = r?.kind === "text" ? r.text : "";
        return (
          <div className="gw-unlabel">
            <label htmlFor={name} className="gw-field-label">
              Your answer
            </label>
            <input
              id={name}
              className="gw-text"
              value={text}
              disabled={locked}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => respond(act, { kind: "text", text: e.target.value })}
              onKeyDown={(e) => {
                if (isImeComposing(e)) return;
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (canCheck(def, a)) act({ type: "check" });
                }
              }}
            />
            {isResolved(a) && (
              <p className="gw-solution-line">
                <Eye size={14} aria-hidden /> Accepted answer: <strong>{def.accepted?.[0]}</strong>
              </p>
            )}
          </div>
        );
      }
      return (
        <Choices
          {...p}
          options={def.options ?? []}
          correct={def.correct ? [def.correct] : []}
          multi={false}
          done={done}
        />
      );
    case "single_choice":
      return (
        <Choices {...p} options={def.options} correct={[def.correct]} multi={false} done={done} />
      );
    case "multi_choice":
      return <Choices {...p} options={def.options} correct={def.correct} multi done={done} />;
    case "match_pairs":
      return (
        <MapRows
          {...p}
          done={done}
          rows={def.prompts}
          options={stableShuffle(def.options, p.seed, (o) => o.id)}
          answer={def.answer}
        />
      );
    case "classify_tissue":
      return <Classify {...p} done={done} />;
    case "compare_tissues":
      return <Compare {...p} done={done} />;
    case "label_micrograph":
      return <Labels {...p} done={done} />;
    case "spot_the_error":
      return <SpotError {...p} done={done} />;
    default:
      return null;
  }
}

function Choices(
  p: ActivityPanelProps & {
    options: Choice[];
    correct: string[];
    multi: boolean;
    done: boolean;
    locked: boolean;
  },
) {
  const { attempt: a, act } = p;
  const name = useId();
  const options = useMemo(() => stableShuffle(p.options, p.seed, (o) => o.id), [p.options, p.seed]);
  const chosen =
    a.response?.kind === "choices"
      ? a.response.ids
      : a.response?.kind === "choice" && a.response.id
        ? [a.response.id]
        : [];
  return (
    <fieldset className="gw-options" disabled={p.locked}>
      <legend className="sr-only">{p.def.prompt}</legend>
      {options.map((o) => {
        const on = chosen.includes(o.id);
        const should = p.correct.includes(o.id);
        const result = p.done
          ? should && on
            ? "right"
            : should && a.solutionShown
              ? "answer"
              : !should && on
                ? "wrong"
                : undefined
          : undefined;
        return (
          <label
            key={o.id}
            className="gw-option"
            data-checked={on || undefined}
            data-result={result}
          >
            <input
              type={p.multi ? "checkbox" : "radio"}
              name={name}
              checked={on}
              onChange={() =>
                p.multi
                  ? respond(act, {
                      kind: "choices",
                      ids: on ? chosen.filter((x) => x !== o.id) : [...chosen, o.id],
                    })
                  : respond(act, { kind: "choice", id: o.id })
              }
            />
            <span className="gw-option-text">{o.text}</span>
            {result === "right" && <Mark ok />}
            {result === "wrong" && <Mark ok={false} />}
            {result === "answer" && <Mark ok label="Correct answer" />}
          </label>
        );
      })}
    </fieldset>
  );
}

function MapRows(
  p: ActivityPanelProps & {
    rows: { id: string; text: string }[];
    options: { id: string; text: string }[];
    answer: Record<string, string>;
    done: boolean;
    locked: boolean;
  },
) {
  const value = p.attempt.response?.kind === "map" ? p.attempt.response.value : {};
  return (
    <ul className="gw-rows">
      {p.rows.map((row) => {
        const ok = p.done ? value[row.id] === p.answer[row.id] : undefined;
        const id = `${p.seed}-${row.id}`;
        return (
          <li
            key={row.id}
            className="gw-row"
            data-result={ok === undefined ? undefined : ok ? "right" : "wrong"}
          >
            <label className="gw-row-label" htmlFor={id}>
              {row.text}
            </label>
            <select
              id={id}
              className="gw-select"
              value={value[row.id] ?? ""}
              disabled={p.locked}
              onChange={(e) =>
                respond(p.act, { kind: "map", value: { ...value, [row.id]: e.target.value } })
              }
            >
              <option value="" disabled>
                Choose…
              </option>
              {p.options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.text}
                </option>
              ))}
            </select>
            {ok !== undefined && <Mark ok={ok} />}
            {p.done && !ok && p.attempt.solutionShown && (
              <span className="gw-solution-line">
                Answer: {p.options.find((o) => o.id === p.answer[row.id])?.text}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Seg<T extends string>(props: {
  labelledBy: string;
  options: { id: T; label: string }[];
  value: T | undefined;
  disabled: boolean;
  onChange: (v: T) => void;
}) {
  return (
    <div className="gw-seg" role="radiogroup" aria-labelledby={props.labelledBy}>
      {props.options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={props.value === o.id}
          disabled={props.disabled}
          onClick={() => props.onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Classify(p: ActivityPanelProps & { done: boolean; locked: boolean }) {
  const def = p.def;
  if (def.template !== "classify_tissue") return null;
  const value = p.attempt.response?.kind === "map" ? p.attempt.response.value : {};
  const items = stableShuffle(def.specimens, p.seed, (s) => s.id);
  return (
    <ul className="gw-rows hl-classify">
      {items.map((it, i) => {
        const s = getSpecimen(it.specimenId);
        const ok = p.done ? value[it.id] === def.answer[it.id] : undefined;
        const lab = `${p.seed}-${it.id}`;
        return (
          <li
            key={it.id}
            className="gw-row"
            data-result={ok === undefined ? undefined : ok ? "right" : "wrong"}
          >
            <div className="hl-classify-head">
              {s && (
                <button
                  type="button"
                  className="hl-thumb-btn"
                  onClick={() => p.onOpenSpecimen?.(it.specimenId)}
                  aria-label={`Open specimen ${i + 1} in the viewer`}
                >
                  <img src={derivativesOf(s).icon.url} alt="" />
                  <Maximize2 size={13} aria-hidden />
                </button>
              )}
              <span className="gw-row-label" id={lab}>
                Specimen {i + 1}
                {isResolved(p.attempt) && s ? (
                  <span className="hl-reveal-name"> · {s.title}</span>
                ) : null}
                {ok !== undefined && <Mark ok={ok} />}
              </span>
            </div>
            <Seg
              labelledBy={lab}
              options={def.categories.map((c) => ({ id: c.id, label: c.label }))}
              value={value[it.id]}
              disabled={p.locked}
              onChange={(v) => respond(p.act, { kind: "map", value: { ...value, [it.id]: v } })}
            />
            {p.done && !ok && p.attempt.solutionShown && (
              <span className="gw-solution-line">
                Answer: {def.categories.find((c) => c.id === def.answer[it.id])?.label}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const SIDES: { id: CompareSide; label: string }[] = [
  { id: "a", label: "A" },
  { id: "b", label: "B" },
  { id: "both", label: "Both" },
  { id: "neither", label: "Neither" },
];

function Compare(p: ActivityPanelProps & { done: boolean; locked: boolean }) {
  const def = p.def;
  if (def.template !== "compare_tissues") return null;
  const value = p.attempt.response?.kind === "map" ? p.attempt.response.value : {};
  return (
    <ul className="gw-rows">
      {def.statements.map((st) => {
        const ok = p.done ? value[st.id] === def.answer[st.id] : undefined;
        const lab = `${p.seed}-${st.id}`;
        return (
          <li
            key={st.id}
            className="gw-row"
            data-result={ok === undefined ? undefined : ok ? "right" : "wrong"}
          >
            <span className="gw-row-label" id={lab}>
              {st.text}
              {ok !== undefined && <Mark ok={ok} />}
            </span>
            <Seg
              labelledBy={lab}
              options={SIDES}
              value={value[st.id] as CompareSide | undefined}
              disabled={p.locked}
              onChange={(v) => respond(p.act, { kind: "map", value: { ...value, [st.id]: v } })}
            />
            {p.done && !ok && p.attempt.solutionShown && (
              <span className="gw-solution-line">
                Answer: {SIDES.find((x) => x.id === def.answer[st.id])?.label}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Labels(p: ActivityPanelProps & { done: boolean; locked: boolean }) {
  const def = p.def;
  const [dragOver, setDragOver] = useState<string | null>(null);
  if (def.template !== "label_micrograph") return null;
  const value = p.attempt.response?.kind === "map" ? p.attempt.response.value : {};
  const labels = stableShuffle(def.labels, p.seed, (l) => l.id);
  const place = (target: string, term: string) => {
    const next = { ...value };
    for (const k of Object.keys(next)) if (next[k] === term) delete next[k];
    next[target] = term;
    respond(p.act, { kind: "map", value: next });
    p.setPendingTerm(null);
  };
  return (
    <div className="hl-labels">
      {!p.locked && (
        <>
          <p className="gw-pick-status" aria-live="polite">
            {p.pendingTerm
              ? `“${def.labels.find((l) => l.id === p.pendingTerm)?.text}” selected — now choose its target on the image or below.`
              : "Drag a term onto a target, or select a term and then a numbered target. Each menu below works too."}
          </p>
          <div className="gw-chips" role="group" aria-label="Terms">
            {labels.map((l) => {
              const used = Object.values(value).includes(l.id);
              return (
                <button
                  key={l.id}
                  type="button"
                  className="gw-chip"
                  draggable
                  aria-pressed={p.pendingTerm === l.id}
                  data-used={used || undefined}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", l.id);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onClick={() => p.setPendingTerm(p.pendingTerm === l.id ? null : l.id)}
                >
                  {l.text}
                </button>
              );
            })}
          </div>
        </>
      )}
      <ul className="gw-rows">
        {def.targets.map((t, i) => {
          const ok = p.done ? value[t.id] === def.answer[t.id] : undefined;
          const id = `${p.seed}-${t.id}`;
          return (
            <li
              key={t.id}
              className="gw-row"
              data-result={ok === undefined ? undefined : ok ? "right" : "wrong"}
              data-drop={dragOver === t.id || undefined}
              onDragOver={(e) => {
                if (p.locked) return;
                e.preventDefault();
                setDragOver(t.id);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                const term = e.dataTransfer.getData("text/plain");
                if (term && !p.locked) place(t.id, term);
              }}
            >
              <label className="gw-row-label" htmlFor={id}>
                <span className="gw-marker-chip" aria-hidden>
                  {i + 1}
                </span>
                Target {i + 1}
                {p.pendingTerm && !p.locked && (
                  <button
                    type="button"
                    className="al-link-btn"
                    onClick={() => place(t.id, p.pendingTerm!)}
                  >
                    Place here
                  </button>
                )}
              </label>
              <select
                id={id}
                className="gw-select"
                value={value[t.id] ?? ""}
                disabled={p.locked}
                onChange={(e) => place(t.id, e.target.value)}
              >
                <option value="" disabled>
                  Choose a term…
                </option>
                {labels.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.text}
                  </option>
                ))}
              </select>
              {ok !== undefined && <Mark ok={ok} />}
              {p.done &&
                !ok &&
                (p.attempt.solutionShown || p.attempt.phase === "incorrect") &&
                def.itemFeedback?.[t.id] && (
                  <span className="gw-solution-line">{def.itemFeedback[t.id]}</span>
                )}
              {p.done && !ok && p.attempt.solutionShown && (
                <span className="gw-solution-line">
                  Answer: {def.labels.find((l) => l.id === def.answer[t.id])?.text}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Label a dropped / clicked target from the image (select-term-then-target). */
export function placePendingTerm(
  def: MicroscopyActivityDef,
  a: AttemptState,
  act: (x: AttemptAction) => void,
  target: string,
  term: string,
) {
  if (def.template !== "label_micrograph" || isResolved(a)) return;
  const value = a.response?.kind === "map" ? { ...a.response.value } : {};
  for (const k of Object.keys(value)) if (value[k] === term) delete value[k];
  value[target] = term;
  act({ type: "respond", response: { kind: "map", value } });
}

/** Toggle a spot-the-error flag from the image. */
export function toggleClaim(
  def: MicroscopyActivityDef,
  a: AttemptState,
  act: (x: AttemptAction) => void,
  id: string,
) {
  if (def.template !== "spot_the_error" || isResolved(a)) return;
  const ids = a.response?.kind === "set" ? a.response.ids : [];
  act({
    type: "respond",
    response: { kind: "set", ids: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] },
  });
}

function SpotError(p: ActivityPanelProps & { done: boolean; locked: boolean }) {
  const def = p.def;
  if (def.template !== "spot_the_error") return null;
  const flagged = p.attempt.response?.kind === "set" ? p.attempt.response.ids : [];
  return (
    <fieldset className="gw-options" disabled={p.locked}>
      <legend className="gw-pick-status">
        Flag each label you think is wrong (on the image or here).
      </legend>
      {def.claims.map((c, i) => {
        const on = flagged.includes(c.id);
        const ok = p.done ? c.wrong === on : undefined;
        return (
          <div key={c.id}>
            <label
              className="gw-option"
              data-checked={on || undefined}
              data-result={ok === undefined ? undefined : ok ? "right" : "wrong"}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => toggleClaim(def, p.attempt, p.act, c.id)}
              />
              <span className="gw-option-text">
                <span className="gw-marker-chip" aria-hidden>
                  {i + 1}
                </span>{" "}
                “{c.text}” {on ? "— flagged as wrong" : ""}
              </span>
              {ok !== undefined && <Mark ok={ok} />}
            </label>
            {isResolved(p.attempt) && c.wrong && c.correction && (
              <p className="gw-solution-line">
                <Eye size={14} aria-hidden /> {c.correction}
              </p>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
