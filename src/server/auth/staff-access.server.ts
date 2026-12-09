// Server-only staff permissions. Each one is granted by sign-in email through
// an environment variable (comma-separated, case-insensitive), so membership
// can change per deployment without a migration. An empty or unset variable
// grants the permission to nobody. Never import this from client code.
//
//   manageCases    CONTENT_CREATOR_EMAILS  case studio (/manage/cases)
//   manageCoaches  COACH_ADMIN_EMAILS      coach approval (/manage/coaches)

import { setResponseStatus } from "@tanstack/react-start/server";
import { AppError } from "@/lib/errors/app-error";
import { getUserById, normalizeEmail, type AppUser } from "./users.server";

export type StaffPermission = "manageCases" | "manageCoaches";

export type StaffAccess = Readonly<Record<StaffPermission, boolean>>;

const ALLOWLIST_ENV: Readonly<Record<StaffPermission, string>> = {
  manageCases: "CONTENT_CREATOR_EMAILS",
  manageCoaches: "COACH_ADMIN_EMAILS",
};

const FORBIDDEN_MESSAGE: Readonly<Record<StaffPermission, string>> = {
  manageCases: "Only content creators can change cases.",
  manageCoaches: "Only coach admins can manage coaches.",
};

/** Parse a comma-separated email list into normalized addresses. */
export function parseEmailAllowlist(raw: string | undefined): ReadonlySet<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((entry) => normalizeEmail(entry))
      .filter(Boolean),
  );
}

/** Whether an email is on a permission's allowlist (read from the environment on each call). */
export function emailHasPermission(
  email: string | null | undefined,
  permission: StaffPermission,
): boolean {
  if (!email) return false;
  return parseEmailAllowlist(process.env[ALLOWLIST_ENV[permission]]).has(normalizeEmail(email));
}

function accessFor(user: AppUser | null): StaffAccess {
  if (!user || user.status !== "active") return { manageCases: false, manageCoaches: false };
  return {
    manageCases: emailHasPermission(user.email, "manageCases"),
    manageCoaches: emailHasPermission(user.email, "manageCoaches"),
  };
}

/** Every staff permission of an account. A disabled or missing account has none. */
export async function staffAccessFor(userId: string): Promise<StaffAccess> {
  return accessFor(await getUserById(userId));
}

/**
 * Throw a 403 unless the account is active and holds the permission. Returns
 * the account so callers can record who acted.
 */
export async function requireStaffPermission(
  userId: string,
  permission: StaffPermission,
): Promise<AppUser> {
  const user = await getUserById(userId);
  if (!user || !accessFor(user)[permission]) {
    setResponseStatus(403);
    throw new AppError(FORBIDDEN_MESSAGE[permission], "forbidden");
  }
  return user;
}
