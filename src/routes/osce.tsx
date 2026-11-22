import { createFileRoute, Outlet } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";
import { OsceTourProvider } from "@/features/osce/tour/osce-tour";

export const Route = createFileRoute("/osce")({
  component: () => (
    <StudyApp view="osce">
      <OsceTourProvider>
        <Outlet />
      </OsceTourProvider>
    </StudyApp>
  ),
});
