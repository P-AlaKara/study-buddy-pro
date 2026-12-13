// Email verification and password reset: the server functions behind
// /verify-email, /forgot-password, /reset-password and the "resend link"
// buttons. All POST, so tokens travel in request bodies, never in URLs.
//
// Answers that could reveal whether an email has an account (resend, forgot
// password) are identical either way and take a fixed minimum time.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { AppError } from "@/lib/errors/app-error";
import { authTokenSchema, emailSchema, newPasswordSchema } from "./auth-links";
import type { CurrentUserPayload } from "./auth.functions";

const RESEND_MIN_MS = 1200;
const RESET_REQUEST_MIN_MS = 1200;

const INVALID_VERIFY_LINK = "This link has expired or has already been used.";
const INVALID_RESET_LINK =
  "This reset link has expired or has already been used. Ask for a new one.";

const emailInput = z.object({ email: emailSchema });
const tokenInput = z.object({ token: authTokenSchema });
const resetInput = z.object({ token: authTokenSchema, password: newPasswordSchema });

/** Send a new verification link to an unverified account, if there is one. */
export const resendVerificationEmail = createServerFn({ method: "POST" })
  .validator((input: unknown) => emailInput.parse(input))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { assertEmailConfigured } = await import("@/server/email/config.server");
    const { enforceRateLimit } = await import("@/server/auth/rate-limit.server");
    const { requestIpBucket } = await import("@/server/auth/request-ip.server");
    const { withMinimumDuration } = await import("@/server/auth/timing.server");
    const { findUserByEmail } = await import("@/server/auth/users.server");
    const { bindThisBrowser } = await import("@/server/auth/browser-binding.server");
    const { sendVerificationLink } = await import("@/server/auth/account-links.server");

    assertEmailConfigured();
    await enforceRateLimit("resendVerification", {
      ip: await requestIpBucket(),
      email: data.email,
    });

    return withMinimumDuration(RESEND_MIN_MS, async () => {
      const bindingHash = bindThisBrowser();
      const user = await findUserByEmail(data.email);
      if (user && user.status === "active" && !user.email_verified_at) {
        await sendVerificationLink(user, bindingHash);
      }
      return { ok: true } as const;
    });
  });

export interface VerifyEmailResult {
  /** True when this browser asked for the link: it is now signed in. */
  signedIn: boolean;
  email: string;
}

export const verifyEmail = createServerFn({ method: "POST" })
  .validator((input: unknown) => tokenInput.parse(input))
  .handler(async ({ data }): Promise<VerifyEmailResult> => {
    const { enforceRateLimit } = await import("@/server/auth/rate-limit.server");
    const { requestIpBucket } = await import("@/server/auth/request-ip.server");
    const { consumeEmailVerification } = await import("@/server/auth/account-links.server");
    const { boundBrowserHash, clearBrowserBinding } =
      await import("@/server/auth/browser-binding.server");
    const { hashesEqual } = await import("@/server/auth/tokens.server");
    const { getProfileIdForUser } = await import("@/server/auth/users.server");
    const { startSession } = await import("@/server/auth/session.server");

    await enforceRateLimit("useAuthLink", { ip: await requestIpBucket() });

    const verified = await consumeEmailVerification(data.token);
    if (!verified) throw new AppError(INVALID_VERIFY_LINK, "validation");

    const browser = boundBrowserHash();
    if (browser && verified.bindingHash && hashesEqual(browser, verified.bindingHash)) {
      const profileId = await getProfileIdForUser(verified.userId, verified.role);
      if (profileId) {
        await startSession({ userId: verified.userId, profileId, role: verified.role });
        clearBrowserBinding();
        return { signedIn: true, email: verified.email };
      }
    }
    return { signedIn: false, email: verified.email };
  });

/** Email a password-reset link if the address has an active account. */
export const requestPasswordReset = createServerFn({ method: "POST" })
  .validator((input: unknown) => emailInput.parse(input))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { assertEmailConfigured } = await import("@/server/email/config.server");
    const { enforceRateLimit } = await import("@/server/auth/rate-limit.server");
    const { requestIpBucket } = await import("@/server/auth/request-ip.server");
    const { withMinimumDuration } = await import("@/server/auth/timing.server");
    const { findUserByEmail } = await import("@/server/auth/users.server");
    const { sendPasswordResetLink } = await import("@/server/auth/account-links.server");

    assertEmailConfigured();
    await enforceRateLimit("requestPasswordReset", {
      ip: await requestIpBucket(),
      email: data.email,
    });

    return withMinimumDuration(RESET_REQUEST_MIN_MS, async () => {
      const user = await findUserByEmail(data.email);
      // Unverified accounts may reset too: the link proves the inbox, and the
      // reset verifies the email (the way out of a pre-registered account).
      if (user && user.status === "active") await sendPasswordResetLink(user);
      return { ok: true } as const;
    });
  });

export type ResetLinkStatus = { valid: true; email: string } | { valid: false };

/** Check a reset link before showing the form. Changes nothing. */
export const checkPasswordResetLink = createServerFn({ method: "POST" })
  .validator((input: unknown) => tokenInput.parse(input))
  .handler(async ({ data }): Promise<ResetLinkStatus> => {
    const { enforceRateLimit } = await import("@/server/auth/rate-limit.server");
    const { requestIpBucket } = await import("@/server/auth/request-ip.server");
    const { peekPasswordReset } = await import("@/server/auth/account-links.server");

    await enforceRateLimit("useAuthLink", { ip: await requestIpBucket() });
    const link = await peekPasswordReset(data.token);
    return link ? { valid: true, email: link.email } : { valid: false };
  });

export interface ResetPasswordResult {
  /** Null only if the account has no profile (shouldn't happen): sign in manually. */
  user: CurrentUserPayload | null;
}

/**
 * Set a new password from a reset link. Every existing session of the
 * account is revoked, then this browser gets a fresh one.
 */
export const resetPassword = createServerFn({ method: "POST" })
  .validator((input: unknown) => resetInput.parse(input))
  .handler(async ({ data }): Promise<ResetPasswordResult> => {
    const { enforceRateLimit } = await import("@/server/auth/rate-limit.server");
    const { requestIpBucket } = await import("@/server/auth/request-ip.server");
    const { peekPasswordReset, consumePasswordReset, sendPasswordChangedNotice } =
      await import("@/server/auth/account-links.server");
    const { assertNewPasswordAllowed } = await import("@/server/auth/password-rules.server");
    const { hashPassword } = await import("@/server/auth/password.server");
    const { clearBrowserBinding } = await import("@/server/auth/browser-binding.server");
    const { getProfileIdForUser } = await import("@/server/auth/users.server");
    const { startSession } = await import("@/server/auth/session.server");

    await enforceRateLimit("useAuthLink", { ip: await requestIpBucket() });

    // Check the link first so a dead link fails fast, before the breach
    // lookup and the hashing.
    const link = await peekPasswordReset(data.token);
    if (!link) throw new AppError(INVALID_RESET_LINK, "validation");
    await assertNewPasswordAllowed(data.password, link.email);

    const account = await consumePasswordReset(data.token, await hashPassword(data.password));
    if (!account) throw new AppError(INVALID_RESET_LINK, "validation");

    await sendPasswordChangedNotice(account.email);
    clearBrowserBinding();

    const profileId = await getProfileIdForUser(account.userId, account.role);
    if (!profileId) return { user: null };
    await startSession({ userId: account.userId, profileId, role: account.role });
    return {
      user: { id: account.userId, email: account.email, profileId, role: account.role },
    };
  });
