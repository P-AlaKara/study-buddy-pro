// Server-only rate limiting, backed by the auth_rate_limit_hit() database
// function (fixed windows, atomic counters). Used by the public auth endpoints
// and by features that cost money per call (AI generation and grading).
//
// Each action has rules per client network (see request-ip.server.ts), per
// email address and/or per signed-in account. Per-IP limits are generous
// because campuses and mobile carriers put many people behind one address;
// per-email limits are what stop password guessing and inbox flooding; per-user
// limits cap what one account can spend. Bucket keys carry an HMAC of the IP,
// email or user id, never the raw value.
import { createHmac } from "node:crypto";

import { AppError, dbError } from "@/lib/errors/app-error";
import { getAuthConfig } from "./config.server";

type Scope = "ip" | "email" | "user";

interface Rule {
  scope: Scope;
  limit: number;
  windowSeconds: number;
}

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86400;

export const RATE_LIMITS = {
  signIn: [
    { scope: "ip", limit: 100, windowSeconds: 15 * MINUTE },
    { scope: "email", limit: 10, windowSeconds: 15 * MINUTE },
  ],
  signUp: [
    { scope: "ip", limit: 20, windowSeconds: HOUR },
    { scope: "email", limit: 5, windowSeconds: HOUR },
  ],
  resendVerification: [
    { scope: "ip", limit: 30, windowSeconds: HOUR },
    { scope: "email", limit: 5, windowSeconds: HOUR },
  ],
  requestPasswordReset: [
    { scope: "ip", limit: 30, windowSeconds: HOUR },
    { scope: "email", limit: 5, windowSeconds: HOUR },
  ],
  /** Opening or submitting an emailed link (verify, check reset, reset). */
  useAuthLink: [{ scope: "ip", limit: 60, windowSeconds: 15 * MINUTE }],
  // Silent caps on outgoing mail to one address, whatever triggered it. Never
  // reported to the caller, so they can't reveal whether an account exists.
  verificationEmail: [{ scope: "email", limit: 5, windowSeconds: HOUR }],
  accountExistsEmail: [{ scope: "email", limit: 2, windowSeconds: DAY }],

  // Exam Generator. One exam can be up to ~1M input tokens across many OpenAI
  // calls, so new exams and retries share one budget per account.
  examGenerate: [
    { scope: "user", limit: 4, windowSeconds: HOUR },
    { scope: "user", limit: 10, windowSeconds: DAY },
  ],
  // A graded answer is cached, so this only stops bursts (e.g. parallel calls
  // for the same answer before the first verdict is saved).
  examGrade: [{ scope: "user", limit: 60, windowSeconds: HOUR }],

  // Feedback can be sent signed out, so cap it per network and per account.
  feedback: [
    { scope: "ip", limit: 30, windowSeconds: HOUR },
    { scope: "user", limit: 10, windowSeconds: HOUR },
  ],
  // Issue reports work the same way as feedback, with their own budget.
  issueReport: [
    { scope: "ip", limit: 30, windowSeconds: HOUR },
    { scope: "user", limit: 10, windowSeconds: HOUR },
  ],
} as const satisfies Record<string, readonly Rule[]>;

export type RateLimitAction = keyof typeof RATE_LIMITS;

const MESSAGES: Partial<Record<RateLimitAction, string>> = {
  signIn: "Too many sign-in attempts. Wait 15 minutes and try again, or reset your password.",
  useAuthLink: "Too many attempts from this network. Wait 15 minutes and try again.",
  examGenerate: "You’ve reached the limit for creating exams. Please try again in a few hours.",
  examGrade: "You’ve graded a lot of answers in the last hour. Please try again later.",
  feedback: "Thanks! We’ve received a lot of feedback from you. Please try again later.",
  issueReport: "You’ve sent a lot of reports in the last hour. Please try again later.",
};
const DEFAULT_MESSAGE = "Too many requests. Wait a while and try again.";

export interface RateLimitSubject {
  ip?: string;
  email?: string;
  /** app_users.id of the signed-in account. */
  user?: string;
}

/** HMAC so the table never holds a raw email or IP address. */
export function bucketKey(action: string, scope: Scope, value: string): string {
  const secret = Buffer.from(getAuthConfig().jwtSecret);
  const digest = createHmac("sha256", secret)
    .update(`rate-limit\u0000${scope}\u0000${value}`)
    .digest("base64url");
  return `${action}:${scope}:${digest}`;
}

/**
 * Count one attempt against every rule of the action. Returns false when any
 * rule is over its limit. A rule whose subject wasn't supplied is skipped.
 */
export async function checkRateLimit(
  action: RateLimitAction,
  subject: RateLimitSubject,
): Promise<boolean> {
  const rules: readonly Rule[] = RATE_LIMITS[action];
  const applicable = rules.filter((rule) => subject[rule.scope]);
  if (applicable.length === 0) return true;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as {
    rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
  };

  const results = await Promise.all(
    applicable.map(async (rule) => {
      const { data, error } = await db.rpc("auth_rate_limit_hit", {
        p_bucket: bucketKey(action, rule.scope, subject[rule.scope]!),
        p_limit: rule.limit,
        p_window_seconds: rule.windowSeconds,
      });
      if (error) throw dbError(error);
      return data === true;
    }),
  );
  return results.every(Boolean);
}

/** Like checkRateLimit, but throws a rate_limited AppError when over. */
export async function enforceRateLimit(
  action: RateLimitAction,
  subject: RateLimitSubject,
): Promise<void> {
  if (await checkRateLimit(action, subject)) return;
  throw new AppError(MESSAGES[action] ?? DEFAULT_MESSAGE, "rate_limited", { retryable: false });
}
