// The only thing the Anatomy Lab stores: whether the first-run tour has been seen.
// No visits, time on task, mastery or other learning progress is recorded.
const STORAGE_KEY = "medley-anatomy-tour-done";

export function hasSeenTour() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markTourSeen() {
  try {
    window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    /* private mode: the tour simply shows again next time */
  }
}
