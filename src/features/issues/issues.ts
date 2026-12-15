// Issue reports: shared by the "Report an issue" form and its server function.
// The ids are what the `issues` table stores (see its category check).
import { z } from "zod";

export const ISSUE_CATEGORY_IDS = ["bug", "account", "content", "other"] as const;
export type IssueCategory = (typeof ISSUE_CATEGORY_IDS)[number];

export const ISSUE_CATEGORY_LABELS: Record<IssueCategory, string> = {
  bug: "Bug / feature not working",
  account: "Account problem",
  content: "Incorrect content",
  other: "Other",
};

export const ISSUE_DESCRIPTION_MAX = 4000;
export const ISSUE_PAGE_URL_MAX = 1000;

export const issueReportSchema = z.object({
  category: z.enum(ISSUE_CATEGORY_IDS, {
    errorMap: () => ({ message: "Choose what kind of issue this is." }),
  }),
  description: z
    .string({ required_error: "Describe the issue before sending." })
    .trim()
    .min(1, "Describe the issue before sending.")
    .max(ISSUE_DESCRIPTION_MAX, "Keep the description under 4,000 characters."),
  page_url: z.string().trim().max(ISSUE_PAGE_URL_MAX).nullable().optional(),
});

export type IssueReportInput = z.input<typeof issueReportSchema>;

/**
 * The page a report is sent from: origin, path and query. The fragment is
 * dropped, because emailed links carry their token there.
 */
export function currentPageUrl(location: Pick<Location, "origin" | "pathname" | "search">) {
  return `${location.origin}${location.pathname}${location.search}`.slice(0, ISSUE_PAGE_URL_MAX);
}
