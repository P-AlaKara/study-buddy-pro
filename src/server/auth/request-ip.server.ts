// Server-only: the caller's network address, reduced to the unit a single
// client controls, for rate limiting.
//
// On Vercel the platform sets x-vercel-forwarded-for / x-real-ip /
// x-forwarded-for itself and overwrites any value the client sent, so they
// can be trusted there. (Behind another proxy, revisit this: a client could
// then rotate a spoofed header to dodge the per-IP limits. The per-email
// limits still hold.)

/**
 * Normalise an address into a rate-limit bucket. IPv4 (including the
 * IPv4-mapped IPv6 form) stays as is; IPv6 is cut to its /64, because one
 * subscriber usually gets a whole /64 and could otherwise rotate through it.
 */
export function ipBucket(raw: string | null | undefined): string {
  const value = (raw ?? "").trim().toLowerCase();
  if (!value) return "unknown";

  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(value);
  if (mapped) return mapped[1]!;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) return value;

  const groups = expandIpv6(value.split("%")[0]!);
  if (!groups) return "unknown";
  return `${groups.slice(0, 4).join(":")}::/64`;
}

function expandIpv6(value: string): string[] | null {
  if (!/^[0-9a-f:]+$/.test(value) || value.split("::").length > 2) return null;
  const [head, tail] = value.split("::") as [string, string | undefined];
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const missing = 8 - left.length - right.length;
  if (tail === undefined ? missing !== 0 : missing < 1) return null;
  const groups = [...left, ...Array<string>(tail === undefined ? 0 : missing).fill("0"), ...right];
  if (groups.length !== 8 || groups.some((g) => g.length < 1 || g.length > 4)) return null;
  return groups.map((g) => g.replace(/^0+(?=.)/, ""));
}

/** The current request's client bucket. Call only inside a request. */
export async function requestIpBucket(): Promise<string> {
  const { getRequestHeader, getRequestIP } = await import("@tanstack/react-start/server");
  const forwarded =
    getRequestHeader("x-vercel-forwarded-for") ??
    getRequestHeader("x-real-ip") ??
    getRequestHeader("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  let socket: string | undefined;
  try {
    socket = getRequestIP();
  } catch {
    socket = undefined;
  }
  return ipBucket(first || socket);
}
