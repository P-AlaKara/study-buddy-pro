import type {
  AssembleSceneActivity,
  CategorizeItemsActivity,
  ClassifyTissueActivity,
  CompareTissuesActivity,
  EngineActivity,
  IdentifyTissueActivity,
  LabelAnchorsActivity,
  LabelMicrographActivity,
  MatchPairsActivity,
  MicrographRegionActivity,
  OrderItemsActivity,
  SpotTheErrorActivity,
  ValidationContext,
  ValidationResult,
} from "./types";
import { isMicrographRegion } from "./types";

/**
 * Deterministic validation. Answers are checked only against curated answers, canonical
 * structure ids, explicit aliases and authored rules — never fuzzy matching or AI grading.
 */

/**
 * Normalise a typed anatomical name: case, accents, apostrophes, punctuation and spacing, a
 * leading "the", and a leading side word that matches the lesson's side. Nothing else — every
 * other variant ("sartorius muscle") must be an explicit accepted alias.
 */
export function normaliseAnswer(text: string, side?: "left" | "right"): string {
  let s = text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  s = s.replace(/^the /, "");
  if (side && s.startsWith(`${side} `)) s = s.slice(side.length + 1);
  return s;
}

export type Response =
  | { kind: "choice"; id: string | null }
  | { kind: "choices"; ids: string[] }
  | { kind: "structure"; id: string | null }
  | { kind: "text"; text: string }
  | { kind: "region"; id: string | null }
  /** A marked point in normalised image coordinates (micrograph identification). */
  | { kind: "point"; x: number; y: number }
  | { kind: "map"; value: Record<string, string> }
  | { kind: "order"; ids: string[] }
  | { kind: "set"; ids: string[] }
  | { kind: "case"; answers: Record<string, Response> };

/** The response an activity starts with (never pre-filled with an answer). */
export function emptyResponse(def: EngineActivity): Response | null {
  switch (def.template) {
    case "single_choice":
      return { kind: "choice", id: null };
    case "multi_choice":
      return { kind: "choices", ids: [] };
    case "identify_3d":
      return { kind: "structure", id: null };
    case "unlabel_3d":
      return { kind: "text", text: "" };
    case "identify_image_region":
      return { kind: "region", id: null };
    case "identify_tissue":
      return def.answerMode === "text" ? { kind: "text", text: "" } : { kind: "choice", id: null };
    case "match_pairs":
    case "categorize_items":
    case "label_anchors":
    case "compare_tissues":
    case "classify_tissue":
    case "label_micrograph":
      return { kind: "map", value: {} };
    case "spot_the_error":
      return { kind: "set", ids: [] };
    case "order_items":
      return { kind: "order", ids: [...def.initialOrder] };
    case "assemble_scene":
      return { kind: "set", ids: [] };
    case "clinical_case_chain":
      return { kind: "case", answers: {} };
    default:
      return null;
  }
}

/** Whether a response is complete enough to check (every item answered). */
export function isAnswerable(def: EngineActivity, r: Response | null): boolean {
  if (!r) return false;
  switch (def.template) {
    case "single_choice":
      return r.kind === "choice" && !!r.id;
    case "multi_choice":
      return r.kind === "choices" && r.ids.length > 0;
    case "identify_3d":
      return r.kind === "structure" && !!r.id;
    case "unlabel_3d":
      return r.kind === "text" && r.text.trim().length > 0;
    case "identify_image_region":
      return (r.kind === "region" && !!r.id) || r.kind === "point";
    case "identify_tissue":
      return (r.kind === "choice" && !!r.id) || (r.kind === "text" && r.text.trim().length > 0);
    case "compare_tissues":
      return r.kind === "map" && def.statements.every((x) => !!r.value[x.id]);
    case "classify_tissue":
      return r.kind === "map" && def.specimens.every((x) => !!r.value[x.id]);
    case "label_micrograph":
      return r.kind === "map" && def.targets.every((t) => !!r.value[t.id]);
    case "spot_the_error":
      // Flagging nothing is a legitimate answer only if the student has looked: allow it.
      return r.kind === "set";
    case "match_pairs":
      return r.kind === "map" && def.prompts.every((p) => !!r.value[p.id]);
    case "categorize_items":
      return r.kind === "map" && def.items.every((i) => !!r.value[i.id]);
    case "label_anchors":
      return r.kind === "map" && def.anchors.every((a) => !!r.value[a.id]);
    case "order_items":
      return r.kind === "order" && r.ids.length === def.items.length;
    case "assemble_scene":
      return r.kind === "set" && r.ids.length > 0;
    default:
      return false;
  }
}

