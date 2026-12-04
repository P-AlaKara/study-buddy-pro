import { createFileRoute, Outlet, retainSearchParams } from "@tanstack/react-router";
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
  component: () => (
    <StudyApp view="osce">
      <OsceTourProvider>
        <Outlet />
      </OsceTourProvider>
    </StudyApp>
  ),
});
