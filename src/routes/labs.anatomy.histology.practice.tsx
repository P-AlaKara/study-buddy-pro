import { createFileRoute, notFound } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Loader2 } from "lucide-react";
import { ANATOMY_LAB_ENABLED } from "@/features/anatomy-lab/feature-flag";

const HistologyPractice = lazy(() =>
  import("@/features/anatomy-lab/histology/ui/practice").then((m) => ({
    default: m.HistologyPractice,
  })),
);

type PracticeSearch = { topics?: string };

export const Route = createFileRoute("/labs/anatomy/histology/practice")({
  validateSearch: (s: Record<string, unknown>): PracticeSearch => {
    const t = s["topics"];
    return typeof t === "string" && /^[a-z0-9-]+(,[a-z0-9-]+){0,19}$/.test(t) ? { topics: t } : {};
  },
  beforeLoad: () => {
    if (!ANATOMY_LAB_ENABLED) throw notFound();
  },
  head: () => ({ meta: [{ title: "Practice · Histology Lab | Medley" }] }),
  component: PracticePage,
});

function PracticePage() {
  const { topics } = Route.useSearch();
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 flex items-center justify-center bg-background">
          <Loader2 size={20} className="animate-spin text-primary" />
        </div>
      }
    >
      <HistologyPractice initialTopics={topics ? topics.split(",") : []} />
    </Suspense>
  );
}
