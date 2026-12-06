// Single server-side gate for OSCE AI features. Guided practice never passes
// through here: it is free and works without any AI provider.
import { osceTextProvider } from "./text-model.server";
import { AppError } from "@/lib/errors/app-error";

/** Kill switches. Flip to false and redeploy to take a feature offline. */
export const OSCE_FREE_FORM_ENABLED = true;
export const OSCE_VOICE_ENABLED = true;

export type OsceAiFeature = "free_form" | "voice";

export interface OsceAiFeatureStatus {
  available: boolean;
  reason: string | null;
}

export interface OsceAiAvailability {
  free_form: OsceAiFeatureStatus;
  voice: OsceAiFeatureStatus;
}

/**
 * Entitlement policy. Every signed-in Jua account currently has AI practice,
 * subject to the per-session, hourly and daily limits enforced in the
 * database. Plug a paid-tier check in here — it is the only place that grants
 * access.
 */
function entitled(context: { userId: string; role?: string | null }): boolean {
  return Boolean(context.userId);
}

export function osceAiAvailability(context: {
  userId: string;
  role?: string | null;
}): OsceAiAvailability {
  const hasAccess = entitled(context);
  const textReady = OSCE_FREE_FORM_ENABLED && osceTextProvider() !== null;
  const voiceReady = OSCE_VOICE_ENABLED && Boolean(process.env["OPENAI_API_KEY"]);
  // Student-facing: describe availability, not the technology behind it.
  const denied = "This format isn't included in your account.";
  return {
    free_form: {
      available: hasAccess && textReady,
      reason: !hasAccess ? denied : textReady ? null : "Free-form is unavailable right now.",
    },
    voice: {
      available: hasAccess && voiceReady && textReady,
      reason: !hasAccess
        ? denied
        : voiceReady && textReady
          ? null
          : "Voice is unavailable right now.",
    },
  };
}

export function assertOsceAiAccess(
  context: { userId: string; role?: string | null },
  feature: OsceAiFeature,
): void {
  const status = osceAiAvailability(context)[feature];
  if (!status.available) {
    throw new AppError(
      status.reason ?? "This format is unavailable right now.",
      entitled(context) ? "unavailable" : "forbidden",
      { retryable: false },
    );
  }
}
