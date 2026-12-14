import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  CalendarClock,
  ChevronDown,
  GraduationCap,
  Hourglass,
  Search,
  ShieldAlert,
  Star,
  Users,
} from "lucide-react";
import { InlineError } from "@/components/errors/inline-error";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-context";
import { userMessage } from "@/lib/errors/classify";
import { handleError, notify } from "@/lib/notify";
import {
  availableDecisions,
  COACH_STATUS_LABEL,
  decisionLabel,
  type CoachDecision,
  type CoachStatus,
} from "../coach-status";
import { listManagedCoaches, setCoachStatus, type ManagedCoach } from "../coach-admin.functions";

export const COACH_FILTERS = ["pending", "approved", "suspended", "all"] as const;
export type CoachFilter = (typeof COACH_FILTERS)[number];

const FILTER_LABEL: Readonly<Record<CoachFilter, string>> = {
  pending: "Pending",
  approved: "Approved",
  suspended: "Suspended",
  all: "All",
};

const EMPTY_COPY: Readonly<Record<CoachFilter, { title: string; body: string }>> = {
  pending: {
    title: "No one is waiting",
    body: "New coach sign-ups appear here for review before students can see them.",
  },
  approved: {
    title: "No approved coaches yet",
    body: "Coaches you approve are listed to students and appear here.",
  },
  suspended: {
    title: "No suspended coaches",
    body: "Coaches you suspend are hidden from students and appear here.",
  },
  all: { title: "No coaches yet", body: "Coach accounts appear here as soon as they sign up." },
};

const STATUS_STYLE: Readonly<Record<CoachStatus, { chip: string; avatar: string }>> = {
  pending: { chip: "bg-yellow-soft", avatar: "bg-yellow" },
  approved: { chip: "bg-mint-soft", avatar: "bg-mint" },
  suspended: { chip: "bg-pink-soft", avatar: "bg-pink" },
};

const COACHES_QUERY_KEY = ["manage", "coaches"] as const;

/**
 * Coach approval for admins (COACH_ADMIN_EMAILS): review new coaches, approve
 * them so students can find them, and suspend or reinstate coaches. The
 * filter lives in the URL so the page can be linked and reloaded.
 */
export function CoachAdminScreen({
  filter,
  onFilterChange,
}: {
  filter: CoachFilter;
  onFilterChange: (filter: CoachFilter) => void;
}) {
  const { user } = useAuth();
  const [term, setTerm] = useState("");
  const [pendingDecision, setPendingDecision] = useState<{
    coach: ManagedCoach;
    decision: CoachDecision;
  } | null>(null);

  const query = useQuery({
    queryKey: COACHES_QUERY_KEY,
    queryFn: () => listManagedCoaches(),
    meta: { errorMessage: "We couldn't load the coaches." },
  });
  const coaches = query.data;

  const counts = useMemo(() => {
    const result: Record<CoachFilter, number> = { pending: 0, approved: 0, suspended: 0, all: 0 };
    for (const coach of coaches ?? []) {
      result[coach.status] += 1;
      result.all += 1;
    }
    return result;
  }, [coaches]);

  const visible = useMemo(() => {
    const needle = term.trim().toLowerCase();
    const list = (coaches ?? []).filter(
      (coach) =>
        (filter === "all" || coach.status === filter) &&
        (!needle ||
          coach.name.toLowerCase().includes(needle) ||
          coach.email.toLowerCase().includes(needle)),
    );
    // The review queue is first come, first served; elsewhere newest first.
    return filter === "pending" ? [...list].reverse() : list;
  }, [coaches, filter, term]);

  if (query.isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="clay-card h-40 animate-pulse bg-mint-soft" />
        <div className="clay-card h-48 animate-pulse bg-card" />
      </div>
    );
  }
  if (query.isError && !coaches) {
    return (
      <InlineError
        message={userMessage(query.error, "We couldn't load the coaches.")}
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="clay-card overflow-hidden bg-gradient-to-br from-mint-soft to-accent p-6 md:p-8">
        <div className="flex items-center justify-between gap-6">
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-wider text-ink-soft">
              USMLE Prep admin
            </p>
            <h1 className="mt-1 font-display text-3xl font-black md:text-5xl">Manage coaches</h1>
            <p className="mt-3 max-w-xl text-sm text-ink-soft md:text-base">
              New coaches stay hidden from students until you approve them. Suspend a coach to take
              their profile and classes off the app.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(["pending", "approved", "suspended"] as const).map((status) => (
                <span
                  key={status}
                  className="rounded-full bg-card/80 px-3 py-1.5 text-[11px] font-black text-ink-soft"
                >
                  {counts[status]} {FILTER_LABEL[status].toLowerCase()}
                </span>
              ))}
            </div>
          </div>
          <span className="hidden size-28 shrink-0 place-items-center rounded-[28px] bg-card/70 text-6xl shadow-[inset_0_2px_1px_var(--card)] md:grid">
            🧑‍⚕️
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Coach status">
          {COACH_FILTERS.map((option) => (
            <Button
              key={option}
              role="tab"
              aria-selected={filter === option}
              variant={filter === option ? "mint" : "secondary"}
              onClick={() => onFilterChange(option)}
              className="shrink-0"
            >
              {FILTER_LABEL[option]}
              <span className="rounded-full bg-card/70 px-2 py-0.5 text-[11px] font-black">
                {counts[option]}
              </span>
            </Button>
          ))}
        </div>
        <label className="flex h-11 w-full items-center gap-2 rounded-full bg-muted px-4 soft-inset focus-within:ring-2 focus-within:ring-primary md:max-w-xs">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">Search coaches</span>
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search by name or email"
            className="min-w-0 flex-1 bg-transparent text-sm font-bold outline-none"
          />
        </label>
      </div>

      {visible.length ? (
        <div className="space-y-4">
          {visible.map((coach) => (
            <CoachRow
              key={coach.id}
              coach={coach}
              isSelf={!!user && coach.email === user.email}
              onDecide={(decision) => setPendingDecision({ coach, decision })}
            />
          ))}
        </div>
      ) : (
        <div className="clay-card grid place-items-center bg-card px-6 py-14 text-center">
          <span className="flex size-20 items-center justify-center rounded-3xl bg-mint-soft text-4xl shadow-[inset_0_2px_1px_var(--card)]">
            {term.trim() ? "🔍" : "🗂️"}
          </span>
          <h2 className="mt-5 font-display text-2xl font-black">
            {term.trim() ? "No matching coaches" : EMPTY_COPY[filter].title}
          </h2>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            {term.trim()
              ? "Try another name or email, or look in a different tab."
              : EMPTY_COPY[filter].body}
          </p>
        </div>
      )}

      <DecisionDialog target={pendingDecision} onClose={() => setPendingDecision(null)} />
    </div>
  );
}

