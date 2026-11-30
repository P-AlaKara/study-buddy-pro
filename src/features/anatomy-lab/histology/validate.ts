import { normaliseAnswer } from "../pathways/engine/validate";
import type { MicroscopyActivityDef } from "../pathways/engine/types";
import type { SourceRecord } from "../pathways/schema";
import { bounds, geometryIssues, hitGeometry } from "./geometry";
import { rightsBlocker } from "./licences";
import type {
  AnnotationDef,
  AssetRecord,
  ComparisonDef,
  DerivativeSet,
  FeatureDef,
  GuideDef,
  HistologyActivity,
  SpecimenDef,
  TaxonomyGroup,
  TopicDef,
} from "./schema";

/**
 * Content validation — an authoring check run by `npm run test:histology`, never shown to
 * students.
 *
 * Errors make content unusable or misleading: broken references, impossible geometry, version
 * mismatches, missing answers or feedback, invisible or unresolvable targets, answer leakage and
 * media without verified, commercially compatible rights.
 *
 * Expert review does not gate publication (a review pipeline will come later). Review status is
 * still tracked on every record and summarised in `unreviewed`, for information only.
 */

export interface HistologyContent {
  groups: TaxonomyGroup[];
  topics: TopicDef[];
  features: FeatureDef[];
  assets: AssetRecord[];
  derivatives: Record<string, DerivativeSet>;
  specimens: SpecimenDef[];
  annotations: AnnotationDef[];
  guides: GuideDef[];
  comparisons: ComparisonDef[];
  activities: HistologyActivity[];
  sources: Record<string, SourceRecord>;
}

export interface Issue {
  level: "error" | "warning";
  where: string;
  message: string;
}

export interface ValidationReport {
  issues: Issue[];
  errors: Issue[];
  /** What still awaits expert review (informational; never blocks publication). */
  unreviewed: string[];
}

const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

