import { useId, useMemo } from "react";
import { ArrowDown, ArrowUp, Check, Eye, Hash, X } from "lucide-react";
import type { Catalog } from "../../../catalog/catalog";
import type { AttemptAction, AttemptState } from "../../engine/lifecycle";
import type {
  AssembleSceneActivity,
  CategorizeItemsActivity,
  Choice,
  Identify3dActivity,
  IdentifyImageRegionActivity,
  LabelAnchorsActivity,
  MatchPairsActivity,
  MultiChoiceActivity,
  OrderItemsActivity,
  SingleChoiceActivity,
  Unlabel3dActivity,
} from "../../engine/types";
import type { Response } from "../../engine/validate";
import { displayName, matchesStructure } from "../../scene-config";
import type { ModuleDef } from "../../schema";
import { isImeComposing } from "@/lib/ime";

/**
 * Response controls for each template. Every control works with keyboard and touch; nothing
 * needs drag-and-drop or precise 3D picking (identify_3d offers numbered markers instead).
 * After submission the views show per-item correctness with icons and words, never colour alone.
 */

export interface ViewCtx {
  catalog: Catalog;
  module: ModuleDef;
  retrieval: boolean;
  /** No more changes (resolved, or the activity is unavailable). */
  locked: boolean;
  stepId: string;
}

interface Props<D> {
  def: D;
  attempt: AttemptState;
  act: (a: AttemptAction) => void;
  ctx: ViewCtx;
}

const respond = (act: (a: AttemptAction) => void, response: Response) =>
  act({ type: "respond", response });

/** Stable per-step shuffle (so the answer's position is not an authoring artefact). */
export function stableShuffle<T>(items: T[], seed: string, key: (t: T) => string): T[] {
  const h = (s: string) => {
    let x = 2166136261;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
    return x >>> 0;
  };
  return [...items].sort((a, b) => h(seed + key(a)) - h(seed + key(b)));
}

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

const showResult = (a: AttemptState) => !!a.result && a.phase !== "answering";

// ------------------------------------------------------------------ single / multi choice

export function SingleChoiceView({ def, attempt, act, ctx }: Props<SingleChoiceActivity>) {
  const name = useId();
  const chosen = attempt.response?.kind === "choice" ? attempt.response.id : null;
  const done = showResult(attempt) || attempt.phase === "revealed";
  return (
    <fieldset className="gw-options" disabled={ctx.locked}>
      <legend className="sr-only">{def.prompt}</legend>
      {def.options.map((o) => (
        <OptionRow
          key={o.id}
          type="radio"
          name={name}
          option={o}
          checked={chosen === o.id}
          onChange={() => respond(act, { kind: "choice", id: o.id })}
          result={
            done
              ? o.id === def.correct
                ? chosen === o.id
                  ? "right"
                  : attempt.solutionShown
                    ? "answer"
                    : undefined
                : chosen === o.id
                  ? "wrong"
                  : undefined
              : undefined
          }
        />
      ))}
    </fieldset>
  );
}

export function MultiChoiceView({ def, attempt, act, ctx }: Props<MultiChoiceActivity>) {
  const ids = attempt.response?.kind === "choices" ? attempt.response.ids : [];
  const done = showResult(attempt) || attempt.phase === "revealed";
  return (
    <fieldset className="gw-options" disabled={ctx.locked}>
      <legend className="sr-only">{def.prompt}</legend>
      {def.options.map((o) => {
        const on = ids.includes(o.id);
        const should = def.correct.includes(o.id);
        return (
          <OptionRow
            key={o.id}
            type="checkbox"
            option={o}
            checked={on}
            onChange={() =>
              respond(act, {
                kind: "choices",
                ids: on ? ids.filter((x) => x !== o.id) : [...ids, o.id],
              })
            }
            result={
              done
                ? should && on
                  ? "right"
                  : should && attempt.solutionShown
                    ? "answer"
                    : !should && on
                      ? "wrong"
                      : undefined
                : undefined
            }
          />
        );
      })}
    </fieldset>
  );
}

function OptionRow({
  type,
  name,
  option,
  checked,
  onChange,
  result,
}: {
  type: "radio" | "checkbox";
  name?: string;
  option: Choice;
  checked: boolean;
  onChange: () => void;
  result?: "right" | "wrong" | "answer" | undefined;
}) {
  return (
    <label className="gw-option" data-checked={checked || undefined} data-result={result}>
      <input type={type} name={name} checked={checked} onChange={onChange} />
      <span className="gw-option-text">{option.text}</span>
      {result === "right" && <Mark ok />}
      {result === "wrong" && <Mark ok={false} />}
      {result === "answer" && <Mark ok label="Correct answer" />}
    </label>
  );
}

// ------------------------------------------------------------------ 3D identification

