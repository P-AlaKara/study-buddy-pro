// The home progress card's Mon–Sun strip. A day counts as active when the
// student earned XP on it, the same rule refresh_student_progress uses for the
// streak, and in the same calendar (UTC dates) so the strip and the streak agree.

export type WeekDay = {
  /** YYYY-MM-DD (UTC). */
  date: string;
  /** One-letter weekday label, Monday first. */
  label: string;
  /** Full weekday name, for screen readers. */
  name: string;
  active: boolean;
  isToday: boolean;
  isFuture: boolean;
};

const DAYS = [
  ["M", "Monday"],
  ["T", "Tuesday"],
  ["W", "Wednesday"],
  ["T", "Thursday"],
  ["F", "Friday"],
  ["S", "Saturday"],
  ["S", "Sunday"],
] as const;
const DAY_MS = 86_400_000;

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Midnight UTC of the Monday that starts `now`'s week. */
export function weekStartUtc(now: Date): Date {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const sinceMonday = (now.getUTCDay() + 6) % 7;
  return new Date(midnight - sinceMonday * DAY_MS);
}

/** The current Mon–Sun week, each day marked active if it is in `activeDays`. */
export function weekStrip(activeDays: readonly string[], now: Date): WeekDay[] {
  const start = weekStartUtc(now).getTime();
  const today = isoDay(now.getTime());
  const active = new Set(activeDays);
  return DAYS.map(([label, name], index) => {
    const date = isoDay(start + index * DAY_MS);
    return {
      date,
      label,
      name,
      active: active.has(date),
      isToday: date === today,
      isFuture: date > today,
    };
  });
}
