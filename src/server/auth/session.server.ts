/* eslint-disable @typescript-eslint/no-explicit-any */
// Server-only session management: the auth_sessions table (for revocation) plus
// the httpOnly session cookie. The cookie carries an app-signed JWT; the row
// lets us revoke a session server-side (sign-out, sign-out-everywhere).
import { getCookie, setCookie, deleteCookie } from "@tanstack/react-start/server";
import { getAuthConfig } from "./config.server";
import { signSessionToken, verifySessionToken, type AccountRole } from "./jwt.server";
import { dbError } from "@/lib/errors/app-error";

export interface ActiveSession {
  userId: string;
  profileId: string;
  sessionId: string;
  role: AccountRole;
}

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as { from: (table: string) => any };
}

/** Create a session row and set the httpOnly session cookie. */
export async function startSession(input: {
  userId: string;
  profileId: string;
  role: AccountRole;
}): Promise<void> {
  const client = await db();
  const { sessionTtlSeconds } = getAuthConfig();
  const expiresAt = new Date(Date.now() + sessionTtlSeconds * 1000).toISOString();

  const { data, error } = await client
    .from("auth_sessions")
    .insert({ user_id: input.userId, expires_at: expiresAt })
    .select("id")
    .single();
  if (error) throw dbError(error);

  await writeSessionCookie({
    userId: input.userId,
    profileId: input.profileId,
    role: input.role,
    sessionId: data.id as string,
  });
}

async function writeSessionCookie(session: ActiveSession): Promise<void> {
  const { cookieName, sessionTtlSeconds, secureCookies } = getAuthConfig();
  const token = await signSessionToken(session);
  setCookie(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies,
    path: "/",
    maxAge: sessionTtlSeconds,
  });
}

/**
 * Read and validate the current session: verify the JWT, confirm the session
 * row is live and its account is active with a verified email. Returns null
 * for anonymous or invalid/revoked sessions, and for accounts that were
 * disabled or are unverified (sign-in never creates one for those, so this
 * is the backstop).
 */
export async function loadSession(): Promise<ActiveSession | null> {
  const { cookieName } = getAuthConfig();
  const token = getCookie(cookieName);
  if (!token) return null;

  const claims = await verifySessionToken(token);
  if (!claims) return null;

  const client = await db();
  const { data, error } = await client
    .from("auth_sessions")
    .select("id,user_id,expires_at,revoked_at,account:app_users!inner(status,email_verified_at)")
    .eq("id", claims.sessionId)
    .maybeSingle();
  if (error || !data) return null;
  if (data.revoked_at) return null;
  if (new Date(data.expires_at).getTime() <= Date.now()) return null;
  if (data.user_id !== claims.userId) return null;
  const account = data.account as { status?: string; email_verified_at?: string | null } | null;
  if (account?.status !== "active" || !account.email_verified_at) return null;

  const session: ActiveSession = {
    userId: claims.userId,
    profileId: claims.profileId,
    sessionId: claims.sessionId,
    role: claims.role,
  };
  const { renewAfterSeconds } = getAuthConfig();
  if (Date.now() / 1000 - claims.issuedAt >= renewAfterSeconds) {
    await renewSession(client, session);
  }
  return session;
}

/**
 * Sliding renewal: push the session row's expiry out to a full TTL, then
 * re-issue the cookie. Best effort: a failure never fails the request. The
 * decision is made from the cookie's own age, so if the cookie can't be
 * re-sent this time, the next request simply tries again. A session revoked
 * since it was loaded is left alone and gets no new cookie.
 */
async function renewSession(
  client: Awaited<ReturnType<typeof db>>,
  session: ActiveSession,
): Promise<void> {
  try {
    const { sessionTtlSeconds } = getAuthConfig();
    const expiresAt = new Date(Date.now() + sessionTtlSeconds * 1000).toISOString();
    const { data, error } = await client
      .from("auth_sessions")
      .update({ expires_at: expiresAt })
      .eq("id", session.sessionId)
      .is("revoked_at", null)
      .select("id");
    if (error) throw error;
    if (!Array.isArray(data) || data.length === 0) return;
    await writeSessionCookie(session);
  } catch (error) {
    const { logError } = await import("@/lib/errors/log");
    logError({ scope: "Auth: session renewal", error, level: "warn" });
  }
}

/** Revoke the current session (if any) and clear the cookie. */
export async function endSession(): Promise<void> {
  const { cookieName } = getAuthConfig();
  const token = getCookie(cookieName);
  if (token) {
    const claims = await verifySessionToken(token);
    if (claims) {
      const client = await db();
      await client
        .from("auth_sessions")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", claims.sessionId);
    }
  }
  deleteCookie(cookieName, { path: "/" });
}
