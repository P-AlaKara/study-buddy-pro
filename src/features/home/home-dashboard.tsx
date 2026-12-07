import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  Check,
  FileText,
  Flame,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  Layers3,
  PersonStanding,
  RotateCcw,
  Stethoscope,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { studentLevelProgress } from "@/components/gamification";
import type { ActingStudent } from "@/components/study-app";
import {
  continueView,
  lastActiveLabel,
  type ContinueItem,
  type ResumeTarget,
} from "./continue-activity";
import { EXAM_GENERATOR_ENABLED } from "@/features/exam-generator/feature-flag";
import { FeaturedCaseCard } from "@/features/case-challenge/components/featured-case-card";
import { getContinueActivity, getWeekActivity } from "./continue.functions";
import { utcToday, weekStrip } from "./week-activity";

/*
 * The signed-in student's home page sections: Continue learning (real,
 * resumable activity), Study tools (static shortcuts) and a progress summary
 * (level, XP, streak and this week's active days).
 */

const KIND_STYLE: Record<ContinueItem["kind"], { icon: LucideIcon; tint: string }> = {
  case: { icon: HeartPulse, tint: "bg-lavender-soft" },
  exam: { icon: FileText, tint: "bg-blue-soft" },
  anatomy: { icon: PersonStanding, tint: "bg-mint-soft" },
};

function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="font-display text-xl font-black md:text-2xl">
      {children}
    </h2>
  );
}

/** The Resume link for an item, typed against the real routes. */
function ResumeLink({ target, title }: { target: ResumeTarget; title: string }) {
  const className =
    "clay-button inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-primary px-5 text-sm font-extrabold text-primary-foreground";
  const label = (
    <>
      Resume <ArrowRight className="size-4" aria-hidden />
    </>
  );
  const aria = `Resume ${title}`;
  switch (target.kind) {
    case "case":
      return (
        <Link
          to="/cases/$caseId"
          params={{ caseId: target.caseId }}
          className={className}
          aria-label={aria}
        >
          {label}
        </Link>
      );
    case "exam":
      return (
        <Link
          to="/exams/$examId"
          params={{ examId: target.examId }}
          search={{ mode: "take" }}
          className={className}
          aria-label={aria}
        >
          {label}
        </Link>
      );
    case "anatomy":
      return (
        <Link
          to="/labs/anatomy/learn/$pathwayId/$moduleId"
          params={{ pathwayId: target.pathwayId, moduleId: target.moduleId }}
          search={{ stage: target.stage, step: target.stepId }}
          className={className}
          aria-label={aria}
        >
          {label}
        </Link>
      );
  }
}

