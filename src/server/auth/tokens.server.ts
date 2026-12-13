// Server-only: single-use tokens for emailed links (email verification,
// password reset) and the browser-binding cookie value.
//
// A token is 32 random bytes (256 bits), base64url-encoded: 43 characters.
// Only its SHA-256 hash is stored. A fast hash is right here: the input is
// uniformly random, so there is nothing to brute-force or look up, and a
// database leak yields no usable link.
//
// Dependency-free apart from node:crypto so the test script can load it.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { AUTH_TOKEN_PATTERN } from "../../features/auth/auth-links";

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function isWellFormedToken(value: unknown): value is string {
  return typeof value === "string" && AUTH_TOKEN_PATTERN.test(value);
}

/** Lowercase hex SHA-256 of the token (64 characters). */
export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Constant-time comparison of two hex hashes. */
export function hashesEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
