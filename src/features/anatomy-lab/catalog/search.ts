import { SYSTEMS, type SystemId } from "../engine/anatomy";
import { getStructure, stripSide, type Catalog, type Laterality } from "./catalog";
import { walkRegions, REGION_TREE } from "./regions";

/**
 * Local anatomical search. The index is built once from the catalogue (no request per keystroke)
 * and covers every named concept in the dataset, the navigation regions, the systems and any
 * content-only reference records.
 */

export type SearchKind = "structure" | "group" | "region" | "system" | "reference";

export interface SearchEntry {
  kind: SearchKind;
  id: string;
  name: string;
  /** Normalised name. */
  text: string;
  words: string[];
  aliases: string[];
  /** Number of meshes (structures/groups) — groups of hundreds rank lower. */
  size: number;
}

export interface SearchHit {
  entry: SearchEntry;
  score: number;
  /** Which alias matched, if the name itself did not. */
  via?: string;
}

/**
 * Common anatomical synonyms and spelling variants (keyed by side-less, lower-case dataset name).
 * These are terminology equivalences only — no anatomical facts.
 */
export const SYNONYMS: Record<string, string[]> = {
  femur: ["thigh bone", "thighbone"],
  patella: ["kneecap", "knee cap"],
  tibia: ["shin bone", "shinbone"],
  clavicle: ["collarbone", "collar bone"],
  scapula: ["shoulder blade"],
  "hip bone": ["os coxae", "innominate bone", "coxal bone", "pelvic bone"],
  esophagus: ["oesophagus", "gullet"],
  trachea: ["windpipe"],
  "great saphenous vein": ["long saphenous vein"],
  "fibularis longus": ["peroneus longus"],
  "fibularis brevis": ["peroneus brevis"],
  "fibularis tertius": ["peroneus tertius"],
  "fibular vein": ["peroneal vein"],
  "calcaneal tendon": ["achilles tendon", "tendo calcaneus"],
  "deep femoral vein": ["profunda femoris vein"],
  "deep brachial artery": ["profunda brachii artery"],
  "urinary bladder": ["bladder"],
  "adrenal gland": ["suprarenal gland"],
  "external ear": ["auricle", "pinna"],
  "thyroid cartilage": ["adam's apple", "laryngeal prominence"],
  "pituitary gland": ["hypophysis"],
  "pineal body": ["pineal gland"],
  "inferior vena cava": ["ivc"],
  "superior vena cava": ["svc"],
  "mitral valve": ["bicuspid valve", "left atrioventricular valve"],
  "tricuspid valve": ["right atrioventricular valve"],
  "iliotibial tract": ["it band", "iliotibial band"],
  "tensor fasciae latae": ["tfl"],
  sternocleidomastoid: ["scm", "sternomastoid"],
  appendix: ["vermiform appendix"],
  gallbladder: ["gall bladder"],
  "optic nerve": ["cranial nerve ii", "cn ii", "second cranial nerve"],
  "oculomotor nerve": ["cranial nerve iii", "cn iii", "third cranial nerve"],
  "trochlear nerve": ["cranial nerve iv", "cn iv", "fourth cranial nerve"],
  "ophthalmic nerve": ["v1", "ophthalmic division of trigeminal nerve"],
  "dorsalis pedis artery": ["dorsal artery of foot"],
  gastrocnemius: ["calf muscle"],
  "latissimus dorsi": ["lats"],
  "corpus callosum": [],
  deltoid: ["deltoid muscle"],
  "common fibular nerve": ["common peroneal nerve", "peroneal nerve", "lateral popliteal nerve"],
  "deep fibular nerve": ["deep peroneal nerve", "anterior tibial nerve"],
  "superficial fibular nerve": ["superficial peroneal nerve", "musculocutaneous nerve of leg"],
  "sciatic nerve": ["ischiadic nerve"],
  "axillary nerve": ["circumflex nerve"],
  "long thoracic nerve": ["nerve of bell"],
  "lateral femoral cutaneous nerve": ["lateral cutaneous nerve of thigh"],
  "posterior femoral cutaneous nerve": ["posterior cutaneous nerve of thigh"],
  "white matter of spinal cord": ["spinal cord"],
  "trigeminal nerve cn v": ["fifth cranial nerve"],
  "facial nerve cn vii": ["seventh cranial nerve"],
  "vagus nerve cn x": ["tenth cranial nerve", "pneumogastric nerve"],
  "accessory nerve cn xi": ["spinal accessory nerve", "eleventh cranial nerve"],
  "hypoglossal nerve cn xii": ["twelfth cranial nerve"],
  "glossopharyngeal nerve cn ix": ["ninth cranial nerve"],
  "vestibulocochlear nerve cn viii": ["auditory nerve", "acoustic nerve", "eighth cranial nerve"],
  "olfactory nerve cn i": ["first cranial nerve"],
  "abducens nerve cn vi": ["abducent nerve", "sixth cranial nerve"],
  heart: ["cardiac"],
  kidney: ["renal"],
  liver: ["hepatic"],
};

