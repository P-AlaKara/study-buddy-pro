import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowLeft, Lock } from "lucide-react";

/**
 * Shown in place of a staff page (/manage/*) to an account that isn't on that
 * page's allowlist. It doesn't say who is on the list.
 */
export function RestrictedNotice({
  title,
  body,
  backTo,
  backLabel,
}: {
  title: string;
  body: string;
  backTo: NonNullable<LinkProps["to"]>;
  backLabel: string;
}) {
  return (
    <section className="clay-card mx-auto max-w-lg bg-card p-8 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-pink-soft">
        <Lock className="size-6" />
      </span>
      <h1 className="mt-4 font-display text-2xl font-black">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
      <Link
        to={backTo}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#168d91] px-5 py-3 text-sm font-black text-white"
      >
        <ArrowLeft className="size-4" /> {backLabel}
      </Link>
    </section>
  );
}
