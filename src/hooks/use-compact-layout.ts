import { useSyncExternalStore } from "react";

/** Compact (phone / tablet) layout: below `lg`, matching the stylesheet's
 * `max-lg:` mobile rules. Server-rendered screens use CSS instead; this is for
 * screens that only render once their data has loaded in the browser (the
 * Exam Generator player, OSCE station stages), so there is no hydration
 * mismatch to worry about. */
const COMPACT_QUERY = "(max-width: 63.99rem)";
function subscribeCompact(onChange: () => void) {
  const query = window.matchMedia(COMPACT_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
export function useCompactLayout(): boolean {
  return useSyncExternalStore(
    subscribeCompact,
    () => window.matchMedia(COMPACT_QUERY).matches,
    () => false,
  );
}
