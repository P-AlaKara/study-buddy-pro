import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/features/auth/auth-context";
import { loadPathwayProgress, savePathwayProgress } from "./progress.functions";
import type { PathwayProgress } from "./model";
import { ProgressStore } from "./store";
import { reportBackgroundError } from "@/lib/notify";
import { announceReward } from "@/features/gamification/announce";

let store: ProgressStore | null = null;

/** One store per page session, shared by every Anatomy Lab screen. */
export function getProgressStore(): ProgressStore {
  if (!store)
    store = new ProgressStore({
      load: () => loadPathwayProgress() as Promise<{ pathways: Record<string, PathwayProgress> }>,
      save: async (pathwayId, progress) => {
        const result = await savePathwayProgress({ data: { pathwayId, progress } });
        // A save that completes a module carries its XP.
        announceReward(result.reward);
        return { progress: result.progress as PathwayProgress };
      },
      // The store shows its own "saved on this device" status; this logs why
      // and surfaces a session expiry.
      onError: (operation, error) =>
        reportBackgroundError(error, `Anatomy pathways: ${operation} progress`),
    });
  return store;
}

export function useProgress() {
  const s = getProgressStore();
  const { user, isLoading } = useAuth();
  useEffect(() => {
    if (!isLoading) void s.open(user?.id ?? null);
  }, [s, user?.id, isLoading]);
  const snap = useSyncExternalStore(s.subscribe, s.getSnapshot, s.getSnapshot);
  return { ...snap, store: s };
}
