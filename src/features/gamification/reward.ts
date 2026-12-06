// The outcome of an award, as the database's gamification functions report it
// (supabase/migrations/20261206120000_gamification_backend.sql). Amounts,
// levels and streaks are decided there; the app only displays them.
// Pure module: shared by server functions, the browser and the tests.

export type ActivityType = "case" | "osce" | "exam" | "flashcard" | "lab";

export interface RewardBadge {
  code: string;
  name: string;
  description: string;
  icon: string;
}

export interface Reward {
  activity: ActivityType;
  /** A completion record exists for this activity (new or from an earlier call). */
  recorded: boolean;
  /** The completion had already been recorded: a retry, nothing new was awarded. */
  duplicate: boolean;
  /** Why nothing was recorded (only when `recorded` is false). */
  reason: string | null;
  /** XP this completion earned (0 for a same-day replay or a reached daily cap). */
  xpAwarded: number;
  awardKind: "first" | "repeat" | null;
  totalXp: number | null;
  level: number | null;
  leveledUp: boolean;
  currentStreak: number | null;
  longestStreak: number | null;
  newBadges: RewardBadge[];
}

const ACTIVITIES: readonly string[] = ["case", "osce", "exam", "flashcard", "lab"];

const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

// The JSON the database returns (snake_case, every field unchecked).
interface RawBadge {
  code?: unknown;
  name?: unknown;
  description?: unknown;
  icon?: unknown;
}
interface RawReward {
  activity?: unknown;
  recorded?: unknown;
  duplicate?: unknown;
  reason?: unknown;
  xp_awarded?: unknown;
  award_kind?: unknown;
  total_xp?: unknown;
  level?: unknown;
  leveled_up?: unknown;
  current_streak?: unknown;
  longest_streak?: unknown;
  new_badges?: unknown;
}
interface RawSummary {
  xp?: unknown;
  level?: unknown;
  level_min_xp?: unknown;
  next_level_min_xp?: unknown;
  max_level?: unknown;
  current_streak?: unknown;
  longest_streak?: unknown;
  studied_today?: unknown;
  today?: unknown;
  timezone?: unknown;
  timezone_set?: unknown;
}

function badge(value: unknown): RewardBadge | null {
  if (!value || typeof value !== "object") return null;
  const b = value as RawBadge;
  if (typeof b.code !== "string" || typeof b.name !== "string") return null;
  return {
    code: b.code,
    name: b.name,
    description: typeof b.description === "string" ? b.description : "",
    icon: typeof b.icon === "string" ? b.icon : "",
  };
}

/** Parse the JSON an award function returned; null when it is not an award result. */
export function parseReward(raw: unknown): Reward | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as RawReward;
  if (typeof r.activity !== "string" || !ACTIVITIES.includes(r.activity)) return null;
  if (typeof r.recorded !== "boolean") return null;
  const kind = r.award_kind === "first" || r.award_kind === "repeat" ? r.award_kind : null;
  return {
    activity: r.activity as ActivityType,
    recorded: r.recorded,
    duplicate: r.duplicate === true,
    reason: typeof r.reason === "string" ? r.reason : null,
    xpAwarded: Math.max(0, num(r.xp_awarded) ?? 0),
    awardKind: kind,
    totalXp: num(r.total_xp),
    level: num(r.level),
    leveledUp: r.leveled_up === true,
    currentStreak: num(r.current_streak),
    longestStreak: num(r.longest_streak),
    newBadges: Array.isArray(r.new_badges)
      ? r.new_badges.map(badge).filter((b): b is RewardBadge => b !== null)
      : [],
  };
}

/** Whether the student should hear about this reward right away. */
export function isNewsworthy(reward: Reward | null | undefined): reward is Reward {
  return !!reward && !reward.duplicate && (reward.xpAwarded > 0 || reward.newBadges.length > 0);
}

const ACTIVITY_LABEL: Record<ActivityType, string> = {
  case: "Case complete",
  osce: "Station complete",
  exam: "Exam submitted",
  flashcard: "Card reviewed",
  lab: "Lab module complete",
};

/** Short toast copy for a reward, e.g. "+100 XP · Case complete". */
export function rewardHeadline(reward: Reward): string {
  const label = ACTIVITY_LABEL[reward.activity];
  return reward.xpAwarded > 0 ? `+${reward.xpAwarded} XP · ${label}` : label;
}

// ---------------------------------------------------------------------------
// Summary (gamification_summary): the values the profile shows
// ---------------------------------------------------------------------------

export interface GamificationSummary {
  xp: number;
  /** Derived from lifetime XP. */
  level: number;
  levelMinXp: number;
  /** null at the maximum level. */
  nextLevelMinXp: number | null;
  maxLevel: number;
  /** 0 once a full calendar day has passed without study. */
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
  /** Today in the student's calendar (YYYY-MM-DD). */
  today: string;
  timezone: string;
  /** False until the student's timezone has been stored (UTC is used meanwhile). */
  timezoneSet: boolean;
}

export function parseSummary(raw: unknown): GamificationSummary | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as RawSummary;
  const xp = num(r.xp);
  const level = num(r.level);
  const levelMinXp = num(r.level_min_xp);
  const maxLevel = num(r.max_level);
  if (xp === null || level === null || levelMinXp === null || maxLevel === null) return null;
  if (typeof r.today !== "string") return null;
  return {
    xp,
    level,
    levelMinXp,
    nextLevelMinXp: num(r.next_level_min_xp),
    maxLevel,
    currentStreak: num(r.current_streak) ?? 0,
    longestStreak: num(r.longest_streak) ?? 0,
    studiedToday: r.studied_today === true,
    today: r.today,
    timezone: typeof r.timezone === "string" ? r.timezone : "UTC",
    timezoneSet: r.timezone_set === true,
  };
}

// ---------------------------------------------------------------------------
// Level progress
// ---------------------------------------------------------------------------

export interface LevelBounds {
  xp: number;
  level: number;
  /** XP at which the current level starts. */
  levelMinXp: number;
  /** XP at which the next level starts; null at the maximum level. */
  nextLevelMinXp: number | null;
}

export interface LevelProgress {
  current: number;
  needed: number;
  percent: number;
  atMax: boolean;
  toNext: number;
}

/** Progress through the current level, from the bounds the server reports. */
export function levelProgress(bounds: LevelBounds): LevelProgress {
  const start = bounds.levelMinXp;
  if (bounds.nextLevelMinXp === null) {
    return {
      current: Math.max(0, bounds.xp - start),
      needed: 0,
      percent: 100,
      atMax: true,
      toNext: 0,
    };
  }
  const needed = Math.max(1, bounds.nextLevelMinXp - start);
  const current = Math.min(needed, Math.max(0, bounds.xp - start));
  return {
    current,
    needed,
    percent: (current / needed) * 100,
    atMax: false,
    toNext: Math.max(0, bounds.nextLevelMinXp - bounds.xp),
  };
}
