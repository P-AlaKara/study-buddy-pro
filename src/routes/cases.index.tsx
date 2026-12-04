import { useEffect, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  Baby,
  ChevronDown,
  ClipboardList,
  Droplets,
  Stethoscope,
} from "lucide-react";
import { SpecialtyTabs } from "@/components/specialty-tabs";
import { listPublishedCases } from "@/features/case-challenge/cases.functions";
import { CaseMascotState, DrAmbrose } from "@/features/case-challenge/components/dr-ambrose";
import { CASE_LIBRARY_INSTRUCTIONS } from "@/features/case-challenge/config";
import { useCaseStudioAccess } from "@/features/case-studio/use-case-studio-access";
import {
  countStudySpecialties,
  matchesStudySpecialty,
  studySpecialtyLabel,
} from "@/lib/study-specialties";

// One icon/colour pairing per card, cycling through the bank.
const CARD_STYLES = [
  { icon: Activity, className: "bg-[#dff4f1] text-[#107b80]" },
  { icon: Stethoscope, className: "bg-[#fff0ec] text-[#b64e3a]" },
  { icon: Droplets, className: "bg-[#eeeafd] text-[#5b50a3]" },
  { icon: Baby, className: "bg-[#fff6d6] text-[#7a5a00]" },
] as const;

