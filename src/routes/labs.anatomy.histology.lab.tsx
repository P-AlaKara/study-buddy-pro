import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Loader2 } from "lucide-react";
import { ANATOMY_LAB_ENABLED } from "@/features/anatomy-lab/feature-flag";

// The microscope workspace loads only when it is opened.
const HistologyWorkspace = lazy(() => import("@/features/anatomy-lab/histology/ui/workspace"));

type Mode = "explore" | "activities" | "compare";
type CMode = "free" | "guided" | "independent";
export type LabSearch = {
  specimen?: string;
  topic?: string;
  mode?: Mode;
  activity?: string;
  cmp?: string;
  cmode?: CMode;
  a?: string;
  b?: string;
};

const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const id = (v: unknown) => (typeof v === "string" && ID.test(v) ? v : undefined);
const oneOf = <T extends string>(v: unknown, xs: readonly T[]) =>
  typeof v === "string" && (xs as readonly string[]).includes(v) ? (v as T) : undefined;

export const Route = createFileRoute("/labs/anatomy/histology/lab")({
  validateSearch: (s: Record<string, unknown>): LabSearch => {
    const out: LabSearch = {};
    const put = <K extends keyof LabSearch>(k: K, v: LabSearch[K] | undefined) => {
      if (v !== undefined) out[k] = v;
    };
    put("specimen", id(s["specimen"]));
    put("topic", id(s["topic"]));
    put("mode", oneOf(s["mode"], ["explore", "activities", "compare"] as const));
    put("activity", id(s["activity"]));
    put("cmp", id(s["cmp"]));
    put("cmode", oneOf(s["cmode"], ["free", "guided", "independent"] as const));
    put("a", id(s["a"]));
    put("b", id(s["b"]));
    return out;
  },
  beforeLoad: () => {
    if (!ANATOMY_LAB_ENABLED) throw notFound();
  },
  head: () => ({ meta: [{ title: "Microscope · Histology Lab | Medley" }] }),
  component: LabPage,
});

function LabPage() {
  const s = Route.useSearch();
  const navigate = useNavigate();
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 flex items-center justify-center bg-background">
          <div className="flex items-center gap-3 text-sm font-extrabold text-muted-foreground">
            <Loader2 size={20} className="animate-spin text-primary" />
            Loading the microscope…
          </div>
        </div>
      }
    >
      <HistologyWorkspace
        {...(s.specimen ? { specimenId: s.specimen } : {})}
        {...(s.topic ? { topicId: s.topic } : {})}
        {...(s.mode ? { mode: s.mode } : {})}
        {...(s.activity ? { activityId: s.activity } : {})}
        {...(s.cmp ? { compareId: s.cmp } : {})}
        {...(s.cmode ? { compareMode: s.cmode } : {})}
        {...(s.a ? { compareA: s.a } : {})}
        {...(s.b ? { compareB: s.b } : {})}
        exitTo={
          s.topic
            ? { label: "topic", to: "/labs/anatomy/histology/topics/$topicId", topicId: s.topic }
            : { label: "Histology Lab", to: "/labs/anatomy/histology" }
        }
        onLocation={(loc) =>
          void navigate({ to: "/labs/anatomy/histology/lab", search: loc, replace: true })
        }
      />
    </Suspense>
  );
}
