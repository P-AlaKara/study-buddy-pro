import { useId } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { matchesStudySpecialty, type StudySpecialtyOption } from "@/lib/study-specialties";

export function StudySpecialtyPicker({
  view,
  options,
  total,
  specialty,
  onChange,
  isHeading = true,
}: {
  view: "cases" | "osce";
  options: StudySpecialtyOption[];
  total: number;
  specialty: string | undefined;
  onChange: (specialty?: string) => void;
  isHeading?: boolean;
}) {
  const titleId = useId();
  const isCases = view === "cases";
  const Heading = isHeading ? "h1" : "h2";
  const selectedOption = specialty
    ? options.find(({ label }) => matchesStudySpecialty([label], specialty))
    : undefined;
  const selectedValue = selectedOption?.label ?? specialty;
  const choices = [
    { label: "All specialties", count: total, value: undefined },
    ...options.map(({ label, count }) => ({ label, count, value: label })),
  ];
  if (specialty && !selectedOption) choices.push({ label: specialty, count: 0, value: specialty });

  return (
    <section
      aria-labelledby={titleId}
      data-osce-tour={isCases ? undefined : "osce-specialties"}
      className={`clay-card p-4 sm:p-5 ${isCases ? "bg-mint-soft" : "bg-lavender-soft"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Heading id={titleId} className="font-display text-2xl font-black sm:text-3xl">
          Study by specialty
        </Heading>
        <Link
          to={isCases ? "/osce" : "/cases"}
          search={isCases ? { specialty, difficulty: undefined } : { specialty, level: undefined }}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-extrabold underline decoration-current/40 underline-offset-4 hover:decoration-current focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {isCases ? "Browse OSCEs" : "Browse cases"}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby={titleId}>
        {choices.map(({ label, count, value }) => {
          const active = value === selectedValue;
          return (
            <button
              key={value ?? ""}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (!active) onChange(value);
              }}
              className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-2xl border px-3 py-2 text-left text-sm font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${active ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground hover:border-foreground/40"}`}
            >
              {active && <Check className="size-4 shrink-0" aria-hidden="true" />}
              <span className="min-w-0 break-words">{label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${active ? "bg-background/15" : "bg-muted text-muted-foreground"}`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
