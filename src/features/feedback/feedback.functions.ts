/* eslint-disable @typescript-eslint/no-explicit-any */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { optionalAuth } from "@/features/auth/middleware";
import { AppError, dbError } from "@/lib/errors/app-error";

const feedbackSchema = z.object({
  sentiment: z.string().max(40).nullable().optional(),
  source: z.string().max(40).nullable().optional(),
  liked: z.string().max(4000).nullable().optional(),
  improve: z.string().max(4000).nullable().optional(),
  wanted: z.string().max(4000).nullable().optional(),
  page: z.string().max(300).nullable().optional(),
  user_agent: z.string().max(500).nullable().optional(),
});

// Feedback can be sent signed-out (e.g. from the login page), so the session is
// optional; when present the feedback is associated with the user's profile.
// Only students give feedback: feedback.student_id references students, and a
// coach's profile lives in coaches, so the UI hides it from coaches and this
// rejects it with a clear message instead of a foreign-key error.
export const submitFeedback = createServerFn({ method: "POST" })
  .middleware([optionalAuth])
  .validator((input: unknown) => feedbackSchema.parse(input))
  .handler(async ({ data, context }) => {
    if (context.role === "coach") {
      throw new AppError(
        "Feedback can only be sent from a student account. Sign in as a student to send it.",
        "forbidden",
      );
    }

    const { enforceRateLimit } = await import("@/server/auth/rate-limit.server");
    const { requestIpBucket } = await import("@/server/auth/request-ip.server");
    const ip = await requestIpBucket();
    await enforceRateLimit("feedback", context.userId ? { ip, user: context.userId } : { ip });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any)
      .from("feedback")
      .insert({ ...data, student_id: context.profileId ?? null });
    if (error) throw dbError(error);
  });