function ContinueCard({ item }: { item: ContinueItem }) {
  const { icon: Icon, tint } = KIND_STYLE[item.kind];
  const when = lastActiveLabel(item.lastActiveAt);
  return (
    <li className="flex flex-col gap-3 rounded-[22px] bg-muted/50 p-3 sm:flex-row sm:items-center md:p-3.5">
      <div className="flex min-w-0 flex-1 items-center gap-3.5 md:gap-4">
        <span
          className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${tint} shadow-[inset_0_2px_1px_var(--card)] md:size-14 md:rounded-[18px]`}
        >
          <Icon className="size-5 md:size-6" strokeWidth={2.1} aria-hidden />
        </span>
        <div className="min-w-0">
          <p
            className={`inline-flex rounded-full ${tint} px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-ink-soft`}
          >
            {item.typeLabel}
          </p>
          <h3 className="mt-0.5 font-display text-base font-black leading-snug [overflow-wrap:anywhere] md:text-lg">
            {item.title}
          </h3>
          <p className="mt-1 text-xs font-semibold text-ink-soft">
            {item.progressLabel}
            {when && (
              <>
                <span aria-hidden> · </span>
                <span className="whitespace-nowrap font-medium text-muted-foreground">{when}</span>
              </>
            )}
          </p>
        </div>
      </div>
      <ResumeLink target={item.resume} title={item.title} />
    </li>
  );
}

function CompactNotice({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-[22px] bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-display font-black">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{body}</p>
      </div>
      {action}
    </div>
  );
}

function useContinueActivity(student: ActingStudent | undefined) {
  return useQuery({
    queryKey: ["home", "continue", student?.id ?? null],
    queryFn: () => getContinueActivity(),
    enabled: !!student,
    staleTime: 30_000,
    retry: 1,
  });
}

function ContinueSection({ student }: { student?: ActingStudent | undefined }) {
  const query = useContinueActivity(student);
  const view = continueView(
    query.isError
      ? { status: "error" }
      : query.data
        ? { status: "ready", data: query.data }
        : { status: "loading" },
  );

  return (
    <section
      aria-labelledby="continue-heading"
      aria-busy={view === "loading"}
      className="clay-card flex h-full flex-col gap-4 bg-card p-4 md:p-5"
    >
      <SectionTitle id="continue-heading">Continue learning</SectionTitle>
      {view === "loading" && (
        <div aria-label="Loading your recent activity">
          <div className="h-[84px] animate-pulse rounded-[22px] bg-muted/60 md:h-24" />
        </div>
      )}
      {view === "error" && (
        <CompactNotice
          title="Couldn't load your activity"
          body="Check your connection and try again."
          action={
            <Button
              variant="secondary"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
              className="shrink-0"
            >
              <RotateCcw /> Try again
            </Button>
          }
        />
      )}
      {(view === "first-time" || view === "caught-up") && (
        <CompactNotice
          title={view === "first-time" ? "Nothing in progress" : "All caught up"}
          body={
            view === "first-time"
              ? "Unfinished cases, exams and anatomy modules will appear here."
              : "You have no unfinished cases, exams or anatomy modules."
          }
          action={
            <Button asChild className="shrink-0">
              <Link to="/cases">
                Start a case <ArrowRight />
              </Link>
            </Button>
          }
        />
      )}
      {view === "items" && query.data && (
        <>
          <ul className="space-y-2.5">
            {query.data.items.map((item) => (
              <ContinueCard key={item.key} item={item} />
            ))}
          </ul>
          {query.data.unavailable.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Some activity couldn't be loaded ({query.data.unavailable.join(", ")}).
            </p>
          )}
        </>
      )}
    </section>
  );
}

const STUDY_TOOLS = [
  ...(EXAM_GENERATOR_ENABLED
    ? [
        {
          label: "Exam Generator",
          icon: FileText,
          tile: "bg-lavender-soft",
          ink: "text-violet-700",
          link: { to: "/exams" },
        } as const,
      ]
    : []),
  {
    label: "Cases",
    icon: HeartPulse,
    tile: "bg-mint-soft",
    ink: "text-emerald-700",
    link: { to: "/cases" },
  },
  {
    label: "OSCE",
    icon: Stethoscope,
    tile: "bg-pink-soft",
    ink: "text-rose-700",
    link: { to: "/osce" },
  },
  {
    label: "Flashcards",
    icon: Layers3,
    tile: "bg-yellow-soft",
    ink: "text-amber-700",
    link: { to: "/flashcards", search: { tab: "mine" } },
  },
  {
    label: "Labs",
    icon: FlaskConical,
    tile: "bg-blue-soft",
    ink: "text-sky-700",
    link: { to: "/labs" },
  },
  {
    label: "USMLE Prep",
    icon: GraduationCap,
    tile: "bg-peach/45",
    ink: "text-orange-700",
    link: { to: "/usmle" },
  },
] as const;

function StudyTools() {
  return (
    <section aria-labelledby="study-tools-heading" className="clay-card bg-card p-4 md:p-5">
      <SectionTitle id="study-tools-heading">Study tools</SectionTitle>
      <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-6 md:gap-3">
        {STUDY_TOOLS.map(({ label, icon: Icon, tile, ink, link }) => (
          <li key={label} className="flex">
            <Link
              {...link}
              className={`group flex w-full flex-col items-center justify-center gap-2 rounded-[22px] ${tile} px-2 py-4 text-center shadow-[inset_0_2px_1px_var(--card)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 md:py-5`}
            >
              <span
                className={`flex size-11 items-center justify-center rounded-2xl bg-card/70 ${ink} transition-transform group-hover:scale-105 md:size-12`}
              >
                <Icon className="size-6 md:size-7" strokeWidth={2.1} aria-hidden />
              </span>
              <span className="font-display text-xs font-black leading-tight sm:text-[13px] md:text-sm">
                {label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Streak, best streak and the Mon–Sun strip, ticked on the student's study
 * days (a day with at least one completed activity, in their own calendar).
 * Grows to fill the progress card.
 */
function StreakPanel({ student }: { student: ActingStudent }) {
  const query = useQuery({
    // Streak and XP in the key: a completion can tick today, so refetch then.
    queryKey: ["home", "week-activity", student.id, student.xp, student.streak_days],
    queryFn: () => getWeekActivity(),
    staleTime: 60_000,
    retry: 1,
  });
  const today = query.data?.today ?? student.gamification?.today ?? utcToday();
  const days = weekStrip(query.data?.days ?? [], today);
  const studiedToday = days.some((day) => day.isToday && day.active);
  const activeCount = days.filter((day) => day.active).length;
  const streak = student.streak_days;
  const nudge = studiedToday
    ? "You've studied today. Your streak is up to date."
    : streak > 0
      ? "Study today to keep your streak going."
      : "Complete a case, station, exam, card review or lab module to start a streak.";

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 rounded-[22px] bg-muted/50 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-card text-orange-500 shadow-[inset_0_2px_1px_var(--card)]">
            <Flame className="size-7" strokeWidth={2.1} aria-hidden />
          </span>
          <p className="leading-tight">
            <span className="block font-display text-3xl font-black">{streak}</span>
            <span className="text-xs font-extrabold text-ink-soft">
              day{streak === 1 ? "" : "s"} streak
            </span>
          </p>
        </div>
        <p className="flex items-center gap-1.5 rounded-xl bg-card px-2.5 py-1.5 text-xs font-extrabold">
          <Trophy className="size-4 shrink-0 text-amber-500" aria-hidden />
          Best {student.longest_streak} {student.longest_streak === 1 ? "day" : "days"}
        </p>
      </div>

      <ol className="grid grid-cols-7 gap-1.5" aria-label="Days studied this week">
        {days.map((day) => (
          <li key={day.date} className="flex flex-col items-center gap-1.5">
            <span
              className={`text-[11px] font-black ${day.isToday ? "text-foreground" : "text-muted-foreground"}`}
              aria-hidden
            >
              {day.label}
            </span>
            <span
              className={`flex h-8 w-full max-w-10 items-center justify-center rounded-full ${
                day.active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : day.isFuture
                    ? "bg-card/60"
                    : "bg-card"
              } ${day.isToday && !day.active ? "ring-2 ring-primary/35" : ""}`}
            >
              {day.active && <Check className="size-4" strokeWidth={3} aria-hidden />}
              <span className="sr-only">
                {day.name}
                {day.isToday ? " (today)" : ""}: {day.active ? "studied" : "not studied"}
              </span>
            </span>
          </li>
        ))}
      </ol>

      {query.isSuccess && (
        <p className="text-center text-xs font-bold text-ink-soft">
          {activeCount} of 7 days this week · {nudge}
        </p>
      )}
    </div>
  );
}

/** Level, XP, streak and this week's active days (profile kept fresh by the app shell). */
function ProgressSummary({ student }: { student?: ActingStudent | undefined }) {
  if (!student) return <div className="clay-card h-full min-h-[320px] animate-pulse bg-card" />;
  const p = studentLevelProgress(student);
  return (
    <section
      aria-labelledby="progress-heading"
      className="clay-card flex h-full flex-col gap-5 bg-card p-4 md:p-5"
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          <SectionTitle id="progress-heading">Your progress</SectionTitle>
          <Link
            to="/profile"
            className="group inline-flex items-center gap-1 text-sm font-extrabold text-primary hover:underline"
          >
            Badges
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
        </div>
        <div className="mt-4 flex items-center gap-3.5">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-[20px] bg-lavender-soft text-violet-700 shadow-[inset_0_2px_1px_var(--card)]">
            <Award className="size-7" strokeWidth={2.1} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-lg font-black leading-tight">
                  Level {student.level}
                </p>
                <p className="text-xs font-bold text-muted-foreground">
                  {p && !p.atMax
                    ? `${p.current.toLocaleString()} / ${p.needed.toLocaleString()} XP`
                    : `${student.xp.toLocaleString()} XP`}
                </p>
              </div>
              {p && (
                <span className="shrink-0 rounded-xl bg-muted px-2.5 py-1 text-center text-[11px] font-black leading-tight text-ink-soft">
                  {p.atMax ? (
                    "Top level"
                  ) : (
                    <>
                      {p.toNext.toLocaleString()} XP
                      <span className="block font-bold">to level {student.level + 1}</span>
                    </>
                  )}
                </span>
              )}
            </div>
            <div
              className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted soft-inset"
              role="progressbar"
              aria-label={p?.atMax ? "Top level reached" : `Progress to level ${student.level + 1}`}
              aria-valuemin={0}
              aria-valuemax={p?.atMax ? 100 : (p?.needed ?? 100)}
              aria-valuenow={p?.atMax ? 100 : (p?.current ?? 0)}
            >
              <div
                className="h-full rounded-full progress-gradient transition-[width] duration-700"
                style={{ width: `${p?.percent ?? 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <StreakPanel student={student} />
    </section>
  );
}

/**
 * The home grid. Phones read: continue, progress, study tools, weekly case.
 * On wide screens progress sits beside Continue learning; with a single item to
 * resume it also spans the study-tools row (the two left cards together match
 * its height), and with more items study tools runs full width instead, so the
 * progress card never has to stretch far or leave a gap beneath it. The weekly
 * case runs full width at the bottom.
 */
export function HomeDashboard({ student }: { student?: ActingStudent | undefined }) {
  const { data } = useContinueActivity(student);
  const tall = (data?.items.length ?? 0) > 1;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)] lg:gap-6">
      <div className="lg:col-start-1 lg:row-start-1">
        <ContinueSection student={student} />
      </div>
      <aside className={`lg:col-start-2 lg:row-start-1 ${tall ? "" : "lg:row-span-2"}`}>
        <ProgressSummary student={student} />
      </aside>
      <div className={tall ? "lg:col-span-2" : "lg:col-start-1 lg:row-start-2"}>
        <StudyTools />
      </div>
      <div className="lg:col-span-2">
        <FeaturedCaseCard />
      </div>
    </div>
  );
}
