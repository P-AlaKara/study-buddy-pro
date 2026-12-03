/**
 * The app was renamed from "Medley" to "Jua" (December 2026), and every browser-storage key
 * moved with it ("medley-osce-progress-v2" → "jua-osce-progress-v2",
 * "medley.case-encounter.v1:…" → "jua.case-encounter.v1:…", …). This copies anything a
 * returning browser still holds under the old prefix to the new key, so saved progress, notes,
 * tours and preferences survive the rename. A key already written under the new name wins.
 *
 * Runs once per page load on the client, before any component reads storage; after the first
 * run there is nothing left to move. Safe to delete once old sessions have aged out.
 */
const LEGACY_KEY = /^medley(?=[-.])/;

export function migrateLegacyStorageKeys(): void {
  if (typeof window === "undefined") return;
  for (const area of ["localStorage", "sessionStorage"] as const) {
    try {
      const storage = window[area];
      const legacy: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && LEGACY_KEY.test(key)) legacy.push(key);
      }
      for (const key of legacy) {
        const value = storage.getItem(key);
        const renamed = key.replace(LEGACY_KEY, "jua");
        if (value !== null && storage.getItem(renamed) === null) storage.setItem(renamed, value);
        storage.removeItem(key);
      }
    } catch {
      // Storage disabled or full: nothing to migrate, and the app already copes without it.
    }
  }
}
