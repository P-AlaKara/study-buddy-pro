// Server-only: refuse passwords that are known from data breaches
// (NIST SP 800-63B), via the Pwned Passwords range API.
//
// k-anonymity: only the first 5 hex characters of the password's SHA-1 leave
// the server; the API answers with every breached suffix under that prefix
// and the match happens here. "Add-Padding" makes every response a similar
// size so the prefix can't be inferred from the traffic either.
//
// Fail-open: if the API is slow or down, the password is accepted and the
// failure logged. An outage must not stop people from signing up or resetting.
import { createHash } from "node:crypto";

const RANGE_URL = "https://api.pwnedpasswords.com/range/";
const TIMEOUT_MS = 2500;

/** True when `suffix` (35 upper-case hex chars) appears with a non-zero count. */
export function rangeContainsSuffix(body: string, suffix: string): boolean {
  const wanted = suffix.toUpperCase();
  for (const line of body.split("\n")) {
    const [hashSuffix, count] = line.trim().split(":");
    // Padding entries carry a count of 0.
    if (hashSuffix?.toUpperCase() === wanted && Number(count) > 0) return true;
  }
  return false;
}

/** true = breached, false = not found, null = couldn't check. */
export async function isPasswordBreached(password: string): Promise<boolean | null> {
  const sha1 = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  try {
    const response = await fetch(`${RANGE_URL}${prefix}`, {
      headers: { "Add-Padding": "true", "User-Agent": "jua-auth" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Pwned Passwords responded ${response.status}`);
    return rangeContainsSuffix(await response.text(), suffix);
  } catch (error) {
    const { logError } = await import("@/lib/errors/log");
    logError({ scope: "Auth: breached-password check", error, level: "warn" });
    return null;
  }
}
