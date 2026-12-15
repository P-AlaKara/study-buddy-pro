import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  ChevronDown,
  ClipboardList,
  FileText,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  Home,
  Layers3,
  LogOut,
  Medal,
  Stethoscope,
  UserCheck,
} from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { AppNavDrawer, type AppNavItem } from "@/components/app-nav-drawer";
import { BrandMark, BrandWordmark } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/features/auth/auth-context";
import type { CoachProfile } from "@/features/usmle/usmle.functions";
import { CelebrationLayer, ProgressDashboard } from "@/components/gamification";
import { FeedbackButton } from "@/components/feedback-widget";
import { IssueReportButton } from "@/components/issue-report-widget";
import { EXAM_GENERATOR_ENABLED } from "@/features/exam-generator/feature-flag";
import { useStaffAccess } from "@/features/auth/use-staff-access";
import { CoachStatusNotice } from "@/features/usmle/components/coach-status-notice";
import { HomeDashboard } from "@/features/home/home-dashboard";
import { handleError, reportBackgroundError } from "@/lib/notify";
import { startVisibleInterval } from "@/lib/visible-interval";
import type { GamificationSummary } from "@/features/gamification/reward";
import { onReward } from "@/features/gamification/announce";
import { setMyTimezone } from "@/features/gamification/gamification.functions";

type Student = Pick<
  Database["public"]["Tables"]["students"]["Row"],
  | "id"
  | "name"
  | "email"
  | "university"
  | "country"
  | "year_of_study"
  | "medical_program"
  | "current_level"
  | "subjects_studying"
  | "current_rotation"
  | "specialty_interests"
  | "weak_areas"
  | "study_goal"
  | "daily_study_target_minutes"
  | "notification_prefs"
  | "xp"
  | "level"
  | "streak_days"
  | "longest_streak"
  | "created_at"
> & {
  /** Level bounds, effective streak and timezone (null if they couldn't be read). */
  gamification: GamificationSummary | null;
};
type NavKey = "home" | "exams" | "cases" | "osce" | "flashcards" | "usmle" | "labs";
// Pages that live in the shell but aren't main-nav destinations (profile is
// reached from the account menu, leaderboards from the header trophy button,
// the staff pages under /manage from the account menu of allow-listed staff).
type View = NavKey | "profile" | "leaderboards" | "quiz" | "manage";
// Students get the full study shell; coaches only need their coaching space.
const studentNav: AppNavItem<NavKey>[] = [
  { key: "home", label: "Home", to: "/", icon: Home },
  ...(EXAM_GENERATOR_ENABLED
    ? [{ key: "exams" as const, label: "Exam Generator", to: "/exams", icon: FileText }]
    : []),
  { key: "cases", label: "Cases", to: "/cases", icon: HeartPulse },
  { key: "osce", label: "OSCE", to: "/osce", icon: Stethoscope },
  { key: "flashcards", label: "Flashcards", to: "/flashcards", icon: Layers3 },
  { key: "usmle", label: "USMLE Prep", to: "/usmle", icon: GraduationCap },
  { key: "labs", label: "Labs", to: "/labs", icon: FlaskConical },
];
const coachNav: AppNavItem<NavKey>[] = [
  { key: "usmle", label: "USMLE Prep", to: "/usmle", icon: GraduationCap },
];
const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
const firstName = (name?: string) => name?.split(" ")[0] ?? "student";

export type ActingStudent = Student;
const StudentContext = createContext<Student | undefined>(undefined);
export const useActingStudent = () => useContext(StudentContext);

