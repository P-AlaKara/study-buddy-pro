// OSCE tour persistence, per user. Whether the tour has been finished or
// skipped lives in localStorage (like the Case Challenge and anatomy tours, but
// keyed by account so a shared device still greets each student once). The
// step a tour in progress is on lives in sessionStorage so it survives page
// changes and reloads within the tab.
import type { OsceTourPage } from "./tour-steps.js";

const SEEN_PREFIX = "medley-osce-tour:";
const PROGRESS_PREFIX = "medley-osce-tour-progress:";

export interface OsceTourProgress {
  version: 1;
  active: boolean;
  /** The page whose steps are showing (or last showed). */
  page: OsceTourPage | null;
  index: number;
  /** Steps for `page` are done; the tour waits for the student to move on. */
  waiting: boolean;
  /** Show the welcome step before the page's steps. */
  welcome: boolean;
  /** Pages whose steps have been shown, so going back doesn't repeat them. */
  seen: OsceTourPage[];
}

export function hasSeenOsceTour(userKey: string): boolean {
  try {
    return window.localStorage.getItem(`${SEEN_PREFIX}${userKey}`) !== null;
  } catch {
    // Storage blocked (private mode etc.): don't start it on every visit.
    return true;
  }
}

export function markOsceTourSeen(userKey: string, how: "done" | "skipped"): void {
  try {
    window.localStorage.setItem(`${SEEN_PREFIX}${userKey}`, how);
  } catch {
    /* storage blocked: closing is enough */
  }
}

export function readOsceTourProgress(userKey: string): OsceTourProgress | null {
  try {
    const parsed = JSON.parse(
      window.sessionStorage.getItem(`${PROGRESS_PREFIX}${userKey}`) ?? "null",
    ) as OsceTourProgress | null;
    return parsed?.version === 1 && parsed.active ? parsed : null;
  } catch {
    return null;
  }
}

export function writeOsceTourProgress(userKey: string, progress: OsceTourProgress | null): void {
  try {
    if (progress?.active) {
      window.sessionStorage.setItem(`${PROGRESS_PREFIX}${userKey}`, JSON.stringify(progress));
    } else {
      window.sessionStorage.removeItem(`${PROGRESS_PREFIX}${userKey}`);
    }
  } catch {
    /* the tour still works for this page view */
  }
}
