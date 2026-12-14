import { useEffect, useState, type ComponentType } from "react";
import { Link } from "@tanstack/react-router";
import {
  Award,
  Bookmark,
  Flame,
  HeartPulse,
  Layers3,
  Lock,
  Medal,
  Sparkles,
  Stethoscope,
  Trophy,
} from "lucide-react";
import {
  getEarnedAchievements,
  getSavedState,
  toggleSavedItem,
  getDashboard,
} from "@/components/gamification.functions";
import { Button } from "@/components/ui/button";
import type { ActingStudent } from "@/components/study-app";
import type { Json } from "@/integrations/supabase/types";
import { InlineError } from "@/components/errors/inline-error";
import { userMessage } from "@/lib/errors/classify";
import { logProblem } from "@/lib/log-problem";
import { handleError, reportBackgroundError } from "@/lib/notify";
import { startVisibleInterval } from "@/lib/visible-interval";
import { levelProgress, type LevelProgress } from "@/features/gamification/reward";

type Achievement = {
  id: string;
  name: string;
  description: string;
  icon: string;
  criteria: Json;
  is_active?: boolean;
  sort_order?: number;
};
type Earned = { achievement_id: string; earned_at: string };

/**
 * Progress through the student's level, from the bounds the server computed
 * (levels and thresholds live in the database). Without them (summary not
 * available) the bar is empty and no target is shown.
 */
export function studentLevelProgress(student: ActingStudent | undefined): LevelProgress | null {
  const g = student?.gamification;
  if (!g) return null;
  return levelProgress({
    xp: g.xp,
    level: g.level,
    levelMinXp: g.levelMinXp,
    nextLevelMinXp: g.nextLevelMinXp,
  });
}

export function XpLevelCard({
  student,
  compact = false,
}: {
  student?: ActingStudent | undefined;
  compact?: boolean;
}) {
  const xp = student?.xp ?? 0;
  const level = student?.level ?? 1;
  const p = studentLevelProgress(student);
  return (
    <div
      className={`${compact ? "rounded-[20px] p-4" : "clay-card rounded-[28px] p-6"} overflow-hidden bg-lavender-soft`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`${compact ? "size-11 text-lg" : "size-14 text-2xl"} flex items-center justify-center rounded-2xl bg-lavender font-display font-black text-white shadow-md`}
          >
            {level}
          </span>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-ink-soft">
              Level {level}
            </p>
            <p className="font-display font-black">{xp.toLocaleString()} XP</p>
          </div>
        </div>
        {p && (
          <span className="rounded-full bg-card/80 px-3 py-1 text-xs font-extrabold">
            {p.atMax ? "Top level reached" : `${p.current}/${p.needed} to level ${level + 1}`}
          </span>
        )}
      </div>
      <div className="mt-4 h-3 overflow-hidden rounded-full bg-card/70 soft-inset">
        <div
          className="xp-shimmer h-full rounded-full progress-gradient transition-[width] duration-700"
          style={{ width: `${p?.percent ?? 0}%` }}
        />
      </div>
    </div>
  );
}

