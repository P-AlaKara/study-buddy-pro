// Server-only: issue, email and consume the account links (email
// verification, password reset) and send the related notices.
//
// The database functions in 20261213120000_email_verification_password_reset
// do the state changes, each in one locked transaction. This module builds
// tokens, applies the silent per-address send caps and delivers the emails.
// Nothing here throws because an email failed: callers must answer the same
// way whatever happened, and failures are logged.
import {
  RESET_LINK_TTL_MINUTES,
  RESET_PASSWORD_PATH,
  VERIFY_EMAIL_PATH,
  VERIFY_LINK_TTL_HOURS,
  type AccountRoleName,
} from "@/features/auth/auth-links";
import { dbError } from "@/lib/errors/app-error";
import { appLink, linkWithToken } from "@/server/email/config.server";
import { sendEmailQuietly } from "@/server/email/send.server";
import {
  accountExistsEmail,
  passwordChangedEmail,
  passwordResetEmail,
  verificationEmail,
} from "@/server/email/templates.server";
import { checkRateLimit } from "./rate-limit.server";
import { hashToken, newToken } from "./tokens.server";

interface AccountRef {
  id: string;
  email: string;
}

export interface LinkAccount {
  userId: string;
  email: string;
  role: AccountRoleName;
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as {
    rpc: (
      name: string,
      params: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: unknown }>;
  };
  const { data, error } = await db.rpc(fn, args);
  if (error) throw dbError(error);
  return (data ?? null) as T | null;
}

function toLinkAccount(row: Record<string, unknown> | null): LinkAccount | null {
  if (!row || typeof row["user_id"] !== "string" || typeof row["email"] !== "string") return null;
  return {
    userId: row["user_id"],
    email: row["email"],
    role: row["role"] === "coach" ? "coach" : "student",
  };
}

/**
 * Email a fresh verification link (replacing any earlier one). Does nothing
 * when the address is already verified, the account is disabled, or the
 * address hit its hourly cap. The cap is checked before a new link is made,
 * so a capped request never kills the link already in the inbox.
 */
export async function sendVerificationLink(
  user: AccountRef,
  bindingHash: string | null,
): Promise<void> {
  if (!(await checkRateLimit("verificationEmail", { email: user.email }))) return;
  const token = newToken();
  const to = await rpc<string>("issue_auth_token", {
    p_user_id: user.id,
    p_purpose: "email_verification",
    p_token_hash: hashToken(token),
    p_ttl_seconds: VERIFY_LINK_TTL_HOURS * 3600,
    p_binding_hash: bindingHash,
  });
  if (!to) return;
  await sendEmailQuietly(
    verificationEmail({ to, url: linkWithToken(VERIFY_EMAIL_PATH, token) }),
    "Auth: send verification email",
  );
}

/** Email a fresh password-reset link (replacing any earlier one). */
export async function sendPasswordResetLink(user: AccountRef): Promise<void> {
  const token = newToken();
  const to = await rpc<string>("issue_auth_token", {
    p_user_id: user.id,
    p_purpose: "password_reset",
    p_token_hash: hashToken(token),
    p_ttl_seconds: RESET_LINK_TTL_MINUTES * 60,
    p_binding_hash: null,
  });
  if (!to) return;
  await sendEmailQuietly(
    passwordResetEmail({ to, url: linkWithToken(RESET_PASSWORD_PATH, token) }),
    "Auth: send password reset email",
  );
}

/**
 * Someone tried to sign up with an address that already has an account. Tell
 * the owner instead of telling the requester. Contains no link that changes
 * anything: never a verification link for the existing account, which could
 * hand a pre-registered account to whoever registered it.
 */
export async function sendAccountExistsNotice(user: {
  email: string;
  verified: boolean;
}): Promise<void> {
  if (!(await checkRateLimit("accountExistsEmail", { email: user.email }))) return;
  await sendEmailQuietly(
    accountExistsEmail({
      to: user.email,
      verified: user.verified,
      signInUrl: appLink("/login"),
      resetUrl: appLink("/forgot-password"),
    }),
    "Auth: send account exists notice",
  );
}

export async function sendPasswordChangedNotice(email: string): Promise<void> {
  await sendEmailQuietly(
    passwordChangedEmail({ to: email, resetUrl: appLink("/forgot-password") }),
    "Auth: send password changed notice",
  );
}

export interface VerifiedEmail extends LinkAccount {
  bindingHash: string | null;
}

/** Use a verification link. Null when it is unknown, used, expired or stale. */
export async function consumeEmailVerification(token: string): Promise<VerifiedEmail | null> {
  const row = await rpc<Record<string, unknown>>("consume_email_verification", {
    p_token_hash: hashToken(token),
  });
  const account = toLinkAccount(row);
  if (!account) return null;
  const binding = row?.["binding_hash"];
  return { ...account, bindingHash: typeof binding === "string" ? binding : null };
}

/** Is this reset link usable? Returns the address it was sent to. Changes nothing. */
export async function peekPasswordReset(token: string): Promise<{ email: string } | null> {
  const row = await rpc<Record<string, unknown>>("peek_password_reset", {
    p_token_hash: hashToken(token),
  });
  return row && typeof row["email"] === "string" ? { email: row["email"] } : null;
}

/**
 * Use a reset link: set the password, verify the email, revoke every
 * session and every other link (one transaction). Null when unusable.
 */
export async function consumePasswordReset(
  token: string,
  passwordHash: string,
): Promise<LinkAccount | null> {
  const row = await rpc<Record<string, unknown>>("consume_password_reset", {
    p_token_hash: hashToken(token),
    p_password_hash: passwordHash,
  });
  return toLinkAccount(row);
}