export const Route = createFileRoute("/cases/")({
  head: () => ({
    meta: [
      { title: "Clinical case challenges | Jua" },
      {
        name: "description",
        content:
          "Investigate realistic emergencies, manage deterioration and receive a scored clinical debrief.",
      },
      { property: "og:title", content: "Clinical case challenges | Jua" },
      {
        property: "og:description",
        content: "Make time-sensitive clinical decisions in replayable cases across specialties.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: () => listPublishedCases(),
  pendingComponent: CasesLoading,
  component: CaseLibrary,
});

const INSTRUCTIONS_STORAGE_KEY = "jua-case-instructions";

function CaseLibrary() {
  const { specialty, level } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [instructionsExpanded, setInstructionsExpanded] = useState(false);
  const canManageCases = useCaseStudioAccess();
  const cases = Route.useLoaderData();

  useEffect(() => {
    setInstructionsExpanded(window.localStorage.getItem(INSTRUCTIONS_STORAGE_KEY) === "expanded");
  }, []);

  function toggleInstructions() {
    setInstructionsExpanded((expanded) => {
      const next = !expanded;
      window.localStorage.setItem(INSTRUCTIONS_STORAGE_KEY, next ? "expanded" : "collapsed");
      return next;
    });
  }

  const specialties = countStudySpecialties(cases.map((item) => item.specialty));
  const scopedCases = cases.filter((item) => matchesStudySpecialty(item.specialty, specialty));
  const levels = [...new Set(scopedCases.map((item) => item.difficulty))].sort((a, b) => a - b);
  const shown = scopedCases.filter((item) => !level || item.difficulty === level);
  const specialtyLabel =
    specialties.find(({ label }) => specialty && matchesStudySpecialty([label], specialty))
      ?.label ?? specialty;

  const setFilters = (nextSpecialty?: string, nextLevel?: typeof level) =>
    void navigate({ search: { specialty: nextSpecialty, level: nextLevel }, resetScroll: false });

  return (
    <div className="case-cockpit mx-auto max-w-6xl space-y-6 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-2xl">
          <h1 className="font-display text-3xl font-black text-slate-900 sm:text-4xl">
            Clinical cases
          </h1>
          <p className="mt-1.5 text-sm font-semibold leading-relaxed text-slate-500">
            Investigate realistic presentations, make time-sensitive decisions and get a scored
            clinical debrief.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {canManageCases && (
            <Link
              to="/manage/cases"
              className="inline-flex min-h-10 items-center gap-1.5 rounded text-sm font-black text-[#107b80] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <ClipboardList className="size-4" aria-hidden="true" /> Manage cases
            </Link>
          )}
          <Link
            to="/osce"
            search={{ specialty, difficulty: undefined }}
            className="group inline-flex min-h-10 items-center gap-1.5 rounded text-sm font-extrabold text-slate-500 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Browse OSCEs
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </header>

      <section
        className="case-panel overflow-hidden bg-yellow-soft"
        aria-labelledby="case-instructions-title"
      >
        <div
          className={`grid grid-cols-[auto_minmax(0,1fr)] items-center transition-[padding,gap] duration-200 ${instructionsExpanded ? "gap-3 p-3 sm:gap-4 sm:p-4" : "gap-2 p-2 sm:gap-3 sm:p-3"}`}
        >
          <DrAmbrose
            expression={instructionsExpanded ? "encouraging" : "neutral"}
            variant="logo"
            className={`${instructionsExpanded ? "w-20 self-start sm:w-24" : "w-10 sm:w-12"} transition-[width] duration-200`}
          />
          <div className="min-w-0">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <h2
                id="case-instructions-title"
                className={`${instructionsExpanded ? "text-xl sm:text-2xl" : "truncate text-sm sm:text-base"} font-display font-black text-slate-900`}
              >
                {CASE_LIBRARY_INSTRUCTIONS.title}
              </h2>
              <button
                type="button"
                aria-expanded={instructionsExpanded}
                aria-controls="case-instructions-content"
                onClick={toggleInstructions}
                className="clay-button inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-2 text-[10px] font-black text-[#0d686d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#168d91] focus-visible:ring-offset-2 sm:px-3 sm:text-xs"
              >
                {instructionsExpanded ? "Hide" : "Show instructions"}
                <ChevronDown
                  className={`size-4 transition-transform duration-200 ${instructionsExpanded ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
            </div>
            <div
              id="case-instructions-content"
              aria-hidden={!instructionsExpanded}
              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${instructionsExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="case-speech-bubble mt-3 rounded-[20px] bg-white p-3.5 sm:p-4">
                  <p className="text-sm font-extrabold leading-relaxed text-slate-700">
                    {CASE_LIBRARY_INSTRUCTIONS.intro}
                  </p>
                  <ol className="mt-3 grid gap-2 sm:grid-cols-2">
                    {CASE_LIBRARY_INSTRUCTIONS.steps.map((step, index) => (
                      <li
                        key={step}
                        className="flex items-start gap-2 rounded-2xl bg-[#f8f6f0] px-3 py-2 text-xs font-bold leading-relaxed text-slate-700"
                      >
                        <span
                          aria-hidden="true"
                          className="grid size-5 shrink-0 place-items-center rounded-full bg-[#dff4f1] text-[10px] font-black text-[#0d686d]"
                        >
                          {index + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="case-bank-title">
        <h2 id="case-bank-title" className="sr-only">
          {specialtyLabel ? `${specialtyLabel} cases` : "Browse cases"}
        </h2>
        <SpecialtyTabs
          options={specialties}
          value={specialty}
          onChange={(value) => setFilters(value)}
          accent="#107b80"
        />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold text-slate-500" role="status">
            {shown.length} {specialtyLabel ? `${specialtyLabel} ` : ""}
            {shown.length === 1 ? "case" : "cases"}
          </p>
          {(levels.length > 1 || level) && (
            <div
              className="flex flex-wrap gap-1 rounded-2xl bg-slate-100 p-1"
              role="group"
              aria-label="Filter cases by difficulty"
            >
              {[undefined, ...levels].map((value) => (
                <FilterChip
                  key={value ?? "all"}
                  active={level === value}
                  onClick={() => setFilters(specialty, value)}
                >
                  {value ? (
                    `Level ${value}`
                  ) : (
                    <>
                      Any<span className="max-sm:sr-only"> difficulty</span>
                    </>
                  )}
                </FilterChip>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {shown.map((item) => {
            const bankIndex = cases.findIndex((candidate) => candidate.id === item.id);
            const style = CARD_STYLES[bankIndex % CARD_STYLES.length] ?? CARD_STYLES[0];
            const CardIcon = style.icon;
            return (
              <Link
                key={item.id}
                to="/cases/$caseId"
                params={{ caseId: item.id }}
                className="case-panel group block overflow-hidden p-5 transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#168d91] md:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <span
                    className={`grid size-12 shrink-0 place-items-center rounded-2xl ${style.className}`}
                  >
                    <CardIcon className="size-6" />
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-600">
                    Level {item.difficulty}
                  </span>
                </div>
                <h3 className="mt-5 text-xl font-black text-slate-900">{item.title}</h3>
                <p className="mt-2 line-clamp-3 text-sm font-semibold leading-relaxed text-slate-500">
                  {item.intro}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-extrabold text-slate-600">
                    {item.setting}
                  </span>
                  {[...new Set(item.specialty.map(studySpecialtyLabel))]
                    .slice(0, 2)
                    .map((specialtyName) => (
                      <span
                        key={specialtyName}
                        className="rounded-full bg-[#eeeafd] px-3 py-1 text-[10px] font-extrabold text-[#5b50a3]"
                      >
                        {specialtyName}
                      </span>
                    ))}
                </div>
                <span className="mt-6 inline-flex items-center gap-2 text-sm font-black text-[#107b80]">
                  Start case
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>

        {shown.length === 0 && (
          <div className="case-panel mt-5 p-8 text-center">
            <CaseMascotState
              title={cases.length ? "No cases match those filters" : "No cases available"}
              expression="thinking"
            >
              {!cases.length
                ? "Check back when more cases are published."
                : scopedCases.length && level
                  ? "Try clearing the difficulty filter."
                  : "Choose another specialty to browse available cases."}
            </CaseMascotState>
            {(specialty || level) && (
              <button
                type="button"
                onClick={() => setFilters(scopedCases.length && level ? specialty : undefined)}
                className="mt-3 text-sm font-black text-[#107b80] underline underline-offset-4"
              >
                {scopedCases.length && level ? "Clear difficulty" : "View all specialties"}
              </button>
            )}
          </div>
        )}
      </section>

      <p className="text-center text-[11px] font-bold text-slate-500">
        Educational use only, not medical advice.
      </p>
    </div>
  );
}

function CasesLoading() {
  return (
    <section className="case-panel mx-auto max-w-xl p-8">
      <CaseMascotState title="Preparing the case bank" expression="thinking">
        I&apos;m checking the handover notes and getting the patient bay ready.
      </CaseMascotState>
    </section>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-9 rounded-xl px-3 py-1.5 text-xs font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#168d91] ${active ? "bg-[#107b80] text-white shadow-sm" : "text-slate-500 hover:text-slate-900"}`}
    >
      {children}
    </button>
  );
}
