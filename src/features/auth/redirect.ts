// Post-sign-in return path. Only same-origin, absolute paths are accepted so
// `/login?redirect=` can never send someone to another site.

// Never return to an account page after signing in.
const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email"];
export function safeRedirectPath(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 512) return undefined;
  // Raw or percent-encoded control characters (CR/LF, NUL, tab…) and
  // whitespace are refused.
  const hasControl = [...value].some((char) => {
    const code = char.charCodeAt(0);
    return code <= 0x20 || code === 0x7f;
  });
  if (hasControl || /%(0[0-9a-f]|1[0-9a-f]|7f)/i.test(value)) return undefined;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return undefined;
  if (/^\/[a-z][a-z0-9+.-]*:/i.test(value)) return undefined;
  if (AUTH_PAGES.some((page) => value.startsWith(page))) return undefined;
  return value;
}
