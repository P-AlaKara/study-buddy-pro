import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { StudyApp } from "@/components/study-app";

export const Route = createFileRoute("/flashcards")({
  component: FlashcardsLayout,
});

// Below `lg` a deck (overview, all cards) and a review session draw their own
// app bar in place of the site header. The deck library keeps the normal
// shell. The feedback button stays out of the way on phones and tablets.
function FlashcardsLayout() {
  const focused = useRouterState({
    select: (state) => /^\/flashcards\/[^/]/.test(state.location.pathname),
  });
  return (
    <StudyApp view="flashcards" focused={focused} hideCompactFeedback>
      {focused ? (
        <div className="compact-focus">
          <Outlet />
        </div>
      ) : (
        <Outlet />
      )}
    </StudyApp>
  );
}
