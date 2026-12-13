import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/features/auth/middleware";
import { AppError } from "@/lib/errors/app-error";
import { emailSchema, newPasswordSchema } from "./auth-links";

// Minimal signup surface (data minimization): email + password only, with an
// optional display name. The account role (student or coach) is chosen at
// registration; every other profile field is deferred to the Profile page.
const signInSchema = z.object({
  email: emailSchema,
  // Not newPasswordSchema: signing in must accept any password the account
  // was created with, even if the rules for new passwords tighten later.
  password: z.string().min(1, "Enter your password.").max(200, "Password is too long."),
});

const signUpSchema = z.object({
  email: emailSchema,
  password: newPasswordSchema,
  displayName: z.string().trim().min(2).max(100).optional(),
  role: z.enum(["student", "coach"]).default("student"),
});

export type AccountRole = "student" | "coach";

export interface CurrentUserPayload {
  id: string;
  email: string;
  profileId: string;
  role: AccountRole;
}

/** The account can't be used until its owner opens the link we just emailed. */
export interface VerificationPending {
  status: "verify_email";
  email: string;
}

export type SignInResult = { status: "signed_in"; user: CurrentUserPayload } | VerificationPending;

// Sign-up answers no sooner than this, whether or not the email already had
// an account (see timing.server.ts). Above the new-account path's usual time:
// breach check + hash + two inserts + link + Resend call.
const SIGN_UP_MIN_MS = 1800;

// A well-formed Argon2id hash with the production parameters that no password
// matches. Verified when the email has no account, so a miss costs the same
// full Argon2 run as a wrong password (measured: ~100 ms for both).
const DUMMY_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$0000000000000000000000000000000000000000000";

function displayNameFrom(email: string, provided?: string): string {
  if (provided && provided.trim().length >= 2) return provided.trim();
  const local =
    email
      .split("@")[0]
      ?.replace(/[._-]+/g, " ")
      .trim() || "Student";
  const name = local.length >= 2 ? local : "Student";
  return name.slice(0, 100);
}

/**
 * Create an account, or not: the answer is the same either way so sign-up
 * can't be used to find out who has an account. A new account gets a
 * verification link; an existing one gets an "you already have an account"
 * notice. Nobody is signed in until the email is confirmed.
 */
export const signUp = createServerFn({ method: "POST" })
  .validator((input: unknown) => signUpSchema.parse(input))
  .handler(async ({ data }): Promise<VerificationPending> => {
    const { assertEmailConfigured } = await import("@/server/email/config.server");
    const { enforceRateLimit } = await import("@/server/auth/rate-limit.server");
    const { requestIpBucket } = await import("@/server/auth/request-ip.server");
    const { assertNewPasswordAllowed } = await import("@/server/auth/password-rules.server");
    const { withMinimumDuration } = await import("@/server/auth/timing.server");
    const { hashPassword } = await import("@/server/auth/password.server");
    const { createUserWithProfile, findUserByEmail, normalizeEmail, EmailAlreadyRegisteredError } =
      await import("@/server/auth/users.server");
    const { bindThisBrowser } = await import("@/server/auth/browser-binding.server");
    const { sendVerificationLink, sendAccountExistsNotice } =
      await import("@/server/auth/account-links.server");

    const email = normalizeEmail(data.email);
    assertEmailConfigured();
    await enforceRateLimit("signUp", { ip: await requestIpBucket(), email });
    // Password problems are about the password, not the account: safe to
    // report before anything else.
    await assertNewPasswordAllowed(data.password, email);

    return withMinimumDuration(SIGN_UP_MIN_MS, async () => {
      // Hash on both paths so they cost the same.
      const passwordHash = await hashPassword(data.password);
      // Set on both paths so the responses carry the same cookies.
      const bindingHash = bindThisBrowser();

      const existing = await findUserByEmail(email);
      if (existing) {
        if (existing.status === "active") {
          await sendAccountExistsNotice({
            email: existing.email,
            verified: !!existing.email_verified_at,
          });
        }
        return { status: "verify_email", email };
      }

      try {
        const { userId } = await createUserWithProfile({
          email,
          passwordHash,
          displayName: displayNameFrom(email, data.displayName),
          role: data.role,
        });
        await sendVerificationLink({ id: userId, email }, bindingHash);
      } catch (error) {
        // Lost a race with a simultaneous sign-up for the same address.
        if (!(error instanceof EmailAlreadyRegisteredError)) throw error;
      }
      return { status: "verify_email", email };
    });
  });

export const signIn = createServerFn({ method: "POST" })
  .validator((input: unknown) => signInSchema.parse(input))
  .handler(async ({ data }): Promise<SignInResult> => {
    const { verifyPassword } = await import("@/server/auth/password.server");
    const { findUserByEmail, getProfileIdForUser, normalizeEmail } =
      await import("@/server/auth/users.server");
    const { startSession } = await import("@/server/auth/session.server");
    const { enforceRateLimit } = await import("@/server/auth/rate-limit.server");
    const { requestIpBucket } = await import("@/server/auth/request-ip.server");

    const email = normalizeEmail(data.email);
    await enforceRateLimit("signIn", { ip: await requestIpBucket(), email });

    const user = await findUserByEmail(email);
    // Verify against the stored hash when present; otherwise run a dummy verify
    // so response timing does not reveal whether the email exists.
    const ok = user
      ? await verifyPassword(user.password_hash, data.password)
      : await verifyPassword(DUMMY_HASH, data.password);

    if (!user || !ok) {
      throw new AppError("Incorrect email or password.", "validation", { status: 401 });
    }
    // Past this point the caller has proven they know the password, so the
    // account's state can be told to them.
    if (user.status !== "active") {
      throw new AppError("This account has been disabled.", "forbidden");
    }

    if (!user.email_verified_at) {
      const { assertEmailConfigured } = await import("@/server/email/config.server");
      const { bindThisBrowser } = await import("@/server/auth/browser-binding.server");
      const { sendVerificationLink } = await import("@/server/auth/account-links.server");
      assertEmailConfigured();
      await sendVerificationLink(user, bindThisBrowser());
      return { status: "verify_email", email: user.email };
    }

    const profileId = await getProfileIdForUser(user.id, user.role);
    if (!profileId)
      throw new AppError("Your account has no profile. Contact support.", "not_found");

    await startSession({ userId: user.id, profileId, role: user.role });
    return {
      status: "signed_in",
      user: { id: user.id, email: user.email, profileId, role: user.role },
    };
  });

export const signOut = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ ok: true }> => {
    const { endSession } = await import("@/server/auth/session.server");
    await endSession();
    return { ok: true };
  },
);

export const getCurrentUser = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<CurrentUserPayload> => {
    const { getUserById } = await import("@/server/auth/users.server");
    const user = await getUserById(context.userId);
    if (!user) throw new AppError("Account not found.", "unauthenticated");
    return { id: user.id, email: user.email, profileId: context.profileId, role: user.role };
  });

// Anonymous-safe session probe for route guards: returns null instead of a 401
// when there is no valid session.
export const getSession = createServerFn({ method: "GET" }).handler(
  async (): Promise<CurrentUserPayload | null> => {
    const { loadSession } = await import("@/server/auth/session.server");
    const { getUserById } = await import("@/server/auth/users.server");
    const session = await loadSession();
    if (!session) return null;
    const user = await getUserById(session.userId);
    if (!user) return null;
    return { id: user.id, email: user.email, profileId: session.profileId, role: session.role };
  },
);
