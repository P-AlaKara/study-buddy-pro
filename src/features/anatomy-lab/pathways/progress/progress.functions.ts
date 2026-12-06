/* eslint-disable @typescript-eslint/no-explicit-any */
// Guided pathway progress for signed-in accounts. Every read and write is scoped to the session's
// own account; the client never names a user. The server merges what it receives with what it
// already has (union of completions, explicit resets respected, newest resume position), so two
// devices saving at once can never erase each other's progress.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/features/auth/middleware";
import { findPathway } from "../content/catalogue";
import { mergePathway } from "./merge";
import { parsePathway } from "./migrate";
import type { PathwayProgress } from "./model";
import { AppError } from "@/lib/errors/app-error";

const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const MAX_BYTES = 60_000;

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export const loadPathwayProgress = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<{ pathways: Record<string, PathwayProgress> }> => {
    const db = await adminDb();
    const { data, error } = await db
      .from("anatomy_pathway_progress")
      .select("pathway_id,progress")
      .eq("user_id", context.userId);
    if (error) throw new AppError("Progress could not be loaded.", "unknown");
    const pathways: Record<string, PathwayProgress> = {};
    for (const row of data ?? []) {
      const p = parsePathway(row.pathway_id, row.progress);
      if (p) pathways[p.pathwayId] = p;
    }
    return { pathways };
  });

export const savePathwayProgress = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: unknown) =>
    z
      .object({ pathwayId: z.string().regex(ID), progress: z.unknown() })
      .refine(
        (v) => JSON.stringify(v.progress ?? null).length <= MAX_BYTES,
        "Progress is too large.",
      )
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<{ progress: PathwayProgress }> => {
    if (!findPathway(data.pathwayId)) throw new AppError("Unknown pathway.", "not_found");
    const incoming = parsePathway(data.pathwayId, data.progress);
    if (!incoming) throw new AppError("Invalid progress.", "validation");
    const db = await adminDb();
    const { data: row, error: readError } = await db
      .from("anatomy_pathway_progress")
      .select("progress")
      .eq("user_id", context.userId)
      .eq("pathway_id", data.pathwayId)
      .maybeSingle();
    if (readError) throw new AppError("Progress could not be saved.", "unknown");
    const existing = row ? parsePathway(data.pathwayId, row.progress) : null;
    const merged = existing ? mergePathway(existing, incoming) : incoming;
    const { error } = await db.from("anatomy_pathway_progress").upsert(
      {
        user_id: context.userId,
        pathway_id: data.pathwayId,
        content_version: merged.contentVersion.slice(0, 20) || "0",
        progress: merged,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,pathway_id" },
    );
    if (error) throw new AppError("Progress could not be saved.", "unknown");
    return { progress: merged };
  });
