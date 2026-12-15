/* eslint-disable @typescript-eslint/no-explicit-any */
import { createServerFn } from "@tanstack/react-start";
import { optionalAuth } from "@/features/auth/middleware";
import { dbError } from "@/lib/errors/app-error";
import { issueReportSchema } from "./issues";

// Same model as feedback: the session is optional, and when present the report
// is linked to the signed-in account (app_users.id, for students and coaches
// alike). The status is never taken from the client; it starts 'open'.
export const submitIssue = createServerFn({ method: "POST" })
  .middleware([optionalAuth])
  .validator((input: unknown) => issueReportSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { enforceRateLimit } = await import("@/server/auth/rate-limit.server");
    const { requestIpBucket } = await import("@/server/auth/request-ip.server");
    const ip = await requestIpBucket();
    await enforceRateLimit("issueReport", context.userId ? { ip, user: context.userId } : { ip });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).from("issues").insert({
      user_id: context.userId ?? null,
      category: data.category,
      description: data.description,
      page_url: data.page_url || null,
    });
    if (error) throw dbError(error);
  });
