import { Hourglass, ShieldAlert } from "lucide-react";
import type { CoachStatus } from "../coach-status";

/**
 * Tells a coach why students can't see them yet (pending) or any more
 * (suspended). Renders nothing for an approved coach.
 */
export function CoachStatusNotice({
  status,
  className = "",
}: {
  status: CoachStatus;
  className?: string;
}) {
  if (status === "approved") return null;
  const pending = status === "pending";
  const Icon = pending ? Hourglass : ShieldAlert;
  return (
    <div
      role="status"
      className={`clay-card flex items-start gap-4 p-5 ${pending ? "bg-yellow-soft" : "bg-pink-soft"} ${className}`}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-card/80 shadow-[inset_0_2px_1px_var(--card)]">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-display text-lg font-black leading-tight">
          {pending ? "Your profile is waiting for approval" : "Your coach profile is suspended"}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          {pending
            ? "Students can't find you until an admin approves your profile. In the meantime you can complete your profile and set up classes, so you're ready to go once you're approved."
            : "Students can't see your profile or classes, and you can't message students or send announcements. Contact support if you think this is a mistake."}
        </p>
      </div>
    </div>
  );
}
