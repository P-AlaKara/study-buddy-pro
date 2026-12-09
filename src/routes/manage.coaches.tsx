import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { RestrictedNotice } from "@/components/restricted-notice";
import { StudyApp } from "@/components/study-app";
import { loadStaffAccess } from "@/features/auth/staff-access.functions";
import { COACH_FILTERS, CoachAdminScreen } from "@/features/usmle/components/coach-admin-screen";

/**
 * Coach approval for admins. The root route already requires a signed-in
 * account; this guard additionally asks the server whether that account is on
 * the coach-admin allowlist (COACH_ADMIN_EMAILS). Everyone else sees a
 * restricted notice. The server functions behind the page check again.
 *
 * `status` keeps the selected tab (pending by default: the review queue).
 */
const search = z.object({
  status: z.enum(COACH_FILTERS).optional().catch(undefined),
});

export const Route = createFileRoute("/manage/coaches")({
  validateSearch: search,
  beforeLoad: async () => {
    const access = await loadStaffAccess("Manage coaches: access check");
    return { canManageCoaches: access.manageCoaches };
  },
  head: () => ({
    meta: [
      { title: "Manage coaches | Jua" },
      { name: "description", content: "Review, approve and suspend USMLE coaches." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ManageCoachesPage,
});

function ManageCoachesPage() {
  const { canManageCoaches } = Route.useRouteContext();
  const { status } = Route.useSearch();
  const navigate = useNavigate({ from: "/manage/coaches" });
  return (
    <StudyApp view="manage">
      {canManageCoaches ? (
        <CoachAdminScreen
          filter={status ?? "pending"}
          onFilterChange={(next) =>
            void navigate({ search: next === "pending" ? {} : { status: next }, replace: true })
          }
        />
      ) : (
        <RestrictedNotice
          title="Coach admins only"
          body="Coach management is limited to accounts on the coach-admin list. If you review coaches for Jua, ask an administrator to add your sign-in email."
          backTo="/"
          backLabel="Back to home"
        />
      )}
    </StudyApp>
  );
}
