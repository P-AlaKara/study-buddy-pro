import type { MicroscopyActivityDef, ValidationContext } from "../../pathways/engine/types";
import { hitGeometry } from "../geometry";
import { rightsBlocker } from "../licences";
import type {
  AnnotationDef,
  AssetRecord,
  ComparisonDef,
  DerivativeSet,
  FeatureDef,
  GuideDef,
  HistologyActivity,
  SpecimenDef,
  TopicDef,
} from "../schema";
import { buildSearchIndex } from "../search";
import type { HistologyContent } from "../validate";
import { ACTIVITIES } from "./activities";
import { ANNOTATIONS } from "./annotations";
import { ASSETS } from "./assets";
import { COMPARISONS } from "./comparisons";
import { DERIVATIVES } from "./derivatives.gen";
import { FEATURES } from "./features";
import { GUIDES } from "./guides";
import { HISTOLOGY_SOURCES } from "./sources";
import { SPECIMENS } from "./specimens";
import { GROUPS } from "./taxonomy";
import { TOPICS } from "./topics";

/** Everything authored, as the validator sees it. */
export const CONTENT: HistologyContent = {
  groups: GROUPS,
  topics: TOPICS,
  features: FEATURES,
  assets: ASSETS,
  derivatives: DERIVATIVES,
  specimens: SPECIMENS,
  annotations: ANNOTATIONS,
  guides: GUIDES,
  comparisons: COMPARISONS,
  activities: ACTIVITIES,
  sources: HISTOLOGY_SOURCES,
};

const byId = <T extends { id: string }>(xs: T[]) => new Map(xs.map((x) => [x.id, x]));
const assets = byId(ASSETS);
const features = byId(FEATURES);
const annotationsById = byId(ANNOTATIONS);

// ------------------------------------------------------------------ runtime publication guard
//
// The validator (tests) blocks broken content from being merged; this guard additionally keeps
// anything unusable out of the interface at runtime, so a bad record can never produce an
// unexplained blank screen: media without verified rights, missing derivatives or a version
// mismatch hide the specimen; activities that reference hidden specimens or missing annotations
// are omitted.

function specimenUsable(s: SpecimenDef): boolean {
  const a = assets.get(s.assetId);
  const d = DERIVATIVES[s.assetId];
  return !!a && !rightsBlocker(a) && !!d && d.version === a.version && d.sha1 === a.source.sha1;
}

export const SPECIMEN_LIST = SPECIMENS.filter(specimenUsable);
const specimens = byId(SPECIMEN_LIST);

const ANNOTATION_LIST = ANNOTATIONS.filter((an) => {
  const s = specimens.get(an.specimenId);
  const a = s && assets.get(s.assetId);
  return !!a && an.imageVersion === a.version;
});
const annotationsBySpecimen = new Map<string, AnnotationDef[]>();
for (const an of ANNOTATION_LIST)
  annotationsBySpecimen.set(an.specimenId, [
    ...(annotationsBySpecimen.get(an.specimenId) ?? []),
    an,
  ]);

function annotationIdsOf(def: MicroscopyActivityDef): string[] {
  switch (def.template) {
    case "identify_image_region":
      return "specimenId" in def
        ? [...def.accepted, ...(def.candidates ?? []), ...Object.keys(def.wrongFeedback ?? {})]
        : [];
    case "label_micrograph":
      return def.targets.map((t) => t.annotationId);
    case "spot_the_error":
      return def.claims.map((c) => c.annotationId);
    default:
      return [];
  }
}
const usableAnnotation = new Set(ANNOTATION_LIST.map((a) => a.id));
const defUsable = (def: MicroscopyActivityDef) =>
  annotationIdsOf(def).every((id) => usableAnnotation.has(id));

export const ACTIVITY_LIST = ACTIVITIES.filter(
  (a) =>
    a.status !== "planned" && a.specimenIds.every((id) => specimens.has(id)) && defUsable(a.def),
);
const activities = byId(ACTIVITY_LIST);

export const GUIDE_LIST = GUIDES.filter(
  (g) => specimens.has(g.specimenId) && g.cards.every((c) => !c.check || defUsable(c.check)),
);
export const COMPARISON_LIST = COMPARISONS.filter(
  (c) => specimens.has(c.specimenA) && specimens.has(c.specimenB),
);

/** Published or previewable topics with at least one usable specimen. */
export const TOPIC_LIST = TOPICS.filter(
  (t) => t.status !== "planned" && SPECIMEN_LIST.some((s) => s.topicIds.includes(t.id)),
);
const topics = byId(TOPIC_LIST);
export { GROUPS };

