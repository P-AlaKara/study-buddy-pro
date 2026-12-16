// Server-only configuration for application-owned authentication.
// Never import this from client code: it reads secrets from the environment.

export interface AuthConfig {
  jwtSecret: Uint8Array;
  cookieName: string;
  /** Session lifetime in seconds, counted from the last renewal. */
  sessionTtlSeconds: number;
  /**
   * Sliding renewal: once the session cookie is this old, the next signed-in
   * request pushes the session's expiry out to a full TTL and re-issues the
   * cookie. Active users stay signed in; a session lapses only after a full
   * TTL with no visits. Renewing at most this often keeps it to roughly one
   * database write per user per day.
   */
  renewAfterSeconds: number;
  secureCookies: boolean;
}

let cached: AuthConfig | undefined;

export function getAuthConfig(): AuthConfig {
  if (cached) return cached;

  const secret = process.env["AUTH_JWT_SECRET"];
  if (!secret || secret.length < 32) {
    throw new Error(
      "Missing or weak AUTH_JWT_SECRET. Set a random value of at least 32 characters " +
        "(node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\").",
    );
  }

  const ttlDays = Number(process.env["AUTH_SESSION_TTL_DAYS"] ?? "30");
  const sessionTtlSeconds = Number.isFinite(ttlDays) && ttlDays > 0 ? ttlDays * 86400 : 30 * 86400;

  cached = {
    jwtSecret: new TextEncoder().encode(secret),
    cookieName: process.env["AUTH_SESSION_COOKIE"] || "jua_session",
    sessionTtlSeconds,
    renewAfterSeconds: Math.min(86400, Math.floor(sessionTtlSeconds / 2)),
    secureCookies: process.env["NODE_ENV"] === "production",
  };
  return cached;
}
