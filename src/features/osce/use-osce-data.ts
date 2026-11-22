import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/auth-context";
import { getOsceAiAvailability, listMyOsceAttempts } from "./osce-attempts.functions";
import { emptyOsceProgress, loadOsceProgress, type OsceProgress } from "./progress";

/** Which AI interaction formats this account can use right now. */
export function useOsceAiAvailability() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["osce", "ai-availability", user?.id ?? null],
    queryFn: () => getOsceAiAvailability(),
    enabled: !!user,
    staleTime: 60_000,
    retry: 1,
  });
}

/** Server-side attempt summaries (cross-device), keyed by station. */
export function useOsceAttemptSummaries() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["osce", "attempt-summaries", user?.id ?? null],
    queryFn: () => listMyOsceAttempts(),
    enabled: !!user,
    staleTime: 30_000,
    retry: 1,
  });
}

/** This device's progress cache (instant, works offline). */
export function useLocalOsceProgress(): OsceProgress {
  const [progress, setProgress] = useState<OsceProgress>(() => emptyOsceProgress());
  useEffect(() => setProgress(loadOsceProgress()), []);
  return progress;
}