const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

function mapResult(
  keys: string[],
  answer: Record<string, string>,
  given: Record<string, string>,
  feedback: Record<string, string> | undefined,
  describe: (key: string) => string,
): ValidationResult {
  const items: Record<string, boolean> = {};
  const messages: string[] = [];
  let n = 0;
  for (const k of keys) {
    const ok = given[k] === answer[k];
    items[k] = ok;
    if (ok) n++;
    else if (feedback?.[k]) messages.push(`${describe(k)}: ${feedback[k]}`);
  }
  return { correct: n === keys.length, items, correctCount: n, total: keys.length, messages };
}

export function validate(
  def: EngineActivity,
  r: Response | null,
  ctx: ValidationContext,
): ValidationResult {
  if (isMicrographRegion(def)) return validateMicrographRegion(def, r, ctx);
  switch (def.template) {
    case "single_choice": {
      const id = r?.kind === "choice" ? r.id : null;
      const correct = id === def.correct;
      const chosen = def.options.find((o) => o.id === id);
      return { correct, messages: !correct && chosen?.feedback ? [chosen.feedback] : [] };
    }
    case "multi_choice": {
      const ids = r?.kind === "choices" ? r.ids : [];
      const items: Record<string, boolean> = {};
      const messages: string[] = [];
      let n = 0;
      for (const o of def.options) {
        const should = def.correct.includes(o.id);
        const did = ids.includes(o.id);
        items[o.id] = should === did;
        if (should === did) n++;
        else if (did && o.feedback) messages.push(o.feedback);
      }
      const missed = def.correct.filter((c) => !ids.includes(c)).length;
      if (missed && !messages.length)
        messages.push(
          missed === 1
            ? "One correct option is still unselected."
            : `${missed} correct options are still unselected.`,
        );
      return {
        correct: sameSet(ids, def.correct),
        items,
        correctCount: n,
        total: def.options.length,
        messages,
      };
    }
    case "identify_3d": {
      const id = r?.kind === "structure" ? r.id : null;
      const correct = !!id && ctx.matchesStructure(id, def.target);
      const messages: string[] = [];
      if (!correct && id && def.wrongFeedback) {
        const hit = Object.keys(def.wrongFeedback).find((k) => ctx.matchesStructure(id, k));
        if (hit) messages.push(def.wrongFeedback[hit]!);
      }
      return { correct, messages };
    }
    case "unlabel_3d": {
      const text = r?.kind === "text" ? normaliseAnswer(r.text, ctx.side) : "";
      const accepted = def.accepted.map((a) => normaliseAnswer(a, ctx.side));
      const correct = !!text && accepted.includes(text);
      const fb = def.wrongFeedback
        ? Object.entries(def.wrongFeedback).find(([k]) => normaliseAnswer(k, ctx.side) === text)
        : undefined;
      return { correct, messages: !correct && fb ? [fb[1]] : [] };
    }
    case "identify_image_region": {
      const id = r?.kind === "region" ? r.id : null;
      const correct = id === def.target;
      return {
        correct,
        messages: !correct && id && def.wrongFeedback?.[id] ? [def.wrongFeedback[id]!] : [],
      };
    }
    case "identify_tissue":
      return validateTissue(def, r);
    case "compare_tissues":
      return validateCompare(def, r);
    case "classify_tissue":
      return validateClassify(def, r);
    case "label_micrograph":
      return validateMicrographLabels(def, r);
    case "spot_the_error":
      return validateSpotError(def, r);
    case "match_pairs":
      return validateMatch(def, r);
    case "categorize_items":
      return validateCategorize(def, r);
    case "label_anchors":
      return validateLabels(def, r);
    case "order_items":
      return validateOrder(def, r);
    case "assemble_scene":
      return validateAssembly(def, r, ctx);
    default:
      return { correct: true, messages: [] };
  }
}

