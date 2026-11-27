import { Link } from "@tanstack/react-router";
import { ArrowLeft, CircleDashed } from "lucide-react";

/** Missing, unknown or not-yet-available content: say so plainly and offer a way back. */
export function ContentUnavailable({
  kind,
  pathwayId,
  plannedTitle,
}: {
  kind: "pathway" | "module";
  pathwayId?: string | undefined;
  plannedTitle?: string | undefined;
}) {
  return (
    <div className="mx-auto max-w-xl rounded-[24px] border-2 border-dashed border-border bg-card/70 p-8 text-center">
      <CircleDashed size={32} className="mx-auto text-muted-foreground" aria-hidden />
      <h1 className="mt-4 font-display text-2xl font-black">
        {plannedTitle ? `${plannedTitle} isn't available yet` : `This ${kind} isn't available`}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {plannedTitle
          ? "It is planned for this pathway but has no lessons yet."
          : "The link may be out of date, or the content has not been published."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {pathwayId && (
          <Link
            to="/labs/anatomy/pathways/$pathwayId"
            params={{ pathwayId }}
            className="clay-button inline-flex items-center gap-1.5 bg-primary px-4 py-2 text-sm font-black text-primary-foreground"
          >
            <ArrowLeft size={15} /> Back to the pathway
          </Link>
        )}
        <Link
          to="/labs/anatomy/pathways"
          className="clay-button inline-flex items-center gap-1.5 bg-card px-4 py-2 text-sm font-black"
        >
          All pathways
        </Link>
      </div>
    </div>
  );
}
