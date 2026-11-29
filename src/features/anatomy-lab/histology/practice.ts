import type { AttemptState } from "../pathways/engine/lifecycle";
import type { HistologyActivity, SpecimenDef } from "./schema";

/**
 * Independent practice (pure). Sessions are temporary: built from approved activities, run in
 * React state, summarised in an optional recap and then discarded. Nothing here is persisted.
 */

export interface PracticeFilter {
  topicIds?: string[];
  groupIds?: string[];
  templates?: HistologyActivity["def"]["template"][];
}

export function practicePool(
  activities: HistologyActivity[],
  filter: PracticeFilter,
): HistologyActivity[] {
  return activities.filter(
    (a) =>
      a.practice &&
      a.status !== "planned" &&
      (!filter.topicIds?.length || a.topicIds.some((t) => filter.topicIds!.includes(t))) &&
      (!filter.groupIds?.length || filter.groupIds.includes(a.tissueCategory)) &&
      (!filter.templates?.length || filter.templates.includes(a.def.template)),
  );
}

const hash = (s: string) => {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return x >>> 0;
};

export interface PracticeSession {
  items: HistologyActivity[];
  requested: number;
  /** Distinct approved activities that matched. */
  available: number;
  /** Fewer activities than requested: the shortfall is disclosed, never padded with repeats. */
  limited: boolean;
}

/**
 * Pick up to `count` distinct activities: alternative (non-reference) specimens first, topics
 * interleaved, and the same specimen never twice in a row when it can be avoided. Deterministic
 * for a given seed so a restart can reproduce or vary the order on purpose.
 */
export function buildPracticeSession(
  pool: HistologyActivity[],
  count: number,
  seed: string,
  specimens: Map<string, SpecimenDef>,
): PracticeSession {
  const isAlt = (a: HistologyActivity) =>
    a.specimenIds.some((id) => specimens.get(id)?.role === "alternative");
  const ordered = [...pool].sort(
    (a, b) => Number(isAlt(b)) - Number(isAlt(a)) || hash(seed + a.id) - hash(seed + b.id),
  );
  // Round-robin by primary topic so one topic does not crowd out the others.
  const byTopic = new Map<string, HistologyActivity[]>();
  for (const a of ordered) {
    const k = a.topicIds[0] ?? "";
    byTopic.set(k, [...(byTopic.get(k) ?? []), a]);
  }
  const queues = [...byTopic.values()].sort(
    (a, b) => hash(seed + a[0]!.id) - hash(seed + b[0]!.id),
  );
  const interleaved: HistologyActivity[] = [];
  while (queues.some((q) => q.length))
    for (const q of queues) {
      const next = q.shift();
      if (next) interleaved.push(next);
    }
  // Avoid the same specimen in consecutive items when another choice exists.
  const items: HistologyActivity[] = [];
  const rest = [...interleaved];
  while (items.length < count && rest.length) {
    const prev = items[items.length - 1];
    const i = prev
      ? rest.findIndex((a) => !a.specimenIds.some((s) => prev.specimenIds.includes(s)))
      : 0;
    items.push(rest.splice(i < 0 ? 0 : i, 1)[0]!);
  }
  return {
    items,
    requested: count,
    available: pool.length,
    limited: pool.length < count,
  };
}

export interface PracticeOutcome {
  activityId: string;
  attempted: boolean;
  /** Correct on the first submission, without the solution. */
  firstTime: boolean;
  /** Eventually correct without the solution. */
  independent: boolean;
  solutionShown: boolean;
  skipped: boolean;
}

export function outcomeOf(activityId: string, s: AttemptState | undefined): PracticeOutcome {
  return {
    activityId,
    attempted: !!s && s.attempts > 0,
    firstTime: !!s && s.firstAttemptCorrect === true,
    independent: !!s && s.correctIndependently,
    solutionShown: !!s && s.solutionShown,
    skipped: !s || (s.attempts === 0 && !s.solutionShown),
  };
}

export interface PracticeRecap {
  total: number;
  attempted: number;
  correctFirstTime: number;
  /** Not right first time, solved with the solution, or skipped — worth another look. */
  missed: string[];
  skipped: string[];
}

export function summarisePractice(outcomes: PracticeOutcome[]): PracticeRecap {
  return {
    total: outcomes.length,
    attempted: outcomes.filter((o) => o.attempted).length,
    correctFirstTime: outcomes.filter((o) => o.firstTime).length,
    missed: outcomes.filter((o) => o.attempted && !o.firstTime).map((o) => o.activityId),
    skipped: outcomes.filter((o) => o.skipped).map((o) => o.activityId),
  };
}
