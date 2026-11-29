import type {
  AnnotationDef,
  AssetRecord,
  FeatureDef,
  SpecimenDef,
  TaxonomyGroup,
  TopicDef,
} from "./schema";

/**
 * Local search over topics, specimens and microscopic features (pure). The catalogue is small
 * and static, so an in-memory index beats a backend round trip. Every query term must match
 * (as a word prefix) somewhere in an entry; names and aliases outrank descriptive fields.
 */

export type SearchKind = "topic" | "specimen" | "feature";

export interface SearchEntry {
  kind: SearchKind;
  id: string;
  title: string;
  /** One line of educational context shown under the result. */
  context: string;
  /** Strong fields (name, aliases) and weak fields (organ, stain, source, description). */
  strong: string[];
  weak: string[];
  facets: {
    groupId: string | null;
    stains: string[];
    preparations: string[];
    annotated: boolean;
    practice: boolean;
  };
  /** Where the result leads. */
  topicId?: string;
  specimenId?: string;
}

export interface SearchFilters {
  kind?: SearchKind | undefined;
  groupId?: string | undefined;
  stain?: string | undefined;
  preparation?: string | undefined;
  annotated?: boolean | undefined;
  practice?: boolean | undefined;
}

export interface SearchResult extends SearchEntry {
  score: number;
}

export const normaliseSearch = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const words = (s: string) => normaliseSearch(s).split(" ").filter(Boolean);

export interface IndexInput {
  groups: TaxonomyGroup[];
  topics: TopicDef[];
  features: FeatureDef[];
  specimens: SpecimenDef[];
  assets: AssetRecord[];
  annotations: AnnotationDef[];
  /** Specimen ids used by at least one practice activity. */
  practiceSpecimens: Set<string>;
  /** Topic ids with at least one practice activity. */
  practiceTopics: Set<string>;
}

export function buildSearchIndex(c: IndexInput): SearchEntry[] {
  const group = new Map(c.groups.map((g) => [g.id, g]));
  const topic = new Map(c.topics.map((t) => [t.id, t]));
  const asset = new Map(c.assets.map((a) => [a.id, a]));
  const annotated = new Set(c.annotations.map((a) => a.specimenId));
  const out: SearchEntry[] = [];
  const specimensOf = (t: string) => c.specimens.filter((s) => s.topicIds.includes(t));

  for (const t of c.topics) {
    if (t.status === "planned") continue;
    const specs = specimensOf(t.id);
    out.push({
      kind: "topic",
      id: t.id,
      title: t.title,
      context: `${group.get(t.groupId)?.title ?? "Topic"} · ${specs.length} specimen${specs.length === 1 ? "" : "s"}`,
      strong: [t.title, ...t.aliases],
      weak: [
        group.get(t.groupId)?.title ?? "",
        t.summary,
        ...t.tissue.locations,
        ...t.tissue.characteristicFeatures,
      ],
      facets: {
        groupId: t.groupId,
        stains: [...new Set(specs.map((s) => s.stain.name))],
        preparations: [...new Set(specs.map((s) => s.preparation))],
        annotated: specs.some((s) => annotated.has(s.id)),
        practice: c.practiceTopics.has(t.id),
      },
      topicId: t.id,
    });
  }

  for (const s of c.specimens) {
    const a = asset.get(s.assetId);
    const tp = topic.get(s.primaryTopicId);
    if (!tp || tp.status === "planned") continue;
    out.push({
      kind: "specimen",
      id: s.id,
      title: s.title,
      context: [
        tp.title,
        s.organ.name ?? "organ not stated",
        s.stain.basis === "not-stated" ? "stain not stated" : s.stain.name,
        s.preparation,
      ].join(" · "),
      strong: [s.title],
      weak: [
        ...s.topicIds.map((t) => topic.get(t)?.title ?? ""),
        s.organ.name ?? "",
        s.species.name,
        s.stain.name,
        s.preparation,
        a?.source.creator ?? "",
        a?.source.collection === "bcc" ? "Berkshire Community College BCC" : "Wikimedia Commons",
      ],
      facets: {
        groupId: tp.groupId,
        stains: [s.stain.name],
        preparations: [s.preparation],
        annotated: annotated.has(s.id),
        practice: c.practiceSpecimens.has(s.id),
      },
      topicId: s.primaryTopicId,
      specimenId: s.id,
    });
  }

  for (const f of c.features) {
    const anns = c.annotations.filter((a) => a.featureId === f.id);
    const specs = [...new Set(anns.map((a) => a.specimenId))]
      .map((id) => c.specimens.find((s) => s.id === id))
      .filter((s): s is SpecimenDef => !!s);
    if (!specs.length) continue;
    const first = specs[0]!;
    out.push({
      kind: "feature",
      id: f.id,
      title: f.name,
      context: `Annotated on ${specs.length} specimen${specs.length === 1 ? "" : "s"} · ${specs
        .map((s) => topic.get(s.primaryTopicId)?.title)
        .filter(Boolean)
        .filter((v, i, xs) => xs.indexOf(v) === i)
        .slice(0, 3)
        .join(", ")}`,
      strong: [f.name, ...f.aliases],
      weak: [f.description],
      facets: {
        groupId: topic.get(first.primaryTopicId)?.groupId ?? null,
        stains: [...new Set(specs.map((s) => s.stain.name))],
        preparations: [...new Set(specs.map((s) => s.preparation))],
        annotated: true,
        practice: specs.some((s) => c.practiceSpecimens.has(s.id)),
      },
      topicId: first.primaryTopicId,
      specimenId: first.id,
    });
  }
  return out;
}

function scoreEntry(e: SearchEntry, terms: string[]): number {
  const strong = e.strong.map(words);
  const weak = e.weak.flatMap(words);
  const phrase = terms.join(" ");
  let score = 0;
  for (const t of terms) {
    let best = 0;
    for (const ws of strong)
      for (const w of ws) best = Math.max(best, w === t ? 12 : w.startsWith(t) ? 8 : 0);
    if (!best) for (const w of weak) best = Math.max(best, w === t ? 4 : w.startsWith(t) ? 2 : 0);
    if (!best) return 0;
    score += best;
  }
  for (const s of e.strong) {
    const n = normaliseSearch(s);
    if (n === phrase) score += 30;
    else if (n.startsWith(phrase)) score += 15;
  }
  return score + (e.kind === "topic" ? 3 : e.kind === "feature" ? 1 : 0);
}

export function matchesFilters(e: SearchEntry, f: SearchFilters): boolean {
  if (f.kind && e.kind !== f.kind) return false;
  if (f.groupId && e.facets.groupId !== f.groupId) return false;
  if (f.stain && !e.facets.stains.includes(f.stain)) return false;
  if (f.preparation && !e.facets.preparations.includes(f.preparation)) return false;
  if (f.annotated && !e.facets.annotated) return false;
  if (f.practice && !e.facets.practice) return false;
  return true;
}

export function searchIndex(
  index: SearchEntry[],
  query: string,
  filters: SearchFilters = {},
): SearchResult[] {
  const terms = words(query);
  const pool = index.filter((e) => matchesFilters(e, filters));
  if (!terms.length) return pool.map((e) => ({ ...e, score: 0 }));
  return pool
    .map((e) => ({ ...e, score: scoreEntry(e, terms) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}
