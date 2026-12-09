import {
  createFileRoute,
  Outlet,
  retainSearchParams,
  useRouterState,
} from "@tanstack/react-router";
import { z } from "zod";
import { StudyApp } from "@/components/study-app";
import { OSCE_DIFFICULTIES } from "@/features/osce/schema";
import { OsceTourProvider } from "@/features/osce/tour/osce-tour";
import { specialtySearch } from "@/lib/study-specialties";

export const Route = createFileRoute("/osce")({
  validateSearch: z.object({
    specialty: specialtySearch,
    difficulty: z.enum(OSCE_DIFFICULTIES).optional().catch(undefined),
  }),
  search: { middlewares: [retainSearchParams(["specialty", "difficulty"])] },
  component: OsceLayout,
});

// Below `lg` every OSCE screen past the hub (scenarios, station details, the
// station itself, debrief) draws its own app bar or live-station chrome in
// place of the site header. The hub keeps the normal shell. The feedback
// button stays out of the way on phones and tablets throughout.
function OsceLayout() {
  const focused = useRouterState({
    select: (state) => /^\/osce\/[^/]/.test(state.location.pathname),
  });
  return (
    <StudyApp view="osce" focused={focused} hideCompactFeedback>
      <OsceTourProvider>
        {focused ? (
          <div className="compact-focus">
            <Outlet />
          </div>
        ) : (
          <Outlet />
        )}
      </OsceTourProvider>
    </StudyApp>
  );
}