/** British/American spelling normalisation applied to both the index and the query. */
export function normalise(s: string): string {
  return s
    .toLowerCase()
    .replace(/oesophag/g, "esophag")
    .replace(/caec/g, "cec")
    .replace(/haem/g, "hem")
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface SearchIndex {
  entries: SearchEntry[];
}

export function buildSearchIndex(
  catalog: Catalog,
  references: { id: string; name: string; aliases: string[] }[] = [],
): SearchIndex {
  const entries: SearchEntry[] = [];
  const push = (e: Omit<SearchEntry, "text" | "words">) => {
    const text = normalise(e.name);
    entries.push({ ...e, text, words: text.split(" "), aliases: e.aliases.map(normalise) });
  };
  for (const s of catalog.structures.values()) {
    if (s.kind !== "structure") continue;
    push({
      kind: "structure",
      id: s.id,
      name: s.name,
      aliases: aliasesFor(s.name, s.laterality),
      size: s.parts.length,
    });
  }
  for (const c of catalog.groupConcepts.values()) {
    push({
      kind: "group",
      id: c.id,
      name: c.name[0]!.toUpperCase() + c.name.slice(1),
      aliases: aliasesFor(c.name, undefined),
      size: c.elements.length,
    });
  }
  walkRegions(REGION_TREE, (r) => {
    if ((catalog.regions.parts.get(r.id)?.length ?? 0) === 0 && !r.contentId) return;
    push({ kind: "region", id: r.id, name: r.name, aliases: [], size: 0 });
  });
  for (const s of SYSTEMS) {
    if ((catalog.systemParts.get(s.id)?.length ?? 0) === 0) continue;
    push({
      kind: "system",
      id: s.id,
      name: SYSTEM_SEARCH_NAMES[s.id] ?? s.name,
      aliases: [s.name, `${s.name} system`],
      size: 0,
    });
  }
  // Content-only structures registered in the catalogue (aliases come from their records).
  const aliasMap = new Map(references.map((r) => [r.id, r.aliases]));
  for (const s of catalog.structures.values()) {
    if (s.kind !== "reference") continue;
    push({ kind: "reference", id: s.id, name: s.name, aliases: aliasMap.get(s.id) ?? [], size: 0 });
  }
  // Record aliases for structures that exist in the 3D datasets (e.g. the femoral nerve group).
  for (const e of entries)
    if (e.kind !== "reference" && aliasMap.has(e.id))
      e.aliases.push(...(aliasMap.get(e.id) ?? []).map(normalise));
  return { entries };
}

const SYSTEM_SEARCH_NAMES: Partial<Record<SystemId, string>> = {
  skeletal: "Skeletal system",
  muscular: "Muscular system",
  nervous: "Nervous system",
  arterial: "Arteries (cardiovascular system)",
  venous: "Veins (cardiovascular system)",
  cardiac: "Heart (cardiovascular system)",
  respiratory: "Respiratory system",
  digestive: "Digestive system",
  urinary: "Urinary system",
  reproductive: "Reproductive system",
  endocrine: "Endocrine system",
  integumentary: "Integumentary system",
  lymphatic: "Lymphatic system",
  sensory: "Sensory organs",
  connective: "Connective tissue",
};

function aliasesFor(name: string, laterality: Laterality | undefined): string[] {
  const lower = name.toLowerCase();
  const base = stripSide(lower);
  const syn = [...(SYNONYMS[normalise(base)] ?? [])];
  // "Vagus nerve (CN X)" is also found as "cranial nerve x".
  const cn = base.match(/\(cn ([ivx]+)\)/);
  if (cn) syn.push(`cranial nerve ${cn[1]}`);
  if (base === lower) return syn;
  const side =
    laterality === "left" || laterality === "right"
      ? laterality
      : lower.match(/\b(right|left)\b/)?.[1];
  return side ? syn.map((s) => `${side} ${s}`) : syn;
}

function scoreText(text: string, words: string[], q: string, qWords: string[]): number {
  if (text === q) return 1000;
  if (text.startsWith(q)) return 700;
  // Every query word is a prefix of some word in the name ("fem art" → "femoral artery").
  if (qWords.every((w) => words.some((x) => x.startsWith(w)))) {
    const ordered = text.includes(q) ? 60 : 0;
    // "fem art" should prefer "Femoral artery" over "Deep femoral artery".
    const leading = words[0]!.startsWith(qWords[0]!) ? 50 : 0;
    return 450 + ordered + leading;
  }
  if (text.includes(q)) return 250;
  return 0;
}

const KIND_BONUS: Record<SearchKind, number> = {
  region: 40,
  system: 30,
  reference: 20,
  structure: 15,
  group: 0,
};

/** Rank entries for a query. Exact identifier matches (FMA…/FJ…) are honoured too. */
export function search(
  index: SearchIndex,
  catalog: Catalog,
  rawQuery: string,
  limit = 60,
): SearchHit[] {
  const q = normalise(rawQuery);
  if (!q) return [];
  const qWords = q.split(" ");
  const idQuery = rawQuery.trim().toUpperCase();
  const hits: SearchHit[] = [];
  for (const e of index.entries) {
    let score = scoreText(e.text, e.words, q, qWords);
    let via: string | undefined;
    if (score < 700)
      for (const a of e.aliases) {
        const s = scoreText(a, a.split(" "), q, qWords) - 40;
        if (s > score) {
          score = s;
          via = a;
        }
      }
    if (e.id.toUpperCase() === idQuery) score = 900;
    if (score <= 0) continue;
    // A small group is usually a left/right pair ("Femoral artery"), as specific as a structure.
    score += e.kind === "group" && e.size <= 6 ? KIND_BONUS.structure : KIND_BONUS[e.kind];
    // Prefer concise names, and penalise abstract groups of very many meshes.
    score -= Math.min(60, e.name.length * 0.6);
    if (e.kind === "group" && e.size > 40) score -= 80;
    hits.push({ entry: e, score, ...(via ? { via } : {}) });
  }
  // Mesh identifiers ("FJ1234") resolve to the structure that owns the mesh.
  if (/^FJ\d+$/.test(idQuery)) {
    const i = catalog.partIndex.get(idQuery);
    const sid = i === undefined ? undefined : catalog.partStructure[i];
    const e = sid ? index.entries.find((x) => x.id === sid) : undefined;
    if (e) hits.push({ entry: e, score: 950 });
  }
  hits.sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name));
  return hits.slice(0, limit);
}

/** Materialise a group hit's structure lazily (for its context line and laterality). */
export function hitStructure(catalog: Catalog, hit: SearchHit) {
  return hit.entry.kind === "structure" || hit.entry.kind === "group"
    ? getStructure(catalog, hit.entry.id)
    : undefined;
}
