// Coach approval rules, shared by the server, the admin screen and the coach's
// own dashboard. The database enforces the same rules (coaches.status check,
// guard_coach_status, set_coach_status); keep them in step.
//
// Isomorphic and dependency-free so tests can import it directly.

export const COACH_STATUSES = ["pending", "approved", "suspended"] as const;
export type CoachStatus = (typeof COACH_STATUSES)[number];

/** The statuses an admin can move a coach to. */
export const COACH_DECISIONS = ["approved", "suspended"] as const;
export type CoachDecision = (typeof COACH_DECISIONS)[number];

/** The one status in which students can see a coach and be coached by them. */
export const LISTED_COACH_STATUS = "approved" satisfies CoachStatus;

export function isCoachStatus(value: unknown): value is CoachStatus {
  return typeof value === "string" && (COACH_STATUSES as readonly string[]).includes(value);
}

/** Read a stored status. Anything unexpected counts as pending, so it is never listed. */
export function parseCoachStatus(value: unknown): CoachStatus {
  return isCoachStatus(value) ? value : "pending";
}

export function isCoachListed(status: unknown): boolean {
  return status === LISTED_COACH_STATUS;
}

/** What an admin can do to a coach in this status: any decision that changes it. */
export function availableDecisions(status: CoachStatus): CoachDecision[] {
  return COACH_DECISIONS.filter((decision) => decision !== status);
}

export const COACH_STATUS_LABEL: Readonly<Record<CoachStatus, string>> = {
  pending: "Pending approval",
  approved: "Approved",
  suspended: "Suspended",
};

/** Button label for a decision, which reads differently when it undoes a suspension. */
export function decisionLabel(from: CoachStatus, to: CoachDecision): string {
  if (to === "suspended") return "Suspend";
  return from === "suspended" ? "Reinstate" : "Approve";
}
