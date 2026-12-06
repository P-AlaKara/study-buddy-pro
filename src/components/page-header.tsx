// Shared page and section headings, and the standard empty state.
//
// One hierarchy for every page in the study shell: an h1 title, an optional
// one-line description and the page's actions on the right. No eyebrow label
// above the title: if a page needs context (where it sits, what it belongs
// to), use `back` for a back link instead.
import type { ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export function BackLink({ children, ...link }: LinkProps & { children: ReactNode }) {
  return (
    <Link
      {...link}
      className="inline-flex min-h-10 items-center gap-1.5 rounded text-sm font-extrabold text-ink-soft hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {children}
    </Link>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  back,
  id,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Buttons or links for the page's main actions. */
  actions?: ReactNode;
  /** A <BackLink> shown above the title. */
  back?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <header className={cn("space-y-3", className)}>
      {back}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 max-w-2xl">
          <h1 id={id} className="font-display text-3xl font-black leading-tight md:text-4xl">
            {title}
          </h1>
          {description && (
            <p className="mt-2 text-base leading-relaxed text-muted-foreground">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  id,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** A single link or button aligned with the heading. */
  action?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-4 gap-y-2", className)}>
      <div className="min-w-0">
        <h2 id={id} className="font-display text-xl font-black md:text-2xl">
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  /** A Lucide icon element (or an emoji where the feature already uses them). */
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("clay-card grid place-items-center bg-card px-6 py-12 text-center", className)}
    >
      {icon && (
        <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-2xl text-ink-soft [&_svg]:size-6">
          {icon}
        </span>
      )}
      <h3 className={cn("font-display text-xl font-black", icon && "mt-4")}>{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