export function StudyApp({
  view,
  focused = false,
  hideCompactFeedback = false,
  children,
}: {
  view: View;
  /**
   * A focused flow (generating or taking an exam): below `lg` the site header
   * is hidden and the page draws its own app bar. Desktop keeps the header.
   */
  focused?: boolean;
  /** Below `lg`, leave the feedback and report buttons out of the header (OSCE, flashcards). */
  hideCompactFeedback?: boolean;
  children?: ReactNode;
}) {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { profile, isCoach, isLoading: loading, signOut, refresh } = useAuth();
  const staffAccess = useStaffAccess();
  const [menuOpen, setMenuOpen] = useState(false);
  // Each account owns exactly one profile; it comes from the auth context.
  const student = profile as Student | undefined;
  const coach = isCoach ? (profile as unknown as CoachProfile | undefined) : undefined;
  const navItems = isCoach ? coachNav : studentNav;

  // Coaches only have a coaching space; keep them out of the student-only views.
  useEffect(() => {
    if (isCoach && view !== "usmle" && view !== "profile" && view !== "manage") {
      void navigate({ to: "/usmle" });
    }
  }, [isCoach, view, navigate]);

  // Keep XP / streak fresh when the tab regains focus.
  useEffect(() => {
    const onFocus = () => {
      void refresh();
    };
    window.addEventListener("focus", onFocus);
    // The focus listener already refreshes when the user comes back.
    const stopTimer = startVisibleInterval(onFocus, 30000, { catchUpOnVisible: false });
    const stopRewards = onReward(onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      stopTimer();
      stopRewards();
    };
  }, [refresh]);

  // Study days and streaks are counted in the student's own calendar: store
  // this device's timezone once, if none is stored yet (UTC until then).
  const needsTimezone = !isCoach && student?.gamification?.timezoneSet === false;
  const timezoneSent = useRef(false);
  useEffect(() => {
    if (!needsTimezone || timezoneSent.current) return;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!timezone) return;
    timezoneSent.current = true;
    setMyTimezone({ data: { timezone } })
      .then(() => refresh())
      .catch((error) => reportBackgroundError(error, "Profile: save timezone"));
  }, [needsTimezone, refresh]);

  const handleSignOut = async () => {
    setMenuOpen(false);
    try {
      await signOut();
    } catch (error) {
      // The session cookie is still set, so going to /login would bounce back.
      handleError(error, {
        scope: "Auth: sign out",
        fallback: "We couldn't sign you out. Please try again.",
        retry: () => void handleSignOut(),
      });
      return;
    }
    await navigate({ to: "/login" });
  };
  return (
    <div className={`app-shell pb-24 lg:pb-10 ${focused ? "max-lg:pb-0" : ""}`}>
      <header
        className={`sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md lg:border-b-0 lg:bg-background/95 lg:backdrop-blur-sm ${focused ? "max-lg:hidden" : ""}`}
      >
        <div className="app-container flex items-center justify-between gap-2 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:gap-3 md:py-5">
          <div className="flex shrink-0 items-center gap-2">
            <AppNavDrawer
              items={navItems}
              active={view}
              account={{ name: student?.name, initials: student ? initials(student.name) : "?" }}
              onSignOut={() => void handleSignOut()}
            />
            <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="Jua home">
              <BrandMark />
              <BrandWordmark className="hidden h-8 sm:block" />
            </Link>
          </div>
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-0.5 lg:flex xl:gap-1"
          >
            {navItems.map((item) => (
              <Link
                key={item.key}
                to={item.to}
                aria-current={view === item.key ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3 py-2 text-sm font-extrabold transition-colors xl:px-4 ${view === item.key ? "bg-lavender-soft text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <Link
              to="/leaderboards"
              className="clay-button hidden size-11 shrink-0 items-center justify-center bg-yellow-soft sm:flex sm:size-10"
              aria-label="Leaderboards"
            >
              <Medal size={18} />
            </Link>
            {/* Feedback is collected from students only. */}
            {!isCoach && <FeedbackButton className={hideCompactFeedback ? "max-lg:hidden" : ""} />}
            <IssueReportButton className={hideCompactFeedback ? "max-lg:hidden" : ""} />
            <div className="relative min-w-0">
              <Button
                variant="secondary"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-expanded={menuOpen}
                aria-label="Account menu"
                className="size-11 gap-2 bg-card p-0 shadow-sm hover:bg-card sm:w-auto sm:max-w-[190px] sm:px-2 sm:pr-3 md:max-w-none lg:w-11 lg:p-0 xl:w-auto xl:px-2 xl:pr-3"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-mint text-xs font-black">
                  {student ? initials(student.name) : "?"}
                </span>
                <span className="hidden min-w-0 truncate text-left text-xs sm:block md:text-sm lg:hidden xl:block">
                  <span className="block text-[10px] font-bold leading-none text-muted-foreground">
                    SIGNED IN
                  </span>
                  {loading ? "Loading…" : firstName(student?.name)}
                </span>
                <ChevronDown size={15} className="hidden shrink-0 sm:block lg:hidden xl:block" />
              </Button>
              {menuOpen &&
                (() => {
                  const menuContent = (
                    <>
                      <div className="px-3 pb-2 pt-2">
                        <p className="truncate text-sm font-extrabold">{student?.name}</p>
                        <p className="truncate text-xs font-medium text-muted-foreground">
                          {student?.email}
                        </p>
                      </div>
                      <div className="my-1 h-px bg-border" />
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setMenuOpen(false);
                          void navigate({ to: "/profile" });
                        }}
                        className="w-full justify-start gap-3 rounded-2xl px-3 py-3 text-sm md:py-2"
                      >
                        <Activity size={18} />
                        Your profile
                      </Button>
                      {staffAccess.manageCases && (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setMenuOpen(false);
                            void navigate({ to: "/manage/cases" });
                          }}
                          className="w-full justify-start gap-3 rounded-2xl px-3 py-3 text-sm md:py-2"
                        >
                          <ClipboardList size={18} />
                          Manage cases
                        </Button>
                      )}
                      {staffAccess.manageCoaches && (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setMenuOpen(false);
                            void navigate({ to: "/manage/coaches" });
                          }}
                          className="w-full justify-start gap-3 rounded-2xl px-3 py-3 text-sm md:py-2"
                        >
                          <UserCheck size={18} />
                          Manage coaches
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        onClick={handleSignOut}
                        className="w-full justify-start gap-3 rounded-2xl px-3 py-3 text-sm text-red-600 md:py-2"
                      >
                        <LogOut size={18} />
                        Sign out
                      </Button>
                    </>
                  );
                  return isMobile ? (
                    <div
                      className="sheet-scrim fixed inset-0 z-50 flex items-end bg-foreground/30 backdrop-blur-sm"
                      onClick={() => setMenuOpen(false)}
                    >
                      <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Account menu"
                        className="mobile-sheet max-h-[75dvh] w-full overflow-y-auto rounded-t-[28px] bg-card p-3 pt-2 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="mx-auto mb-2 mt-1 h-1.5 w-10 rounded-full bg-border" />
                        {menuContent}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                      <div className="absolute right-0 top-14 z-40 w-[min(85vw,290px)] rounded-[22px] bg-card p-2 shadow-xl">
                        {menuContent}
                      </div>
                    </>
                  );
                })()}
            </div>
          </div>
        </div>
      </header>
      <main className={`app-container pt-6 md:pt-8 ${focused ? "max-lg:pt-0" : ""}`}>
        {view === "home" && (
          <>
            <h1 className="mb-6 font-display text-3xl font-black leading-tight md:mb-8 md:text-5xl">
              Good to see you, {firstName(student?.name)}
            </h1>
            <HomeDashboard student={student} />
          </>
        )}
        {/* Every other view is a routed page rendered through <Outlet />. */}
        {view !== "home" && view !== "profile" && (
          <StudentContext.Provider value={student}>{children}</StudentContext.Provider>
        )}
        {view === "profile" && isCoach && (
          <div>
            <PageIntro
              title="Coach profile"
              description="This is how students see you across USMLE Prep."
            />
            {coach?.status && <CoachStatusNotice status={coach.status} className="mt-6" />}
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              <div className="clay-card bg-card p-6">
                <div className="flex items-center gap-4">
                  <span className="flex size-16 items-center justify-center rounded-3xl bg-mint font-display text-xl font-black">
                    {coach ? initials(coach.name) : "?"}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-xl font-black">{coach?.name ?? "Coach"}</h2>
                    <p className="truncate text-sm text-muted-foreground">{coach?.email}</p>
                  </div>
                </div>
                <div className="mt-6 space-y-4 text-sm">
                  <InfoRow label="Headline" value={coach?.headline || "Not set"} />
                  <InfoRow label="Availability" value={coach?.availability || "Not set"} />
                </div>
              </div>
              <div className="clay-card bg-mint-soft p-6">
                <h2 className="font-display text-xl font-black">Areas of expertise</h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  {coach?.expertise?.length ? (
                    coach.expertise.map((area) => (
                      <span
                        key={area}
                        className="rounded-full bg-card px-3 py-1.5 text-xs font-bold"
                      >
                        {area}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm">Not set</span>
                  )}
                </div>
                {coach?.bio && <p className="mt-5 text-sm leading-relaxed">{coach.bio}</p>}
                <Link
                  to="/usmle"
                  className="mt-6 inline-flex items-center gap-1 text-sm font-extrabold"
                >
                  Edit on your dashboard <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </div>
        )}
        {view === "profile" && !isCoach && (
          <div>
            <PageIntro title="Profile" description="Your account details and learning progress." />
            <div className="clay-card mt-8 bg-card p-6">
              <div className="flex items-center gap-4">
                <span className="flex size-16 shrink-0 items-center justify-center rounded-3xl bg-mint font-display text-xl font-black">
                  {student ? initials(student.name) : "?"}
                </span>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-xl font-black">
                    {student?.name ?? "Loading…"}
                  </h2>
                  <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                    {student?.email}
                  </p>
                </div>
              </div>
              <div className="mt-6 space-y-4 text-sm">
                <InfoRow
                  label="Member since"
                  value={
                    student?.created_at
                      ? new Date(student.created_at).toLocaleDateString(undefined, {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })
                      : "—"
                  }
                />
              </div>
            </div>
            <ProgressDashboard student={student} />
          </div>
        )}
      </main>
      <CelebrationLayer student={student} />
    </div>
  );
}

function PageIntro({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h1 className="font-display text-3xl font-black md:text-5xl">{title}</h1>
      <p className="mt-3 text-base text-muted-foreground md:text-lg">{description}</p>
    </div>
  );
}
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-border pb-3 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-[60%] text-right font-bold [overflow-wrap:anywhere]">{value}</span>
    </div>
  );
}
