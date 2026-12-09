/* eslint-disable @typescript-eslint/no-explicit-any */
// Server functions for /manage/coaches: list every coach for review, and
// approve or suspend one. Every call re-checks, on the server, that the
// signed-in account is on the COACH_ADMIN_EMAILS allowlist. The rules for
// status changes live in the database (set_coach_status), which also records
// each decision in coach_status_events.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/features/auth/middleware";
import { AppError, dbError } from "@/lib/errors/app-error";
import {
  COACH_DECISIONS,
  COACH_STATUSES,
  parseCoachStatus,
  type CoachStatus,
} from "./coach-status";

/** A coach as an admin sees them: the full profile, activity and the latest decision. */
export interface ManagedCoach {
  id: string;
  name: string;
  email: string;
  headline: string;
  bio: string;
  qualifications: string;
  expertise: string[];
  availability: string;
  status: CoachStatus;
  createdAt: string;
  /** When the status last changed (sign-up time for a coach still pending). */
  statusChangedAt: string;
  /** Email of the admin who made the latest decision; null if none yet. */
  statusChangedBy: string | null;
  /** The internal note left with the latest decision. */
  statusNote: string;
  classes: number;
  openClasses: number;
  students: number;
  reviews: number;
  rating: number;
}

export interface CoachStatusChange {
  status: CoachStatus;
  statusChangedAt: string;
  statusChangedBy: string | null;
  statusNote: string;
}

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function requireCoachAdmin(userId: string) {
  const { requireStaffPermission } = await import("@/server/auth/staff-access.server");
  return requireStaffPermission(userId, "manageCoaches");
}

function toManagedCoach(row: any): ManagedCoach {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    headline: row.headline ?? "",
    bio: row.bio ?? "",
    qualifications: row.qualifications ?? "",
    expertise: row.expertise ?? [],
    availability: row.availability ?? "",
    status: parseCoachStatus(row.status),
    createdAt: row.created_at,
    statusChangedAt: row.status_changed_at,
    statusChangedBy: row.status_changed_by ?? null,
    statusNote: row.status_note ?? "",
    classes: Number(row.classes ?? 0),
    openClasses: Number(row.open_classes ?? 0),
    students: Number(row.students ?? 0),
    reviews: Number(row.reviews ?? 0),
    rating: Number(row.rating ?? 0),
  };
}

export const listManagedCoaches = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<ManagedCoach[]> => {
    await requireCoachAdmin(context.userId);
    const db = await adminDb();
    const { data, error } = await db.rpc("coach_admin_overview");
    if (error) throw dbError(error, "We couldn't load the coaches.");
    return ((data ?? []) as any[]).map(toManagedCoach);
  });

const setStatusInput = z.object({
  coachId: z.string().uuid(),
  /** The status the admin was looking at; a stale one is refused as a conflict. */
  expectedStatus: z.enum(COACH_STATUSES),
  status: z.enum(COACH_DECISIONS),
  note: z.string().trim().max(500).optional(),
});

export const setCoachStatus = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input) => setStatusInput.parse(input))
  .handler(async ({ data, context }): Promise<CoachStatusChange> => {
    const admin = await requireCoachAdmin(context.userId);
    const db = await adminDb();
    const { data: result, error } = await db.rpc("set_coach_status", {
      p_coach_id: data.coachId,
      p_expected_status: data.expectedStatus,
      p_status: data.status,
      p_actor_user_id: admin.id,
      p_note: data.note ?? "",
    });
    if (error) {
      const message = String(error.message ?? "");
      if (message.includes("coach_not_found")) {
        throw new AppError("This coach no longer exists.", "not_found");
      }
      if (message.includes("coach_status_conflict")) {
        throw new AppError(
          "Another admin changed this coach's status while you were looking. Check the updated list and try again.",
          "conflict",
        );
      }
      if (message.includes("coach_status_self")) {
        throw new AppError("You can't approve or suspend your own coach profile.", "forbidden");
      }
      if (message.includes("coach_status_invalid")) {
        throw new AppError("This coach is already in that state.", "validation");
      }
      throw dbError(error, "We couldn't update this coach.");
    }
    return {
      status: parseCoachStatus(result?.status),
      statusChangedAt: result?.status_changed_at,
      statusChangedBy: result?.status_changed_by ?? null,
      statusNote: result?.status_note ?? "",
    };
  });