/** Display name of a taxonomy group ("Connective tissue"). */
export const groupTitle = (groupId: string): string =>
  GROUPS.find((g) => g.id === groupId)?.title ?? groupId;
export const topicsOfGroup = (groupId: string): TopicDef[] =>
  TOPIC_LIST.filter((t) => t.groupId === groupId);
/** Usable specimens grouped by the taxonomy group of their primary topic, in taxonomy order. */
export const specimensByGroup = (): {
  group: (typeof GROUPS)[number];
  specimens: SpecimenDef[];
}[] =>
  GROUPS.map((group) => ({
    group,
    specimens: SPECIMEN_LIST.filter((s) => topics.get(s.primaryTopicId)?.groupId === group.id),
  })).filter((x) => x.specimens.length > 0);

// ------------------------------------------------------------------ lookups

export const getTopic = (id: string): TopicDef | undefined => topics.get(id);
export const getSpecimen = (id: string): SpecimenDef | undefined => specimens.get(id);
export const getAsset = (id: string): AssetRecord | undefined => assets.get(id);
export const getFeature = (id: string): FeatureDef | undefined => features.get(id);
export const getActivity = (id: string): HistologyActivity | undefined => activities.get(id);
export const getAnnotation = (id: string): AnnotationDef | undefined =>
  usableAnnotation.has(id) ? annotationsById.get(id) : undefined;
export const getComparison = (id: string): ComparisonDef | undefined =>
  COMPARISON_LIST.find((c) => c.id === id);

export const derivativesOf = (s: SpecimenDef): DerivativeSet => DERIVATIVES[s.assetId]!;
export const assetOf = (s: SpecimenDef): AssetRecord => assets.get(s.assetId)!;
export const annotationsOf = (specimenId: string): AnnotationDef[] =>
  annotationsBySpecimen.get(specimenId) ?? [];
export const specimensOfTopic = (topicId: string): SpecimenDef[] =>
  SPECIMEN_LIST.filter((s) => s.topicIds.includes(topicId)).sort(
    (a, b) =>
      Number(b.primaryTopicId === topicId) - Number(a.primaryTopicId === topicId) ||
      Number(b.role === "reference") - Number(a.role === "reference"),
  );
export const activitiesOfTopic = (topicId: string): HistologyActivity[] =>
  ACTIVITY_LIST.filter((a) => a.topicIds.includes(topicId));
export const activitiesOfSpecimen = (specimenId: string): HistologyActivity[] =>
  ACTIVITY_LIST.filter((a) => a.specimenIds.includes(specimenId));
export const guideOf = (specimenId: string): GuideDef | undefined =>
  GUIDE_LIST.find((g) => g.specimenId === specimenId);
export const comparisonsOfTopic = (topicId: string): ComparisonDef[] =>
  COMPARISON_LIST.filter((c) => c.topicA === topicId || c.topicB === topicId);
export const independentPreparations = (topicId: string) =>
  new Set(specimensOfTopic(topicId).map((s) => s.preparationId)).size;

/** Display name of an annotation (its specific title, else its feature's name). */
export const annotationName = (an: AnnotationDef) =>
  an.title ?? features.get(an.featureId)?.name ?? an.featureId;

// ------------------------------------------------------------------ engine context

/** Hit testing for the shared engine: geometry in the asset's frame, tolerances included. */
export const VALIDATION_CONTEXT: ValidationContext = {
  matchesStructure: (a, b) => a === b,
  hitRegion(annotationId, point) {
    const an = getAnnotation(annotationId);
    const s = an && specimens.get(an.specimenId);
    const d = s && DERIVATIVES[s.assetId];
    if (!an || !d) return false;
    return hitGeometry(an.geometry, point, d.frame[1] / d.frame[0]);
  },
};

// ------------------------------------------------------------------ search

export const SEARCH_INDEX = buildSearchIndex({
  groups: GROUPS,
  topics: TOPIC_LIST,
  features: FEATURES,
  specimens: SPECIMEN_LIST,
  assets: ASSETS,
  annotations: ANNOTATION_LIST,
  practiceSpecimens: new Set(ACTIVITY_LIST.filter((a) => a.practice).flatMap((a) => a.specimenIds)),
  practiceTopics: new Set(ACTIVITY_LIST.filter((a) => a.practice).flatMap((a) => a.topicIds)),
});

export const STAINS = [...new Set(SPECIMEN_LIST.map((s) => s.stain.name))].sort();
export const PREPARATIONS = [...new Set(SPECIMEN_LIST.map((s) => s.preparation))].sort();
