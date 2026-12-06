// Suppresses repeats of the same notification inside a short window, so ten
// failed requests during an outage produce one toast, not ten.

export interface Deduper {
  /** True if a notification with this key should be shown now. */
  shouldShow(key: string, now?: number): boolean;
  reset(): void;
}

export function createDeduper(windowMs: number, maxKeys = 50): Deduper {
  const lastShown = new Map<string, number>();
  return {
    shouldShow(key, now = Date.now()) {
      const previous = lastShown.get(key);
      if (previous !== undefined && now - previous < windowMs) return false;
      lastShown.set(key, now);
      if (lastShown.size > maxKeys) {
        for (const [k, at] of lastShown) {
          if (now - at >= windowMs) lastShown.delete(k);
        }
        // Still too many (a burst of distinct keys): drop the oldest.
        while (lastShown.size > maxKeys) {
          const oldest = lastShown.keys().next().value;
          if (oldest === undefined) break;
          lastShown.delete(oldest);
        }
      }
      return true;
    },
    reset() {
      lastShown.clear();
    },
  };
}