export function CelebrationLayer({ student }: { student?: ActingStudent | undefined }) {
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const [badge, setBadge] = useState<Achievement | null>(null);
  useEffect(() => {
    if (!student) return;
    const key = `jua-level-${student.id}`;
    const old = Number(localStorage.getItem(key) ?? student.level);
    if (student.level > old) setLevelUp(student.level);
    localStorage.setItem(key, String(student.level));
  }, [student?.id, student?.level]);
  useEffect(() => {
    if (!student) return;
    let first = true;
    const check = async () => {
      let earnedResult: Awaited<ReturnType<typeof getEarnedAchievements>>;
      try {
        earnedResult = await getEarnedAchievements();
      } catch (error) {
        // Polled: a missed check is retried on the next tick.
        reportBackgroundError(error, "Achievements: poll");
        return;
      }
      const ids = earnedResult.earnedIds as string[];
      const all = earnedResult.all as Achievement[];
      const key = `jua-earned-${student.id}`;
      const known = JSON.parse(localStorage.getItem(key) ?? "[]") as string[];
      if (!first) {
        const found = ids.find((id) => !known.includes(id));
        if (found) setBadge((all ?? []).find((a) => a.id === found) ?? null);
      }
      localStorage.setItem(key, JSON.stringify(ids));
      first = false;
    };
    void check();
    return startVisibleInterval(() => void check(), 12000);
  }, [student?.id]);
  const close = () => {
    setLevelUp(null);
    setBadge(null);
  };
  if (!levelUp && !badge) return null;
  return (
    <div
      className="celebration fixed inset-0 z-[90] flex items-center justify-center overflow-hidden bg-gradient-to-br from-lavender via-pink to-yellow p-5"
      role="dialog"
      aria-modal="true"
    >
      <Confetti />
      <div className="relative z-10 max-w-md text-center">
        <div className="mx-auto flex size-28 items-center justify-center rounded-[38px] bg-card text-6xl shadow-2xl">
          {badge?.icon ?? "🌟"}
        </div>
        <p className="mt-7 text-sm font-black uppercase tracking-[.25em]">
          {badge ? "Badge earned" : "Level up"}
        </p>
        <h2 className="mt-2 font-display text-4xl font-black md:text-6xl">
          {badge?.name ?? `Level ${levelUp}`}
        </h2>
        <p className="mx-auto mt-3 max-w-sm font-bold text-ink-soft">
          {badge?.description ?? "You've reached a new level."}
        </p>
        <Button className="mt-7 bg-foreground text-white" onClick={close}>
          Continue <Sparkles />
        </Button>
      </div>
    </div>
  );
}
function Confetti() {
  return (
    <div aria-hidden className="absolute inset-0">
      {Array.from({ length: 28 }, (_, i) => (
        <i
          key={i}
          className="confetti-piece"
          style={{
            left: `${(i * 37) % 100}%`,
            animationDelay: `${(i % 9) * -0.18}s`,
            background: ["var(--pink)", "var(--yellow)", "var(--mint)", "var(--blue)"][i % 4],
          }}
        />
      ))}
    </div>
  );
}

export function SaveItemButton({
  studentId,
  contentType,
  contentId,
  title,
  href,
}: {
  studentId?: string | undefined;
  contentType: "case" | "resource";
  contentId: string;
  title: string;
  href: string;
}) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!studentId) return;
    getSavedState({ data: { contentType, contentId } })
      .then(setSaved)
      .catch((error) => reportBackgroundError(error, "Saved items: load state"));
  }, [studentId, contentType, contentId]);
  async function toggle() {
    if (!studentId) return;
    const willSave = !saved;
    setSaved(willSave);
    try {
      await toggleSavedItem({
        data: { contentType, contentId, title, href, save: willSave },
      });
    } catch (error) {
      setSaved(!willSave);
      handleError(error, {
        scope: "Saved items: toggle",
        fallback: willSave ? "We couldn't save this item." : "We couldn't remove this item.",
      });
    }
  }
  return (
    <Button variant="secondary" size="sm" onClick={toggle}>
      <Bookmark className={saved ? "fill-current text-lavender" : ""} />
      {saved ? "Saved" : "Save"}
    </Button>
  );
}

type ProfileStats = {
  cases: number;
  osceAttempts: number;
  cardsReviewed: number;
  achievements: Achievement[];
  earned: Earned[];
};

/**
 * The student profile's progress section: only what the app actually records —
 * XP and level, streak, activity totals and badges — plus a leaderboards teaser.
 */
