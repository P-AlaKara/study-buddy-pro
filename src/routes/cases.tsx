import { createFileRoute, Outlet, retainSearchParams } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";
import { caseLibrarySearch } from "@/features/case-challenge/case-library-search";

export const Route = createFileRoute("/cases")({
  validateSearch: caseLibrarySearch,
  search: { middlewares: [retainSearchParams(["specialty", "level"])] },
  component: () => (
    <StudyApp view="cases">
      <Outlet />
    </StudyApp>
  ),
});