export function validateContent(c: HistologyContent): ValidationReport {
  const issues: Issue[] = [];
  const err = (where: string, message: string) => issues.push({ level: "error", where, message });
  const warn = (where: string, message: string) =>
    issues.push({ level: "warning", where, message });

  const index = <T extends { id: string }>(kind: string, items: T[]) => {
    const m = new Map<string, T>();
    for (const it of items) {
      if (!ID.test(it.id)) err(`${kind} ${it.id}`, "Invalid id (lowercase, digits, hyphens).");
      if (m.has(it.id)) err(`${kind} ${it.id}`, "Duplicate id.");
      m.set(it.id, it);
    }
    return m;
  };
  const groups = index("group", c.groups);
  const topics = index("topic", c.topics);
  const features = index("feature", c.features);
  const assets = index("asset", c.assets);
  const specimens = index("specimen", c.specimens);
  const annotations = index("annotation", c.annotations);
  const activities = index("activity", c.activities);
  index("guide", c.guides);
  index("comparison", c.comparisons);

  // ---------------------------------------------------------------- assets and derivatives
  for (const a of c.assets) {
    const where = `asset ${a.id}`;
    const blocker = rightsBlocker(a);
    const used = c.specimens.some((s) => s.assetId === a.id);
    if (blocker && used) err(where, `Media cannot be used: ${blocker}.`);
    if (!a.source.pageUrl.startsWith("https://")) err(where, "Source page URL missing.");
    if (!/^[0-9a-f]{40}$/.test(a.source.sha1)) err(where, "Original SHA-1 missing.");
    if (!a.modifications.trim()) err(where, "Modifications not documented.");
    if (!Number.isInteger(a.version) || a.version < 1) err(where, "Missing image version.");
    const d = c.derivatives[a.id];
    if (!d) {
      if (used) err(where, "No derivatives generated (run the derivative script).");
      continue;
    }
    if (d.version !== a.version)
      err(where, `Derivatives are version ${d.version}; the asset is version ${a.version}.`);
    if (d.sha1 !== a.source.sha1) err(where, "Derivatives were made from a different original.");
    const [ow, oh] = a.source.originalSize;
    const frame = a.crop ? [a.crop.w, a.crop.h] : [ow, oh];
    if (d.frame[0] !== frame[0] || d.frame[1] !== frame[1])
      err(where, `Derivative frame ${d.frame.join("×")} ≠ canonical frame ${frame.join("×")}.`);
    if (a.crop) {
      const k = a.crop;
      if (k.x < 0 || k.y < 0 || k.x + k.w > ow || k.y + k.h > oh || k.w <= 0 || k.h <= 0)
        err(where, "Crop lies outside the original image.");
    }
    if (d.full.w > d.frame[0] || d.full.h > d.frame[1])
      err(where, "Full derivative is upscaled beyond the original pixels.");
    const ratio = d.frame[0] / d.frame[1];
    for (const k of ["icon", "thumb", "preview", "full"] as const) {
      const f = d[k];
      if (!(f.w > 0 && f.h > 0)) err(where, `Invalid ${k} dimensions.`);
      else if (Math.abs(f.w / f.h - ratio) > 2 / Math.min(f.w, f.h))
        err(where, `${k} aspect ratio differs from the frame (coordinates would misalign).`);
      if (!f.path.startsWith(`${a.id}/v${a.version}/`)) err(where, `${k} path is not versioned.`);
      if (!f.url.startsWith("https://") || !f.url.endsWith(`/${f.path}`))
        err(where, `${k} URL does not point at its storage object.`);
    }
    if (d.preview.w > d.full.w) err(where, "Preview is larger than the full image.");
  }

  // ---------------------------------------------------------------- taxonomy and topics
  for (const t of c.topics) {
    const where = `topic ${t.id}`;
    if (!groups.has(t.groupId)) err(where, `Unknown group ${t.groupId}.`);
    if (t.status === "planned") continue;
    const own = c.specimens.filter((s) => s.topicIds.includes(t.id));
    const thumb = specimens.get(t.thumbnailSpecimenId);
    if (!thumb) err(where, `Unknown thumbnail specimen ${t.thumbnailSpecimenId}.`);
    else if (!thumb.topicIds.includes(t.id))
      err(where, "Thumbnail specimen is not tagged with it.");
    if (!own.some((s) => s.role === "reference" && s.primaryTopicId === t.id))
      err(where, "No annotated reference specimen.");
    if (!t.objectives.length) err(where, "No learning objectives.");
    for (const cw of t.tissue.confusedWith)
      if (cw.topicId && !topics.has(cw.topicId))
        err(where, `Unknown confused topic ${cw.topicId}.`);
    for (const s of t.sourceIds) if (!c.sources[s]) err(where, `Unknown source ${s}.`);
    const preps = new Set(own.map((s) => s.preparationId));
    if (preps.size < 2)
      warn(where, "Only one independent preparation — specimen diversity is limited.");
  }

  // ---------------------------------------------------------------- features
  for (const f of c.features) if (!f.description.trim()) err(`feature ${f.id}`, "No description.");

  // ---------------------------------------------------------------- specimens
  for (const s of c.specimens) {
    const where = `specimen ${s.id}`;
    const a = assets.get(s.assetId);
    if (!a) err(where, `Unknown asset ${s.assetId}.`);
    if (!s.topicIds.length) err(where, "No topic tags.");
    for (const t of s.topicIds) if (!topics.has(t)) err(where, `Unknown topic ${t}.`);
    if (!s.topicIds.includes(s.primaryTopicId)) err(where, "Primary topic is not among its tags.");
    for (const f of s.visibleFeatures) if (!features.has(f)) err(where, `Unknown feature ${f}.`);
    if (s.calibration && !s.calibration.verifiedBy.trim())
      err(where, "Calibration without a verification record.");
    if (!s.description.trim()) err(where, "No description.");
    const own = c.annotations.filter((x) => x.specimenId === s.id);
    if (s.role === "reference" && own.length < 3)
      err(where, "A reference specimen needs at least three annotations.");
  }

  // ---------------------------------------------------------------- annotations
  for (const an of c.annotations) {
    const where = `annotation ${an.id}`;
    const s = specimens.get(an.specimenId);
    if (!s) {
      err(where, `Unknown specimen ${an.specimenId}.`);
      continue;
    }
    const a = assets.get(s.assetId);
    if (!features.has(an.featureId)) err(where, `Unknown feature ${an.featureId}.`);
    else if (!s.visibleFeatures.includes(an.featureId))
      err(where, `Feature ${an.featureId} is not recorded as visible in ${s.id}.`);
    if (a && an.imageVersion !== a.version)
      err(where, `Authored on image version ${an.imageVersion}; asset is version ${a.version}.`);
    for (const m of geometryIssues(an.geometry)) err(where, `Geometry: ${m}.`);
    const d = a && c.derivatives[a.id];
    const aspect = d ? d.frame[1] / d.frame[0] : 1;
    const b = bounds(an.geometry);
    const near =
      hitGeometry(an.geometry, an.label, aspect) ||
      (an.label.x >= b.x0 - 0.04 &&
        an.label.x <= b.x1 + 0.04 &&
        an.label.y >= b.y0 - 0.04 &&
        an.label.y <= b.y1 + 0.04);
    if (!near) err(where, "Label anchor is not on or next to its region.");
    if (!an.description.trim()) err(where, "No description.");
    if (!an.author.trim() || !an.provenance.trim()) err(where, "Author / provenance missing.");
    for (const n of an.neighbours ?? []) {
      const other = annotations.get(n);
      if (!other) err(where, `Unknown neighbour ${n}.`);
      else if (other.specimenId !== an.specimenId)
        err(where, `Neighbour ${n} is on another image.`);
    }
  }

  const annotationOf = (specimenId: string, id: string, where: string) => {
    const an = annotations.get(id);
    if (!an) err(where, `Unknown annotation ${id}.`);
    else if (an.specimenId !== specimenId) err(where, `Annotation ${id} is not on ${specimenId}.`);
    return an;
  };

  // ---------------------------------------------------------------- activities
  const checkActivity = (def: MicroscopyActivityDef, where: string, specimenIds: string[]) => {
    const needSpecimen = (id: string) => {
      const s = specimens.get(id);
      if (!s) err(where, `Unknown specimen ${id}.`);
      else {
        const a = assets.get(s.assetId);
        if (a && rightsBlocker(a)) err(where, `Uses specimen ${id} whose media is not usable.`);
        if (!specimenIds.includes(id)) err(where, `Specimen ${id} missing from specimenIds.`);
      }
      return s;
    };
    if (!def.prompt.trim()) err(where, "No instruction.");
    if (!def.explanation?.trim()) err(where, "No explanation (feedback must teach).");
    if (def.completion !== "correct-or-solution")
      err(where, 'Histology activities complete as "correct-or-solution".');
    switch (def.template) {
      case "identify_image_region": {
        if (!("specimenId" in def)) {
          err(where, "Diagram regions are not used in histology.");
          break;
        }
        const s = needSpecimen(def.specimenId);
        if (!def.accepted.length) err(where, "No accepted regions.");
        const acc = def.accepted.map((id) => annotationOf(def.specimenId, id, where));
        for (const an of acc) {
          const f = an && features.get(an.featureId);
          if (s && f && f.scale === "cellular" && s.detail !== "cellular")
            err(where, `${f.name} cannot be resolved in ${s.id} (tissue-level detail only).`);
        }
        if (def.candidates) {
          for (const id of def.candidates) annotationOf(def.specimenId, id, where);
          if (!def.candidates.some((x) => def.accepted.includes(x)))
            err(where, "Numbered regions must include an accepted region.");
          if (!def.candidates.some((x) => !def.accepted.includes(x)))
            err(where, "Numbered regions must include at least one distractor.");
        } else warn(where, "No numbered-region alternative for keyboard and touch users.");
        // Wrong-answer regions are checked in authored order, so a region nested inside another
        // must be listed first or its specific feedback can never be shown.
        const wrongIds = Object.keys(def.wrongFeedback ?? {});
        const sp = s && assets.get(s.assetId);
        const dd = sp && c.derivatives[sp.id];
        const asp = dd ? dd.frame[1] / dd.frame[0] : 1;
        wrongIds.forEach((id, i) => {
          const an = annotationOf(def.specimenId, id, where);
          if (def.accepted.includes(id))
            err(where, `Wrong-answer feedback on accepted region ${id}.`);
          for (const earlier of wrongIds.slice(0, i)) {
            const e = annotations.get(earlier);
            if (an && e && hitGeometry(e.geometry, an.label, asp))
              err(
                where,
                `List ${id} before ${earlier}: it lies inside it, so its feedback is unreachable.`,
              );
          }
        });
        // An accepted region must never also be a wrong region at the same point.
        for (const id of def.accepted)
          for (const w of Object.keys(def.wrongFeedback ?? {})) {
            const a1 = annotations.get(id),
              a2 = annotations.get(w);
            if (a1 && a2 && a1.featureId === a2.featureId)
              err(where, `Region ${w} shows the same feature as accepted region ${id}.`);
          }
        break;
      }
      case "identify_tissue": {
        needSpecimen(def.specimenId);
        if (def.answerMode === "choice") {
          const ids = (def.options ?? []).map((o) => o.id);
          if (ids.length < 3) err(where, "Offer at least three choices.");
          if (new Set(ids).size !== ids.length) err(where, "Duplicate choice ids.");
          if (!def.correct || !ids.includes(def.correct)) err(where, "Correct choice missing.");
          const correctText = def.options?.find((o) => o.id === def.correct)?.text ?? "";
          if (correctText && normaliseAnswer(def.prompt).includes(normaliseAnswer(correctText)))
            err(where, "The prompt contains the answer.");
        } else {
          const acc = (def.accepted ?? []).map((x) => normaliseAnswer(x));
          if (!acc.length) err(where, "No accepted answers.");
          if (new Set(acc).size !== acc.length)
            err(where, "Accepted answers repeat after normalising.");
          for (const k of Object.keys(def.wrongFeedback ?? {}))
            if (acc.includes(normaliseAnswer(k))) err(where, `"${k}" is both accepted and wrong.`);
          for (const a of acc)
            if (normaliseAnswer(def.prompt).includes(a))
              err(where, "The prompt contains the answer.");
        }
        break;
      }
      case "compare_tissues": {
        needSpecimen(def.specimenA);
        needSpecimen(def.specimenB);
        if (def.specimenA === def.specimenB) err(where, "Compare two different specimens.");
        if (def.statements.length < 3) err(where, "Ask about at least three observations.");
        for (const st of def.statements)
          if (!def.answer[st.id]) err(where, `No answer for statement ${st.id}.`);
        break;
      }
      case "classify_tissue": {
        if (def.specimens.length < 2) err(where, "Classify at least two specimens.");
        if (def.categories.length < 2) err(where, "Offer at least two categories.");
        const cats = def.categories.map((x) => x.id);
        for (const it of def.specimens) {
          needSpecimen(it.specimenId);
          if (!cats.includes(def.answer[it.id] ?? "")) err(where, `No valid answer for ${it.id}.`);
          if (it.id.includes(it.specimenId)) err(where, "Item ids must be neutral.");
        }
        break;
      }
      case "label_micrograph": {
        needSpecimen(def.specimenId);
        if (def.targets.length < 2) err(where, "Label at least two targets.");
        const labels = def.labels.map((l) => l.id);
        const ls = specimens.get(def.specimenId);
        for (const t of def.targets) {
          const an = annotationOf(def.specimenId, t.annotationId, where);
          const f = an && features.get(an.featureId);
          if (ls && f && f.scale === "cellular" && ls.detail !== "cellular")
            err(where, `${f.name} cannot be resolved in ${ls.id}.`);
          if (!labels.includes(def.answer[t.id] ?? "")) err(where, `No valid answer for ${t.id}.`);
        }
        const used = def.targets.map((t) => def.answer[t.id]);
        if (new Set(used).size !== used.length) err(where, "Two targets share one answer.");
        break;
      }
      case "spot_the_error": {
        needSpecimen(def.specimenId);
        const wrong = def.claims.filter((x) => x.wrong);
        if (!wrong.length) err(where, "No deliberate error to find.");
        if (wrong.length === def.claims.length) err(where, "At least one label must be correct.");
        for (const cl of def.claims) {
          const an = annotationOf(def.specimenId, cl.annotationId, where);
          if (cl.wrong && !cl.correction?.trim())
            err(where, `Wrong claim ${cl.id} needs a correction.`);
          const f = an && features.get(an.featureId);
          if (f && cl.wrong && normaliseAnswer(cl.text) === normaliseAnswer(f.name))
            err(where, `Claim ${cl.id} is marked wrong but names the annotated feature.`);
          if (f && !cl.wrong && normaliseAnswer(cl.text) !== normaliseAnswer(an.title ?? f.name))
            warn(where, `Claim ${cl.id} is marked correct but differs from the annotation's name.`);
        }
        break;
      }
      case "match_pairs": {
        const opts = def.options.map((o) => o.id);
        for (const p of def.prompts)
          if (!opts.includes(def.answer[p.id] ?? "")) err(where, `No valid answer for ${p.id}.`);
        break;
      }
      case "multi_choice": {
        const opts = def.options.map((o) => o.id);
        if (!def.correct.length) err(where, "No correct options.");
        for (const id of def.correct) if (!opts.includes(id)) err(where, `Unknown option ${id}.`);
        if (def.correct.length === def.options.length) err(where, "Every option is correct.");
        break;
      }
      case "single_choice": {
        if (!def.options.some((o) => o.id === def.correct)) err(where, "Correct choice missing.");
        break;
      }
    }
  };

  for (const act of c.activities) {
    const where = `activity ${act.id}`;
    if (act.discipline !== "histology") err(where, "Discipline must be histology.");
    if (!groups.has(act.tissueCategory))
      err(where, `Unknown tissue category ${act.tissueCategory}.`);
    for (const t of act.topicIds) if (!topics.has(t)) err(where, `Unknown topic ${t}.`);
    if (!act.neutralTitle.trim()) err(where, "No neutral title.");
    for (const id of act.specimenIds) if (!specimens.has(id)) err(where, `Unknown specimen ${id}.`);
    checkActivity(act.def, where, act.specimenIds);
    const leaks = (text: string) =>
      act.topicIds.some((t) => {
        const tp = topics.get(t);
        return !!tp && normaliseAnswer(text).includes(normaliseAnswer(tp.title));
      });
    if (act.practice && leaks(act.neutralTitle)) err(where, "Neutral title names the topic.");
    if (act.practice && (act.def.hints ?? []).some(leaks))
      err(where, "A hint names the tissue being identified.");
  }

  // ---------------------------------------------------------------- guides
  for (const g of c.guides) {
    const where = `guide ${g.id}`;
    const s = specimens.get(g.specimenId);
    if (!s) err(where, `Unknown specimen ${g.specimenId}.`);
    if (g.cards.length < 3) err(where, "A guide needs at least three cards.");
    for (const card of g.cards) {
      const w = `${where} › ${card.id}`;
      for (const id of card.focus ?? []) annotationOf(g.specimenId, id, w);
      if (card.check) {
        checkActivity(card.check, w, [g.specimenId]);
        // Framing the answer before asking for it would give it away.
        const d = card.check;
        if (d.template === "identify_image_region" && "specimenId" in d)
          for (const id of card.focus ?? [])
            if (d.accepted.includes(id))
              err(w, `Card focuses on ${id}, the answer to its own check.`);
      }
    }
    if (!g.cards.some((x) => x.check)) err(where, "A guide needs at least one student action.");
  }

  // ---------------------------------------------------------------- comparisons
  for (const cmp of c.comparisons) {
    const where = `comparison ${cmp.id}`;
    const a = specimens.get(cmp.specimenA);
    const b = specimens.get(cmp.specimenB);
    if (!a || !b) err(where, "Unknown specimen.");
    if (a && !a.topicIds.includes(cmp.topicA)) err(where, "Specimen A does not show topic A.");
    if (b && !b.topicIds.includes(cmp.topicB)) err(where, "Specimen B does not show topic B.");
    for (const p of cmp.prompts) {
      for (const id of p.focusA ?? []) annotationOf(cmp.specimenA, id, where);
      for (const id of p.focusB ?? []) annotationOf(cmp.specimenB, id, where);
    }
    const act = activities.get(cmp.activityId);
    if (!act || act.def.template !== "compare_tissues")
      err(where, "Missing compare_tissues activity.");
    else if (act.def.specimenA !== cmp.specimenA || act.def.specimenB !== cmp.specimenB)
      err(where, "The comparison activity uses different specimens.");
  }

  // ---------------------------------------------------------------- review status (informational)
  const pending: string[] = [];
  const unreviewed = <T extends { reviewStatus: string }>(xs: T[]) =>
    xs.filter((x) => x.reviewStatus !== "reviewed").length;
  const note = (n: number, what: string) => n && pending.push(`${n} ${what}`);
  note(unreviewed(c.topics.filter((t) => t.status !== "planned")), "topics");
  note(unreviewed(c.specimens), "specimens");
  note(unreviewed(c.annotations), "annotations");
  note(unreviewed(c.guides), "guides");
  note(unreviewed(c.comparisons), "comparisons");
  note(unreviewed(c.activities), "activities");
  note(Object.values(c.sources).filter((x) => x.reviewStatus !== "reviewed").length, "sources");

  const errors = issues.filter((i) => i.level === "error");
  return { issues, errors, unreviewed: pending };
}
