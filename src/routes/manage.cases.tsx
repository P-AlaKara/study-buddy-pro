import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { RestrictedNotice } from "@/components/restricted-notice";
import { StudyApp } from "@/components/study-app";
import { CaseStudioScreen } from "@/features/case-studio/components/case-studio-screen";
import { loadStaffAccess } from "@/features/auth/staff-access.functions";

/**
 * Content-creator workspace for the clinical case bank. The root route already
 * requires a signed-in account; this guard additionally asks the server whether
 * that account is on the content-creator allowlist (CONTENT_CREATOR_EMAILS).
 * Everyone else sees a restricted notice instead of the studio.
 *
 * Search params keep the creator's place: which case (`bank:<id>` or
 * `draft:<id>`), whether they are building or reviewing, and the step.
 */
const search = z.object({
  case: z.string().optional().catch(undefined),
  mode: z.enum(["build", "review"]).optional().catch(undefined),
  step: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/manage/cases")({
  validateSearch: search,
  beforeLoad: async () => {
    const access = await loadStaffAccess("Case studio: access check");
    return { canManageCases: access.manageCases };
  },
  head: () => ({
    meta: [
      { title: "Manage cases | Jua" },
      {
        name: "description",
        content: "Build clinical cases step by step and review them as clinical encounters.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ManageCasesPage,
});

function ManageCasesPage() {
  const { canManageCases } = Route.useRouteContext();
  const location = Route.useSearch();
  const navigate = useNavigate({ from: "/manage/cases" });
  return (
    <StudyApp view="manage">
      {canManageCases ? (
        <CaseStudioScreen
          location={location}
          onNavigate={(next, options) =>
            void navigate({
              search: {
                ...(next.case ? { case: next.case } : {}),
                ...(next.mode ? { mode: next.mode } : {}),
                ...(next.step ? { step: next.step } : {}),
              },
              replace: options?.replace ?? false,
            })
          }
        />
      ) : (
        <RestrictedNotice
          title="Content creators only"
          body="The case studio is limited to accounts on the content-creator list. If you write cases for Jua, ask an administrator to add your sign-in email."
          backTo="/cases"
          backLabel="Back to cases"
        />
      )}
    </StudyApp>
  );
}
