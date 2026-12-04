import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronRight,
  FileText,
  Flame,
  FlaskConical,
  HeartPulse,
  Layers3,
  PersonStanding,
  RotateCcw,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { levelProgress } from "@/components/gamification";
import type { ActingStudent } from "@/components/study-app";
import {
  continueView,
  lastActiveLabel,
  type ContinueItem,
  type ResumeTarget,
} from "./continue-activity";
import { getContinueActivity } from "./continue.functions";

/*
 * The signed-in student's home page sections: Pick up where you left off
 * (real, resumable activity), Quick access (static shortcuts) and a compact
 * progress summary (level, XP, streak).
 */

const KIND_STYLE: Record<ContinueItem["kind"], { icon: LucideIcon; tint: string }> = {
  case: { icon: HeartPulse, tint: "bg-lavender-soft" },
  exam: { icon: FileText, tint: "bg-blue-soft" },
  anatomy: { icon: PersonStanding, tint: "bg-mint-soft" },
};

function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="mb-3 font-display text-xl font-black md:text-2xl">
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
    <li className="clay-card flex flex-col gap-4 bg-card p-4 sm:flex-row sm:items-center md:p-5">
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span
          className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${tint} shadow-[inset_0_2px_1px_var(--card)]`}
        >
          <Icon size={20} strokeWidth={2.2} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-wide text-muted-foreground">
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
    <div className="clay-card flex flex-col gap-4 bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-display font-black">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{body}</p>
      </div>
      {action}
    </div>
  );
}

export function ContinueSection({ student }: { student?: ActingStudent | undefined }) {
  const query = useQuery({
    queryKey: ["home", "continue", student?.id ?? null],
    queryFn: () => getContinueActivity(),
    enabled: !!student,
    staleTime: 30_000,
    retry: 1,
  });
  const view = continueView(
    query.isError
      ? { status: "error" }
      : query.data
        ? { status: "ready", data: query.data }
        : { status: "loading" },
  );

  return (
    <section aria-labelledby="continue-heading" aria-busy={view === "loading"}>
      <SectionTitle id="continue-heading">Pick up where you left off</SectionTitle>
      {view === "loading" && (
        <div className="space-y-3" aria-label="Loading your recent activity">
          {[0, 1].map((i) => (
            <div key={i} className="clay-card h-[84px] animate-pulse bg-card" />
          ))}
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
              ? "Start a case or OSCE station to begin."
              : "Nothing in progress. Start a case or OSCE station to keep going."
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
          <ul className="space-y-3">
            {query.data.items.map((item) => (
              <ContinueCard key={item.key} item={item} />
            ))}
          </ul>
          {query.data.unavailable.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              Some activity couldn't be loaded ({query.data.unavailable.join(", ")}).
            </p>
          )}
        </>
      )}
    </section>
  );
}

const QUICK_ACCESS = [
  { label: "Clinical Cases", icon: HeartPulse, tint: "bg-lavender-soft", link: { to: "/cases" } },
  {
    label: "My Flashcards",
    icon: Layers3,
    tint: "bg-yellow-soft",
    link: { to: "/flashcards", search: { tab: "mine" } },
  },
  { label: "OSCEs", icon: Stethoscope, tint: "bg-pink-soft", link: { to: "/osce" } },
  { label: "Labs", icon: FlaskConical, tint: "bg-mint-soft", link: { to: "/labs" } },
] as const;

export function QuickAccess() {
  return (
    <section aria-labelledby="quick-access-heading">
      <SectionTitle id="quick-access-heading">Quick access</SectionTitle>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {QUICK_ACCESS.map(({ label, icon: Icon, tint, link }) => (
          <li key={label} className="flex">
            <Link
              {...link}
              className={`clay-card flex w-full flex-col justify-between gap-4 ${tint} p-4 md:p-5`}
            >
              <span className="flex size-10 items-center justify-center rounded-2xl bg-card/80 shadow-[inset_0_2px_1px_var(--card)]">
                <Icon size={19} strokeWidth={2.2} aria-hidden />
              </span>
              <span className="flex items-end justify-between gap-2 font-display text-sm font-black leading-tight md:text-base">
                {label}
                <ChevronRight size={16} className="shrink-0" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Level, XP and streak from the student's profile (kept fresh by the app shell). */
export function ProgressSummary({ student }: { student?: ActingStudent | undefined }) {
  if (!student) return <div className="clay-card h-[188px] animate-pulse bg-lavender-soft" />;
  const p = levelProgress(student.xp, student.level);
  return (
    <section aria-labelledby="progress-heading" className="clay-card bg-lavender-soft p-5">
      <h2 id="progress-heading" className="sr-only">
        Your progress
      </h2>
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-lavender font-display text-xl font-black text-white shadow-md">
          {student.level}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-widest text-ink-soft">
            Level {student.level}
          </p>
          <p className="font-display text-lg font-black">{student.xp.toLocaleString()} XP</p>
        </div>
      </div>
      <div
        className="mt-4 h-2.5 overflow-hidden rounded-full bg-card/70 soft-inset"
        role="progressbar"
        aria-label={`Progress to level ${student.level + 1}`}
        aria-valuemin={0}
        aria-valuemax={p.needed}
        aria-valuenow={p.current}
      >
        <div
          className="h-full rounded-full progress-gradient transition-[width] duration-700"
          style={{ width: `${p.percent}%` }}
        />
      </div>
      <p className="mt-2 text-xs font-bold text-ink-soft">
        {Math.max(0, p.needed - p.current).toLocaleString()} XP to level {student.level + 1}
      </p>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-card/70 px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-extrabold">
          <Flame size={18} className="text-pink" aria-hidden />
          {student.streak_days}-day streak
        </span>
        <span className="text-xs font-bold text-muted-foreground">
          Best {student.longest_streak}
        </span>
      </div>
      <Link
        to="/profile"
        className="mt-4 inline-flex items-center gap-1 text-sm font-extrabold hover:underline"
      >
        Badges and stats <ChevronRight size={16} aria-hidden />
      </Link>
    </section>
  );
}
