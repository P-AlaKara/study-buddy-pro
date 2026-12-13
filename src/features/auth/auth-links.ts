// Isomorphic constants for the emailed account links and the password rules,
// shared by the server functions, the pages and the tests. No imports beyond
// zod, so the browser bundle and the test scripts can both load it.
import { z } from "zod";

export type AccountRoleName = "student" | "coach";

/** 32 random bytes, base64url: exactly 43 URL-safe characters. */
export const AUTH_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const VERIFY_LINK_TTL_HOURS = 24;
export const RESET_LINK_TTL_MINUTES = 30;

/** Pages the emails link to. The token travels in the URL fragment. */
export const VERIFY_EMAIL_PATH = "/verify-email";
export const RESET_PASSWORD_PATH = "/reset-password";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 200;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address.")
  .max(254, "That email address is too long.");

/** Rules for a password being set (sign-up, reset), not for signing in. */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, "Password is too long.");

export const authTokenSchema = z
  .string()
  .regex(AUTH_TOKEN_PATTERN, "This link is incomplete. Open it again from your email.");

/**
 * Read the token from a link's fragment (`#token=…`). The fragment never
 * reaches the server or a Referer header; the page strips it after reading.
 */
export function tokenFromHash(hash: string): string | null {
  const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  const token = params.get("token");
  return token && AUTH_TOKEN_PATTERN.test(token) ? token : null;
}