function CoachRow({
  coach,
  isSelf,
  onDecide,
}: {
  coach: ManagedCoach;
  isSelf: boolean;
  onDecide: (decision: CoachDecision) => void;
}) {
  // A pending coach is reviewed on their full profile, so it starts open.
  const [expanded, setExpanded] = useState(coach.status === "pending");
  const style = STATUS_STYLE[coach.status];
  const decisions = availableDecisions(coach.status);

  return (
    <article className="clay-card bg-card p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span
            className={`flex size-14 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-black ${style.avatar}`}
          >
            {initials(coach.name)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-black leading-tight">{coach.name}</h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-ink-soft ${style.chip}`}
              >
                <StatusIcon status={coach.status} />
                {COACH_STATUS_LABEL[coach.status]}
              </span>
            </div>
            <p className="text-sm text-ink-soft [overflow-wrap:anywhere]">{coach.email}</p>
            <p className="mt-1 text-sm font-bold">{coach.headline || "No headline yet"}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:items-end">
          {isSelf ? (
            <p className="text-xs font-bold text-ink-soft">Your own profile</p>
          ) : (
            decisions.map((decision) => (
              <Button
                key={decision}
                size="sm"
                variant={decision === "approved" ? "mint" : "secondary"}
                onClick={() => onDecide(decision)}
              >
                {decision === "approved" ? <BadgeCheck /> : <ShieldAlert />}
                {decisionLabel(coach.status, decision)}
              </Button>
            ))
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-bold text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock className="size-3.5" aria-hidden="true" /> Signed up{" "}
          {formatDate(coach.createdAt)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <GraduationCap className="size-3.5" aria-hidden="true" />
          {plural(coach.classes, "class", "classes")} ({coach.openClasses} open)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users className="size-3.5" aria-hidden="true" />
          {plural(coach.students, "student", "students")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Star className="size-3.5 fill-yellow text-yellow" aria-hidden="true" />
          {coach.reviews > 0
            ? `${coach.rating.toFixed(1)} (${plural(coach.reviews, "review", "reviews")})`
            : "No reviews"}
        </span>
      </div>

      {coach.expertise.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {coach.expertise.map((area) => (
            <span
              key={area}
              className="rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold"
            >
              {area}
            </span>
          ))}
        </div>
      )}

      {coach.statusChangedBy && (
        <p className="mt-3 text-xs text-ink-soft">
          {COACH_STATUS_LABEL[coach.status]} on {formatDate(coach.statusChangedAt)} by{" "}
          <span className="font-bold [overflow-wrap:anywhere]">{coach.statusChangedBy}</span>
          {coach.statusNote && <span>: “{coach.statusNote}”</span>}
        </p>
      )}
      {!coach.statusChangedBy && coach.statusNote && (
        <p className="mt-3 text-xs text-ink-soft">{coach.statusNote}</p>
      )}

      <button
        type="button"
        onClick={() => setExpanded((open) => !open)}
        aria-expanded={expanded}
        className="mt-4 inline-flex items-center gap-1 text-sm font-extrabold text-[#107b80]"
      >
        {expanded ? "Hide full profile" : "Show full profile"}
        <ChevronDown
          className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {expanded && (
        <dl className="mt-3 grid gap-3 rounded-2xl bg-muted p-4 text-sm md:grid-cols-3">
          <ProfileField label="Bio" value={coach.bio} />
          <ProfileField label="Qualifications" value={coach.qualifications} />
          <ProfileField label="Availability" value={coach.availability} />
        </dl>
      )}
    </article>
  );
}

function ProfileField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-black uppercase tracking-wider text-ink-soft">{label}</dt>
      <dd
        className={`mt-1 whitespace-pre-line leading-relaxed [overflow-wrap:anywhere] ${value ? "" : "italic text-muted-foreground"}`}
      >
        {value || "Not provided"}
      </dd>
    </div>
  );
}

function StatusIcon({ status }: { status: CoachStatus }) {
  const Icon = status === "approved" ? BadgeCheck : status === "pending" ? Hourglass : ShieldAlert;
  return <Icon className="size-3.5" aria-hidden="true" />;
}

const DECISION_COPY: Readonly<
  Record<"approve" | "reinstate" | "suspend" | "decline", { title: string; body: string }>
> = {
  approve: {
    title: "Approve {name}?",
    body: "Their profile and open classes become visible to students straight away, and they can message students who enroll.",
  },
  reinstate: {
    title: "Reinstate {name}?",
    body: "Their profile and classes become visible to students again, including students who were enrolled before the suspension.",
  },
  suspend: {
    title: "Suspend {name}?",
    body: "Students will no longer see their profile or classes, and they won't be able to message students or send announcements. Enrollments are kept, so reinstating them restores everything.",
  },
  decline: {
    title: "Suspend {name} without approving?",
    body: "Students will never see their profile or classes. You can still approve them later from the Suspended tab.",
  },
};

function decisionCopyKey(from: CoachStatus, to: CoachDecision): keyof typeof DECISION_COPY {
  if (to === "approved") return from === "suspended" ? "reinstate" : "approve";
  return from === "pending" ? "decline" : "suspend";
}

function DecisionDialog({
  target,
  onClose,
}: {
  target: { coach: ManagedCoach; decision: CoachDecision } | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");

  const mutation = useMutation({
    mutationFn: (input: { coach: ManagedCoach; decision: CoachDecision; note: string }) =>
      setCoachStatus({
        data: {
          coachId: input.coach.id,
          expectedStatus: input.coach.status,
          status: input.decision,
          ...(input.note.trim() ? { note: input.note.trim() } : {}),
        },
      }),
    onSuccess: (_result, input) => {
      const verb = {
        approve: "approved",
        reinstate: "reinstated",
        suspend: "suspended",
        decline: "suspended",
      }[decisionCopyKey(input.coach.status, input.decision)];
      notify.success(`${input.coach.name} is ${verb}.`);
      close();
    },
    onError: (error, input) => {
      const appError = handleError(error, {
        scope: "Manage coaches: set status",
        fallback: "We couldn't update this coach. Please try again.",
        context: { coachId: input.coach.id, decision: input.decision },
      });
      // The list is out of date: close and show the current state.
      if (appError.code === "conflict" || appError.code === "not_found") close();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: COACHES_QUERY_KEY }),
  });

  function close() {
    setNote("");
    mutation.reset();
    onClose();
  }

  const copy = target ? DECISION_COPY[decisionCopyKey(target.coach.status, target.decision)] : null;
  const suspending = target?.decision === "suspended";

  return (
    <AlertDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) close();
      }}
    >
      <AlertDialogContent className="rounded-[24px]">
        {target && copy && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle className="font-display text-xl font-black">
                {copy.title.replace("{name}", target.coach.name)}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-relaxed text-muted-foreground">
                {copy.body}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <label className="block space-y-1.5 text-left">
              <span className="text-sm font-extrabold">Internal note (optional)</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder={
                  suspending
                    ? "Why is this coach being suspended?"
                    : "Anything other admins should know"
                }
                className="w-full rounded-2xl bg-muted px-4 py-2.5 text-sm soft-inset"
              />
              <span className="block text-xs text-muted-foreground">
                Only admins see this. The coach is not notified.
              </span>
            </label>
            <AlertDialogFooter>
              <AlertDialogCancel
                className="rounded-full font-extrabold"
                disabled={mutation.isPending}
              >
                Cancel
              </AlertDialogCancel>
              <Button
                variant={suspending ? "default" : "mint"}
                // The theme has no destructive colour: same red as the case studio's confirm.
                className={`rounded-full font-extrabold ${suspending ? "bg-[#b42323] text-white hover:bg-[#931c1c]" : ""}`}
                disabled={mutation.isPending}
                onClick={() => mutation.mutate({ ...target, note })}
              >
                {mutation.isPending
                  ? "Saving…"
                  : decisionLabel(target.coach.status, target.decision)}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
