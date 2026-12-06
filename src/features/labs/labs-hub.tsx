import { Link } from "@tanstack/react-router";
import { ArrowRight, Microscope, PersonStanding, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ANATOMY_LAB_ENABLED } from "@/features/anatomy-lab/feature-flag";

type Lab = {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  /** Literal Tailwind classes (kept whole so the compiler sees them). */
  tint: string;
  to: "/labs/anatomy" | "/labs/anatomy/histology";
};

// Add a lab here (and its route under src/routes/labs.*.tsx) when it goes live.
// Planned labs are named in one line under the list rather than as cards.
const LABS: Lab[] = ANATOMY_LAB_ENABLED
  ? [
      {
        id: "anatomy",
        title: "Anatomy Lab",
        description:
          "Learn a body region in guided 3D steps, or explore the whole body on your own.",
        icon: PersonStanding,
        tint: "bg-lavender-soft",
        to: "/labs/anatomy",
      },
      {
        id: "histology",
        title: "Histology Lab",
        description:
          "Study normal tissues on a virtual microscope, compare them and practise identification.",
        icon: Microscope,
        tint: "bg-pink-soft",
        to: "/labs/anatomy/histology",
      },
    ]
  : [];

export function LabsHub() {
  return (
    <div className="space-y-8">
      <PageHeader title="Labs" description="Interactive anatomy and histology." />
      {LABS.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {LABS.map((lab) => (
            <li key={lab.id} className="flex">
              <LabCard lab={lab} />
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">
        Pathology and pharmacology labs are in development.
      </p>
    </div>
  );
}

function LabCard({ lab }: { lab: Lab }) {
  const Icon = lab.icon;
  return (
    <Link to={lab.to} className={`clay-card flex w-full flex-col p-6 ${lab.tint}`}>
      <span className="flex size-14 items-center justify-center rounded-2xl bg-card/80 shadow-[inset_0_2px_1px_var(--card)]">
        <Icon size={26} strokeWidth={2.2} aria-hidden />
      </span>
      <h2 className="mt-5 font-display text-2xl font-black">{lab.title}</h2>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-soft">{lab.description}</p>
      <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-extrabold">
        Open lab <ArrowRight size={16} aria-hidden />
      </span>
    </Link>
  );
}
