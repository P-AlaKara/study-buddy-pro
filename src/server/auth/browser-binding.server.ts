// Server-only: tie an email-verification link to the browser that asked for it.
//
// When someone signs up (or signs in before verifying), this browser gets a
// random httpOnly cookie and the link stores its hash. Opening the link in
// that same browser confirms the email AND signs in, so nobody has to type
// their password twice. Opening it anywhere else (another device, a mail
// scanner, someone the email was forwarded to) only confirms the email; that
// browser still has to sign in with the password.
import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";

import { VERIFY_LINK_TTL_HOURS } from "@/features/auth/auth-links";
import { getAuthConfig } from "./config.server";
import { hashToken, isWellFormedToken, newToken } from "./tokens.server";

const COOKIE = "jua_verify";

/** Set a fresh binding cookie; returns the hash to store with the link. */
export function bindThisBrowser(): string {
  const value = newToken();
  setCookie(COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: getAuthConfig().secureCookies,
    path: "/",
    maxAge: VERIFY_LINK_TTL_HOURS * 3600,
  });
  return hashToken(value);
}

/** Hash of this browser's binding cookie, if it has a well-formed one. */
export function boundBrowserHash(): string | null {
  const value = getCookie(COOKIE);
  return isWellFormedToken(value) ? hashToken(value) : null;
}

export function clearBrowserBinding(): void {
  deleteCookie(COOKIE, { path: "/" });
}
