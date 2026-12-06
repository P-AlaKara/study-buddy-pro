// The home progress card's Mon–Sun strip. A day counts as active when the
// student completed a qualifying activity on it: the study days the streak is
// counted from, in the student's own calendar (the server supplies "today" and
// the days, so the strip and the streak always agree).

export type WeekDay = {
  /** YYYY-MM-DD in the student's calendar. */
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

// Calendar dates are handled as UTC midnights: pure date arithmetic, no zone.
const parseDay = (day: string) => Date.parse(`${day}T00:00:00Z`);
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The Monday (YYYY-MM-DD) of the week containing `today`. */
export function weekStart(today: string): string {
  const ms = parseDay(today);
  const sinceMonday = (new Date(ms).getUTCDay() + 6) % 7;
  return isoDay(ms - sinceMonday * DAY_MS);
}

/** The week containing `today`, each day marked active if it is in `activeDays`. */
export function weekStrip(activeDays: readonly string[], today: string): WeekDay[] {
  const start = parseDay(weekStart(today));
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

/** Today as a calendar date in UTC (used until the server has answered). */
export function utcToday(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
