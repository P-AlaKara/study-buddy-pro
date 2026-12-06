/* eslint-disable @typescript-eslint/no-explicit-any */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/features/auth/middleware";
import { AppError, dbError } from "@/lib/errors/app-error";

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/**
 * Store the student's timezone (an IANA name such as "Africa/Kigali"), which
 * decides which calendar day a completion counts for. Only an unset timezone
 * is filled, so the calendar streaks are counted in stays the same; the
 * database checks the name and uses UTC until one is stored.
 */
export const setMyTimezone = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        timezone: z
          .string()
          .min(1)
          .max(64)
          .regex(/^[A-Za-z0-9_+\-/]+$/),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ timezone: string | null }> => {
    if (context.role !== "student" || !context.profileId) return { timezone: null };
    const db = await adminDb();
    const { data: timezone, error } = await db.rpc("gamification_set_timezone", {
      p_student: context.profileId,
      p_timezone: data.timezone,
    });
    if (error?.code === "22023")
      throw new AppError("That timezone isn't recognised.", "validation");
    if (error) throw dbError(error, "We couldn't save your timezone.");
    return { timezone: typeof timezone === "string" ? timezone : null };
  });