function validateMatch(def: MatchPairsActivity, r: Response | null) {
  const given = r?.kind === "map" ? r.value : {};
  return mapResult(
    def.prompts.map((p) => p.id),
    def.answer,
    given,
    def.itemFeedback,
    (k) => def.prompts.find((p) => p.id === k)?.text ?? k,
  );
}

function validateCategorize(def: CategorizeItemsActivity, r: Response | null) {
  const given = r?.kind === "map" ? r.value : {};
  return mapResult(
    def.items.map((i) => i.id),
    def.answer,
    given,
    def.itemFeedback,
    (k) => def.items.find((i) => i.id === k)?.text ?? k,
  );
}

function validateLabels(def: LabelAnchorsActivity, r: Response | null) {
  const given = r?.kind === "map" ? r.value : {};
  const res = mapResult(
    def.anchors.map((a) => a.id),
    def.answer,
    given,
    undefined,
    (k) => k,
  );
  // A label may be used once; a duplicate is reported explicitly.
  const used = Object.values(given);
  if (new Set(used).size !== used.length)
    res.messages.push("Each label belongs to one place only — one label has been used twice.");
  return res;
}

function validateOrder(def: OrderItemsActivity, r: Response | null): ValidationResult {
  const ids = r?.kind === "order" ? r.ids : [];
  const items: Record<string, boolean> = {};
  let n = 0;
  def.correctOrder.forEach((id, i) => {
    const ok = ids[i] === id;
    items[id] = ok;
    if (ok) n++;
  });
  const correct = n === def.correctOrder.length && ids.length === def.correctOrder.length;
  const messages: string[] = [];
  if (!correct)
    messages.push(
      n === 0
        ? `None of the positions is right yet. Work from ${def.startLabel.toLowerCase()} to ${def.endLabel.toLowerCase()}.`
        : `${n} of ${def.correctOrder.length} positions are right.`,
    );
  return { correct, items, correctCount: n, total: def.correctOrder.length, messages };
}

function validateAssembly(
  def: AssembleSceneActivity,
  r: Response | null,
  ctx: ValidationContext,
): ValidationResult {
  const ids = r?.kind === "set" ? r.ids : [];
  const items: Record<string, boolean> = {};
  const messages: string[] = [];
  let n = 0;
  for (const c of def.candidates) {
    const should = def.required.some((q) => q === c || ctx.matchesStructure(c, q));
    const did = ids.includes(c);
    items[c] = should === did;
    if (should === did) n++;
    else if (def.itemFeedback?.[c]) messages.push(def.itemFeedback[c]!);
  }
  const missing = def.required.filter((q) => !ids.includes(q)).length;
  const extra = ids.filter((i) => !def.required.includes(i)).length;
  if (!messages.length && (missing || extra))
    messages.push(
      [
        missing ? `${missing} required structure${missing > 1 ? "s are" : " is"} missing` : "",
        extra ? `${extra} structure${extra > 1 ? "s do" : " does"} not belong` : "",
      ]
        .filter(Boolean)
        .join("; ") + ".",
    );
  return {
    correct: missing === 0 && extra === 0,
    items,
    correctCount: n,
    total: def.candidates.length,
    messages,
  };
}

// ------------------------------------------------------------------ micrograph templates

function validateMicrographRegion(
  def: MicrographRegionActivity,
  r: Response | null,
  ctx: ValidationContext,
): ValidationResult {
  // A numbered candidate region (keyboard / touch alternative) is judged by its id.
  if (r?.kind === "region") {
    const correct = !!r.id && def.accepted.includes(r.id);
    const fb = !correct && r.id ? def.wrongFeedback?.[r.id] : undefined;
    return { correct, messages: fb ? [fb] : [] };
  }
  if (r?.kind !== "point" || !ctx.hitRegion) return { correct: false, messages: [] };
  const p = { x: r.x, y: r.y };
  const correct = def.accepted.some((id) => ctx.hitRegion!(id, p));
  if (correct) return { correct, messages: [] };
  const wrong = Object.keys(def.wrongFeedback ?? {}).find((id) => ctx.hitRegion!(id, p));
  if (wrong) return { correct, messages: [def.wrongFeedback![wrong]!] };
  return { correct, messages: def.missFeedback ? [def.missFeedback] : [] };
}