export function Identify3dView({
  def,
  attempt,
  act,
  ctx,
  markersOn,
  setMarkersOn,
}: Props<Identify3dActivity> & { markersOn: boolean; setMarkersOn: (v: boolean) => void }) {
  const picked = attempt.response?.kind === "structure" ? attempt.response.id : null;
  const candidates = useMemo(
    () => stableShuffle(def.candidates, ctx.stepId, (x) => x),
    [def.candidates, ctx.stepId],
  );
  const resolved = attempt.phase !== "answering" && !!attempt.result;
  const match = matchesStructure(ctx.catalog, ctx.module.side);
  const pickedIndex = picked ? candidates.findIndex((c) => match(picked, c)) : -1;
  return (
    <div className="gw-identify">
      <p className="gw-pick-status" aria-live="polite">
        {!picked
          ? "Nothing selected yet. Tap or click a structure on the model."
          : resolved || attempt.phase === "revealed"
            ? `You selected: ${displayName(ctx.catalog, picked)}`
            : pickedIndex >= 0 && markersOn
              ? `Selected: marker ${pickedIndex + 1}. Names stay hidden until you check.`
              : "Structure selected. Names stay hidden until you check."}
      </p>
      {!ctx.locked && (
        <div className="gw-alt">
          <button
            type="button"
            className="al-link-btn"
            aria-pressed={markersOn}
            onClick={() => setMarkersOn(!markersOn)}
          >
            <Hash size={14} />
            {markersOn ? "Hide numbered markers" : "Use numbered markers instead of picking in 3D"}
          </button>
          {markersOn && (
            <div className="gw-marker-choices" role="radiogroup" aria-label="Numbered markers">
              {candidates.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={pickedIndex === i}
                  aria-label={`Marker ${i + 1}`}
                  onClick={() => respond(act, { kind: "structure", id: c })}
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

export function identifyMarkers(def: Identify3dActivity, stepId: string): string[] {
  return stableShuffle(def.candidates, stepId, (x) => x);
}

export function Unlabel3dView({
  def,
  attempt,
  act,
  ctx,
  onSubmit,
}: Props<Unlabel3dActivity> & { onSubmit: () => void }) {
  const id = useId();
  const text = attempt.response?.kind === "text" ? attempt.response.text : "";
  return (
    <div className="gw-unlabel">
      <label htmlFor={id} className="gw-field-label">
        Name of the highlighted structure
      </label>
      <input
        id={id}
        className="gw-text"
        value={text}
        disabled={ctx.locked}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => respond(act, { kind: "text", text: e.target.value })}
        onKeyDown={(e) => {
          if (isImeComposing(e)) return;
          if (e.key === "Enter") {
            e.preventDefault();
            onSubmit();
          }
        }}
      />
      {(attempt.solutionShown || attempt.phase === "correct") && (
        <p className="gw-solution-line">
          <Eye size={14} aria-hidden /> Accepted answer: <strong>{def.accepted[0]}</strong>
        </p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ diagram identification

export function RegionView({ attempt }: Pick<Props<IdentifyImageRegionActivity>, "attempt">) {
  const sel = attempt.response?.kind === "region" ? attempt.response.id : null;
  return (
    <p className="gw-pick-status" aria-live="polite">
      {sel
        ? "Region selected. Check when you're ready."
        : "Select a region on the schematic (Tab and Enter work too)."}
    </p>
  );
}

// ------------------------------------------------------------------ match, categorize, order

export function MatchView({ def, attempt, act, ctx }: Props<MatchPairsActivity>) {
  const value = attempt.response?.kind === "map" ? attempt.response.value : {};
  const done = showResult(attempt) || attempt.phase === "revealed";
  const options = useMemo(
    () => stableShuffle(def.options, ctx.stepId, (o) => o.id),
    [def.options, ctx.stepId],
  );
  return (
    <ul className="gw-rows">
      {def.prompts.map((p) => {
        const ok = done ? value[p.id] === def.answer[p.id] : undefined;
        return (
          <li
            key={p.id}
            className="gw-row"
            data-result={ok === undefined ? undefined : ok ? "right" : "wrong"}
          >
            <label className="gw-row-label" htmlFor={`m-${ctx.stepId}-${p.id}`}>
              {p.text}
            </label>
            <select
              id={`m-${ctx.stepId}-${p.id}`}
              className="gw-select"
              value={value[p.id] ?? ""}
              disabled={ctx.locked}
              onChange={(e) =>
                respond(act, { kind: "map", value: { ...value, [p.id]: e.target.value } })
              }
            >
              <option value="" disabled>
                Choose…
              </option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.text}
                </option>
              ))}
            </select>
            {ok !== undefined && <Mark ok={ok} />}
            {done && !ok && attempt.solutionShown && (
              <span className="gw-solution-line">
                Answer: {def.options.find((o) => o.id === def.answer[p.id])?.text}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function CategorizeView({ def, attempt, act, ctx }: Props<CategorizeItemsActivity>) {
  const value = attempt.response?.kind === "map" ? attempt.response.value : {};
  const done = showResult(attempt) || attempt.phase === "revealed";
  return (
    <ul className="gw-rows">
      {def.items.map((item) => {
        const ok = done ? value[item.id] === def.answer[item.id] : undefined;
        return (
          <li
            key={item.id}
            className="gw-row"
            data-result={ok === undefined ? undefined : ok ? "right" : "wrong"}
          >
            <span className="gw-row-label" id={`c-${ctx.stepId}-${item.id}`}>
              {item.text}
              {ok !== undefined && <Mark ok={ok} />}
            </span>
            <div
              className="gw-seg"
              role="radiogroup"
              aria-labelledby={`c-${ctx.stepId}-${item.id}`}
            >
              {def.categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={value[item.id] === c.id}
                  disabled={ctx.locked}
                  onClick={() =>
                    respond(act, { kind: "map", value: { ...value, [item.id]: c.id } })
                  }
                >
                  {c.label}
                </button>
              ))}
            </div>
            {done && !ok && attempt.solutionShown && (
              <span className="gw-solution-line">
                Answer: {def.categories.find((c) => c.id === def.answer[item.id])?.label}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function OrderView({ def, attempt, act, ctx }: Props<OrderItemsActivity>) {
  const ids = attempt.response?.kind === "order" ? attempt.response.ids : def.initialOrder;
  const done = showResult(attempt) || attempt.phase === "revealed";
  const text = (id: string) => def.items.find((i) => i.id === id)?.text ?? id;
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    const next = [...ids];
    [next[i], next[j]] = [next[j]!, next[i]!];
    respond(act, { kind: "order", ids: next });
  };
  return (
    <div className="gw-order">
      <p className="gw-order-end">{def.startLabel}</p>
      <ol className="gw-rows">
        {ids.map((id, i) => {
          const ok = done ? def.correctOrder[i] === id : undefined;
          return (
            <li
              key={id}
              className="gw-row gw-order-row"
              data-result={ok === undefined ? undefined : ok ? "right" : "wrong"}
            >
              <span className="gw-order-n" aria-hidden>
                {i + 1}
              </span>
              <span className="gw-row-label">{text(id)}</span>
              {ok !== undefined && <Mark ok={ok} />}
              {!ctx.locked && (
                <span className="gw-order-btns">
                  <button
                    type="button"
                    className="al-icon-btn sm"
                    aria-label={`Move ${text(id)} up`}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    className="al-icon-btn sm"
                    aria-label={`Move ${text(id)} down`}
                    disabled={i === ids.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown size={15} />
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="gw-order-end">{def.endLabel}</p>
      {done && attempt.solutionShown && ids.join() !== def.correctOrder.join() && (
        <p className="gw-solution-line">Correct order: {def.correctOrder.map(text).join(" → ")}</p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ labels and assembly

export function LabelAnchorsView({ def, attempt, act, ctx }: Props<LabelAnchorsActivity>) {
  const value = attempt.response?.kind === "map" ? attempt.response.value : {};
  const done = showResult(attempt) || attempt.phase === "revealed";
  const labels = useMemo(
    () => stableShuffle(def.labels, ctx.stepId, (l) => l.id),
    [def.labels, ctx.stepId],
  );
  return (
    <ul className="gw-rows">
      {def.anchors.map((a, i) => {
        const ok = done ? value[a.id] === def.answer[a.id] : undefined;
        return (
          <li
            key={a.id}
            className="gw-row"
            data-result={ok === undefined ? undefined : ok ? "right" : "wrong"}
          >
            <label className="gw-row-label" htmlFor={`l-${ctx.stepId}-${a.id}`}>
              <span className="gw-marker-chip" aria-hidden>
                {i + 1}
              </span>
              Marker {i + 1}
            </label>
            <select
              id={`l-${ctx.stepId}-${a.id}`}
              className="gw-select"
              value={value[a.id] ?? ""}
              disabled={ctx.locked}
              onChange={(e) =>
                respond(act, { kind: "map", value: { ...value, [a.id]: e.target.value } })
              }
            >
              <option value="" disabled>
                Choose a label…
              </option>
              {labels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.text}
                </option>
              ))}
            </select>
            {ok !== undefined && <Mark ok={ok} />}
            {done && !ok && attempt.solutionShown && (
              <span className="gw-solution-line">
                Answer: {def.labels.find((l) => l.id === def.answer[a.id])?.text}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function AssembleView({ def, attempt, act, ctx }: Props<AssembleSceneActivity>) {
  const ids = attempt.response?.kind === "set" ? attempt.response.ids : [];
  const done = showResult(attempt) || attempt.phase === "revealed";
  const items = attempt.result?.items;
  return (
    <div className="gw-chips" role="group" aria-label="Structures to add">
      {def.candidates.map((c) => {
        const on = ids.includes(c);
        const ok = done && items ? items[c] : undefined;
        return (
          <button
            key={c}
            type="button"
            className="gw-chip"
            aria-pressed={on}
            disabled={ctx.locked}
            data-result={ok === undefined ? undefined : ok ? "right" : "wrong"}
            onClick={() =>
              respond(act, { kind: "set", ids: on ? ids.filter((x) => x !== c) : [...ids, c] })
            }
          >
            {on ? (
              <Check size={14} strokeWidth={3} aria-hidden />
            ) : (
              <span className="gw-chip-dot" aria-hidden />
            )}
            {displayName(ctx.catalog, c)}
            {ok === false && <span className="sr-only">(incorrect)</span>}
          </button>
        );
      })}
    </div>
  );
}