export function ProgressDashboard({ student }: { student?: ActingStudent | undefined }) {
  const [data, setData] = useState<ProfileStats | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!student) return;
    let cancelled = false;
    (async () => {
      let d: Awaited<ReturnType<typeof getDashboard>>;
      try {
        d = await getDashboard();
      } catch (error) {
        if (cancelled) return;
        logProblem("Profile: progress dashboard", error);
        setLoadError(userMessage(error, "Your progress couldn't be loaded."));
        return;
      }
      if (cancelled) return;
      setLoadError("");
      setData({
        cases: d.cases,
        osceAttempts: d.osceAttempts,
        cardsReviewed: d.reviews,
        achievements: d.achievements as Achievement[],
        earned: d.earned as Earned[],
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [student?.id, attempt]);

  if (loadError && !data)
    return (
      <InlineError
        className="mt-8"
        message={loadError}
        onRetry={() => {
          setLoadError("");
          setAttempt((n) => n + 1);
        }}
      />
    );
  if (!student || !data)
    return (
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="clay-card h-40 animate-pulse bg-lavender-soft" />
        <div className="clay-card h-40 animate-pulse bg-card" />
      </div>
    );

  const earnedMap = new Map(data.earned.map((x) => [x.achievement_id, x.earned_at]));
  // Badges on offer plus any retired one the student already holds. Earned
  // first (most recent first), then the locked ones in their set order.
  const badges = data.achievements
    .filter((a) => a.is_active !== false || earnedMap.has(a.id))
    .sort((a, b) => {
      const ea = earnedMap.get(a.id);
      const eb = earnedMap.get(b.id);
      if (ea && eb) return eb.localeCompare(ea);
      if (ea || eb) return ea ? -1 : 1;
      return (a.sort_order ?? 0) - (b.sort_order ?? 0);
    });
  const activity: Array<[string, number, ComponentType<{ className?: string }>, string]> = [
    ["Cases completed", data.cases, HeartPulse, "bg-lavender-soft"],
    ["OSCE attempts", data.osceAttempts, Stethoscope, "bg-pink-soft"],
    ["Cards reviewed", data.cardsReviewed, Layers3, "bg-yellow-soft"],
  ];

  return (
    <div className="mt-6 space-y-6">
      <div className="grid gap-4 md:grid-cols-[1.35fr_.65fr]">
        <XpLevelCard student={student} />
        <div className="clay-card flex items-center justify-around bg-yellow-soft p-5">
          <div className="text-center">
            <Flame className="mx-auto text-pink" />
            <p className="font-display text-3xl font-black">{student.streak_days}</p>
            <p className="text-xs font-bold">day streak</p>
          </div>
          <div className="h-16 w-px bg-border" />
          <div className="text-center">
            <Trophy className="mx-auto" />
            <p className="font-display text-3xl font-black">{student.longest_streak}</p>
            <p className="text-xs font-bold">personal best</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {activity.map(([label, value, Icon, color]) => (
          <div key={label} className={`clay-card ${color} p-4`}>
            <Icon className="size-5" />
            <p className="mt-3 font-display text-2xl font-black">{value.toLocaleString()}</p>
            <p className="text-xs font-bold text-ink-soft">{label}</p>
          </div>
        ))}
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-black">Badges</h2>
          <p className="text-sm font-bold text-muted-foreground">
            {badges.filter((a) => earnedMap.has(a.id)).length} of {badges.length} earned
          </p>
        </div>
        {badges.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {badges.map((a) => {
              const earned = earnedMap.get(a.id);
              return (
                <div
                  key={a.id}
                  className={`clay-card p-5 ${earned ? "bg-yellow-soft" : "bg-muted opacity-70 grayscale"}`}
                >
                  <span
                    className={`flex size-16 items-center justify-center rounded-full text-3xl shadow-md ${earned ? "bg-yellow" : "bg-card"}`}
                  >
                    {earned ? a.icon : <Lock className="size-6" />}
                  </span>
                  <h3 className="mt-4 font-display text-lg font-black">{a.name}</h3>
                  <p className="mt-1 text-sm text-ink-soft">{a.description}</p>
                  <p className="mt-3 text-xs font-extrabold uppercase">
                    {earned ? `Earned ${new Date(earned).toLocaleDateString()}` : "Locked"}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="clay-card bg-card p-8 text-center text-sm text-muted-foreground">
            No badges yet. Complete cases, OSCE stations, exams, flashcard reviews and lab modules
            to earn them.
          </div>
        )}
      </section>

      <Link
        to="/leaderboards"
        className="clay-card flex flex-wrap items-center justify-between gap-4 bg-card p-5"
      >
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-yellow-soft">
            <Medal className="size-5" />
          </span>
          <div>
            <p className="font-extrabold">Leaderboards</p>
            <p className="text-sm text-muted-foreground">See how your XP compares with others.</p>
          </div>
        </div>
        <ComingSoonPill />
      </Link>
    </div>
  );
}

function ComingSoonPill() {
  return (
    <span className="rounded-full bg-muted px-3 py-1 text-[10px] font-black uppercase tracking-widest text-ink-soft">
      Coming soon
    </span>
  );
}

/** Placeholder until leaderboards are built. */
export function Leaderboards() {
  return (
    <div>
      <div className="clay-card relative overflow-hidden bg-yellow-soft p-6 md:p-9">
        <div className="absolute -right-10 -top-10 size-48 rounded-full bg-pink/20" />
        <Medal className="size-9" />
        <h1 className="mt-4 font-display text-3xl font-black md:text-5xl">Leaderboards</h1>
        <p className="mt-2 max-w-xl text-ink-soft">
          See how your XP and streaks compare with other students.
        </p>
      </div>
      <div className="clay-card mt-6 bg-card p-8 text-center md:p-12">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-lavender-soft">
          <Sparkles />
        </span>
        <h2 className="mt-4 font-display text-2xl font-black">Coming soon</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Leaderboards aren't available yet. Your XP, level, streak and badges are on your profile.
        </p>
        <Button variant="lavender" className="mt-6" asChild>
          <Link to="/profile">View your profile</Link>
        </Button>
      </div>
    </div>
  );
}