function validateTissue(def: IdentifyTissueActivity, r: Response | null): ValidationResult {
  if (def.answerMode === "choice") {
    const id = r?.kind === "choice" ? r.id : null;
    const correct = !!id && id === def.correct;
    const chosen = def.options?.find((o) => o.id === id);
    return { correct, messages: !correct && chosen?.feedback ? [chosen.feedback] : [] };
  }
  const text = r?.kind === "text" ? normaliseAnswer(r.text) : "";
  const correct = !!text && (def.accepted ?? []).some((a) => normaliseAnswer(a) === text);
  const fb = def.wrongFeedback
    ? Object.entries(def.wrongFeedback).find(([k]) => normaliseAnswer(k) === text)
    : undefined;
  return { correct, messages: !correct && fb ? [fb[1]] : [] };
}

function validateCompare(def: CompareTissuesActivity, r: Response | null) {
  const given = r?.kind === "map" ? r.value : {};
  return mapResult(
    def.statements.map((x) => x.id),
    def.answer,
    given,
    def.itemFeedback,
    (k) => def.statements.find((x) => x.id === k)?.text ?? k,
  );
}

function validateClassify(def: ClassifyTissueActivity, r: Response | null) {
  const given = r?.kind === "map" ? r.value : {};
  return mapResult(
    def.specimens.map((x) => x.id),
    def.answer,
    given,
    def.itemFeedback,
    (k) => `Specimen ${def.specimens.findIndex((x) => x.id === k) + 1}`,
  );
}

function validateMicrographLabels(def: LabelMicrographActivity, r: Response | null) {
  const given = r?.kind === "map" ? r.value : {};
  const res = mapResult(
    def.targets.map((t) => t.id),
    def.answer,
    given,
    def.itemFeedback,
    (k) => `Target ${def.targets.findIndex((t) => t.id === k) + 1}`,
  );
  const used = Object.values(given);
  if (new Set(used).size !== used.length)
    res.messages.push("Each term belongs to one target only — one term has been used twice.");
  return res;
}

function validateSpotError(def: SpotTheErrorActivity, r: Response | null): ValidationResult {
  const flagged = r?.kind === "set" ? r.ids : [];
  const items: Record<string, boolean> = {};
  let n = 0;
  for (const c of def.claims) {
    const ok = c.wrong === flagged.includes(c.id);
    items[c.id] = ok;
    if (ok) n++;
  }
  const missed = def.claims.filter((c) => c.wrong && !flagged.includes(c.id)).length;
  const falseAlarms = def.claims.filter((c) => !c.wrong && flagged.includes(c.id)).length;
  const messages: string[] = [];
  if (missed)
    messages.push(
      missed === 1
        ? "One incorrect label is still unflagged."
        : `${missed} incorrect labels are still unflagged.`,
    );
  if (falseAlarms)
    messages.push(
      falseAlarms === 1
        ? "One label you flagged is actually correct."
        : `${falseAlarms} labels you flagged are actually correct.`,
    );
  return {
    correct: missed === 0 && falseAlarms === 0,
    items,
    correctCount: n,
    total: def.claims.length,
    messages,
  };
}

/** The correct response, used when the solution is shown. */
export function solutionOf(def: EngineActivity): Response | null {
  if (isMicrographRegion(def)) return { kind: "region", id: def.accepted[0] ?? null };
  switch (def.template) {
    case "single_choice":
      return { kind: "choice", id: def.correct };
    case "multi_choice":
      return { kind: "choices", ids: [...def.correct] };
    case "identify_3d":
      return { kind: "structure", id: def.target };
    case "unlabel_3d":
      return { kind: "text", text: def.accepted[0] ?? "" };
    case "identify_image_region":
      return { kind: "region", id: def.target };
    case "identify_tissue":
      return def.answerMode === "text"
        ? { kind: "text", text: def.accepted?.[0] ?? "" }
        : { kind: "choice", id: def.correct ?? null };
    case "spot_the_error":
      return { kind: "set", ids: def.claims.filter((c) => c.wrong).map((c) => c.id) };
    case "match_pairs":
    case "categorize_items":
    case "label_anchors":
    case "compare_tissues":
    case "classify_tissue":
    case "label_micrograph":
      return { kind: "map", value: { ...def.answer } };
    case "order_items":
      return { kind: "order", ids: [...def.correctOrder] };
    case "assemble_scene":
      return { kind: "set", ids: [...def.required] };
    default:
      return null;
  }
}
