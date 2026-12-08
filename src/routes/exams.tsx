import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";

export const Route = createFileRoute("/exams")({
  component: ExamsLayout,
});

// Uploading, generating, taking and reviewing an exam are a focused flow: on
// phones and tablets the site header gives way to the page's own app bar.
// The exam list (/exams) keeps the normal shell.
function ExamsLayout() {
  const focused = useRouterState({
    select: (state) => /^\/exams\/[^/]/.test(state.location.pathname),
  });
  return (
    <StudyApp view="exams" focused={focused}>
      {focused ? (
        <div className="exam-focus">
          <Outlet />
        </div>
      ) : (
        <Outlet />
      )}
    </StudyApp>
  );
}
