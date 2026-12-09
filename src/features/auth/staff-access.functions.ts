import { createServerFn } from "@tanstack/react-start";
import { optionalAuth } from "@/features/auth/middleware";
import { logError } from "@/lib/errors/log";

/** Which staff areas the signed-in account may open. */
export interface StaffAccess {
  /** Case studio (/manage/cases): the CONTENT_CREATOR_EMAILS allowlist. */
  manageCases: boolean;
  /** Coach approval (/manage/coaches): the COACH_ADMIN_EMAILS allowlist. */
  manageCoaches: boolean;
}

export const NO_STAFF_ACCESS: StaffAccess = { manageCases: false, manageCoaches: false };

/**
 * Decides, on the server, which staff areas the current account may use. The
 * allowlists themselves never reach the browser. This only gates navigation
 * and route rendering: every staff operation re-checks its own permission.
 */
export const getStaffAccess = createServerFn({ method: "GET" })
  .middleware([optionalAuth])
  .handler(async ({ context }): Promise<StaffAccess> => {
    if (!context.userId) return NO_STAFF_ACCESS;
    const { staffAccessFor } = await import("@/server/auth/staff-access.server");
    return { ...(await staffAccessFor(context.userId)) };
  });

/**
 * For a staff route's `beforeLoad`: the account's access, or none if the check
 * fails (the page then shows its restricted notice rather than an error).
 */
export async function loadStaffAccess(scope: string): Promise<StaffAccess> {
  try {
    return await getStaffAccess();
  } catch (error) {
    logError({ scope, error });
    return NO_STAFF_ACCESS;
  }
}
