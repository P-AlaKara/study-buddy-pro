import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CompactAppBar } from "@/components/compact-bars";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  Columns2,
  Dumbbell,
  FileImage,
  Layers3,
  ListChecks,
  Microscope,
  Search,
  Shapes,
  SlidersHorizontal,
  TriangleAlert,
} from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { PublicationPill } from "../../pathways/ui/shared";
import {
  activitiesOfTopic,
  annotationsOf,
  comparisonsOfTopic,
  derivativesOf,
  getTopic,
  groupTitle,
  GROUPS,
  independentPreparations,
  PREPARATIONS,
  SEARCH_INDEX,
  specimensByGroup,
  specimensOfTopic,
  STAINS,
  topicsOfGroup,
} from "../content";
import { HISTOLOGY_SOURCES } from "../content/sources";
import { searchIndex, type SearchFilters, type SearchKind } from "../search";
import { TEMPLATE_LABEL, type SpecimenDef, type TaxonomyGroup, type TopicDef } from "../schema";

/**
 * Histology Lab pages in Jua's light claymorphism. No progress rings, mastery, completion or
 * dashboard metrics: the lab keeps no learning record.
 */

const KIND_ICON: Record<SearchKind, typeof Layers3> = {
  topic: Layers3,
  specimen: FileImage,
  feature: Shapes,
};
const KIND_LABEL: Record<SearchKind, string> = {
  topic: "Topic",
  specimen: "Specimen",
  feature: "Structure",
};

export function HistologyLanding() {
  const [q, setQ] = useState("");
  const [f, setF] = useState<SearchFilters>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterCount = [f.stain, f.preparation, f.annotated, f.practice].filter(Boolean).length;
  const stainSelect = (cls: string) => (
    <select
      aria-label="Stain"
      value={f.stain ?? ""}
      onChange={(e) => setF((x) => ({ ...x, stain: e.target.value || undefined }))}
      className={cls}
    >
      <option value="">Any stain</option>
      {STAINS.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>
  );
  const prepSelect = (cls: string) => (
    <select
      aria-label="Specimen type"
      value={f.preparation ?? ""}
      onChange={(e) => setF((x) => ({ ...x, preparation: e.target.value || undefined }))}
      className={cls}
    >
      <option value="">Any preparation</option>
      {PREPARATIONS.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>
  );
  const annotatedCheck = (
    <input
      type="checkbox"
      checked={!!f.annotated}
      onChange={(e) => setF((x) => ({ ...x, annotated: e.target.checked || undefined }))}
    />
  );
  const practiceCheck = (
    <input
      type="checkbox"
      checked={!!f.practice}
      onChange={(e) => setF((x) => ({ ...x, practice: e.target.checked || undefined }))}
    />
  );
  const searching = !!q.trim() || Object.values(f).some(Boolean);
  const results = useMemo(
    () => (searching ? searchIndex(SEARCH_INDEX, q, f) : []),
    [q, f, searching],
  );
  const fundamental = GROUPS.filter((g) => g.kind === "fundamental");
  const liveFundamental = fundamental.filter((g) => topicsOfGroup(g.id).length > 0);
  const plannedFundamental = fundamental.filter((g) => topicsOfGroup(g.id).length === 0);
  return (
    <div className="space-y-10">
      <header>
        <Link
          to="/labs/anatomy"
          className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink-soft hover:underline"
        >
          <ArrowLeft size={15} /> Anatomy Lab
        </Link>
        <h1 className="mt-4 font-display text-3xl font-black md:text-5xl">Histology Lab</h1>
        <p className="mt-3 max-w-2xl text-base text-muted-foreground md:text-lg">
          A virtual microscope for normal histology. Pan and zoom real micrographs, explore
          annotated structures, compare tissues side by side and practise identifying them.
        </p>
      </header>

      <section
        aria-labelledby="hl-search"
        className="clay-card bg-card p-5 md:p-6"
        style={{ transform: "none" }}
      >
        <h2 id="hl-search" className="sr-only">
          Search
        </h2>
        <label className="flex items-center gap-3 rounded-2xl border-2 border-border bg-background px-4 py-3 soft-inset">
          <Search size={18} className="text-muted-foreground" aria-hidden />
          <span className="sr-only">Search tissues, structures, stains and sources</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search tissues, cells, structures, stains, sources… (try “urothelium” or “goblet”)"
            className="w-full bg-transparent text-base font-semibold outline-none"
          />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold">
          {(["topic", "specimen", "feature"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={f.kind === k}
              onClick={() => setF((x) => ({ ...x, kind: x.kind === k ? undefined : k }))}
              className={`rounded-full px-3 py-1.5 ${f.kind === k ? "bg-lavender-soft text-foreground" : "bg-muted text-ink-soft"}`}
            >
              {KIND_LABEL[k]}s
            </button>
          ))}
          {/* Phones and tablets: the other filters live in a sheet. */}
          <span className="contents max-lg:hidden">
            {stainSelect("rounded-full bg-muted px-3 py-1.5")}
            {prepSelect("rounded-full bg-muted px-3 py-1.5")}
            <label className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5">
              {annotatedCheck}
              Annotated
            </label>
            <label className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5">
              {practiceCheck}
              Has practice
            </label>
          </span>
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 lg:hidden ${filterCount ? "bg-lavender-soft text-foreground" : "bg-muted text-ink-soft"}`}
          >
            <SlidersHorizontal size={15} aria-hidden />
            Filters{filterCount ? ` · ${filterCount}` : ""}
          </button>
        </div>
        <BottomSheet
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          title="Filter the search"
          icon={<SlidersHorizontal size={18} />}
        >
          <div className="grid gap-3 pb-2">
            <label className="grid gap-1.5 text-sm font-extrabold">
              Stain
              {stainSelect(
                "h-12 rounded-2xl border-2 border-border bg-background px-3 font-semibold",
              )}
            </label>
            <label className="grid gap-1.5 text-sm font-extrabold">
              Preparation
              {prepSelect(
                "h-12 rounded-2xl border-2 border-border bg-background px-3 font-semibold",
              )}
            </label>
            <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-muted px-4 text-sm font-bold">
              {annotatedCheck}
              Annotated specimens only
            </label>
            <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-muted px-4 text-sm font-bold">
              {practiceCheck}
              Has practice items
            </label>
            <div className="mt-1 flex gap-2">
              <button
                type="button"
                disabled={!filterCount}
                onClick={() =>
                  setF((x) => ({
                    ...(x.kind ? { kind: x.kind } : {}),
                  }))
                }
                className="clay-button flex-1 bg-muted px-4 py-3 text-sm font-black disabled:opacity-50"
              >
                Clear filters
              </button>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className="clay-button flex-1 bg-primary px-4 py-3 text-sm font-black text-primary-foreground"
              >
                Show results
              </button>
            </div>
          </div>
        </BottomSheet>
        {searching && (
          <div className="mt-4" aria-live="polite">
            {results.length ? (
              <ul className="grid gap-2">
                {results.slice(0, 12).map((r) => {
                  const Icon = KIND_ICON[r.kind];
                  const inner = (
                    <>
                      <Icon size={18} className="mt-0.5 shrink-0 text-ink-soft" aria-hidden />
                      <span className="min-w-0">
                        <span className="text-[11px] font-black uppercase tracking-wide text-muted-foreground">
                          {KIND_LABEL[r.kind]}
                        </span>
                        <span className="block font-extrabold">{r.title}</span>
                        <span className="block text-sm text-muted-foreground">{r.context}</span>
                      </span>
                    </>
                  );
                  const cls = "flex items-start gap-3 rounded-2xl px-3 py-2 hover:bg-muted";
                  return (
                    <li key={`${r.kind}-${r.id}`}>
                      {r.kind === "topic" ? (
                        <Link
                          to="/labs/anatomy/histology/topics/$topicId"
                          params={{ topicId: r.id }}
                          className={cls}
                        >
                          {inner}
                        </Link>
                      ) : (
                        <Link
                          to="/labs/anatomy/histology/lab"
                          search={{
                            ...(r.specimenId ? { specimen: r.specimenId } : {}),
                            mode: "explore",
                          }}
                          className={cls}
                        >
                          {inner}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-2xl bg-muted px-4 py-3 text-sm font-semibold text-ink-soft">
                No matches. Try a tissue name, a stain (H&amp;E, PAS, silver, elastic) or a
                structure such as “cilia” or “osteon”.
              </p>
            )}
          </div>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2" aria-label="Start">
        <Link
          to="/labs/anatomy/histology/lab"
          search={{ mode: "compare" }}
          className="clay-card flex items-center gap-4 bg-blue-soft p-5"
        >
          <Columns2 size={26} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-display text-xl font-black">Compare tissues</span>
            <span className="block text-sm text-ink-soft">
              Two microscopes side by side — free, guided or independent.
            </span>
          </span>
          <ArrowRight size={18} />
        </Link>
        <Link
          to="/labs/anatomy/histology/practice"
          className="clay-card flex items-center gap-4 bg-mint-soft p-5"
        >
          <Dumbbell size={26} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-display text-xl font-black">Practice</span>
            <span className="block text-sm text-ink-soft">
              Unlabelled specimens, one at a time. Nothing is saved.
            </span>
          </span>
          <ArrowRight size={18} />
        </Link>
      </section>

      <section aria-labelledby="hl-fund" className="space-y-10">
        <p id="hl-fund" className="text-xs font-black uppercase tracking-wider text-ink-soft">
          Fundamental tissues
        </p>
        {liveFundamental.map((g) => (
          <GroupSection key={g.id} group={g} />
        ))}
        {plannedFundamental.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {plannedFundamental.map((g) => (
              <div
                key={g.id}
                className="rounded-[22px] border-2 border-dashed border-border bg-card/60 p-5"
              >
                <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                  Planned
                </p>
                <p className="mt-1 font-display text-lg font-black text-ink-soft">{g.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{g.planned.join(" · ")}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="hl-group-organ-systems" className="space-y-4">
        <GroupSection
          group={GROUPS.find((g) => g.id === "organ-systems")!}
          plannedTitle="Planned systems"
        />
      </section>

      <section aria-labelledby="hl-all" className="space-y-6">
        <h2 id="hl-all" className="font-display text-2xl font-black md:text-3xl">
          Browse all specimens
        </h2>
        {specimensByGroup().map(({ group, specimens }) => (
          <div key={group.id} className="space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-ink-soft">
              {group.title} · {specimens.length}
            </h3>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {specimens.map((s) => (
                <li key={s.id} className="flex">
                  <SpecimenCard specimen={s} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <Disclaimer />
    </div>
  );
}

/** One taxonomy group: its published topics as cards, then what is still planned. */
function GroupSection({ group: g, plannedTitle }: { group: TaxonomyGroup; plannedTitle?: string }) {
  const topics = topicsOfGroup(g.id);
  const headingId = `hl-group-${g.id}`;
  return (
    <div className="space-y-4" role="group" aria-labelledby={headingId}>
      <div>
        <h2 id={headingId} className="font-display text-2xl font-black md:text-3xl">
          {g.title}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{g.description}</p>
      </div>
      {topics.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {topics.map((t) => (
            <li key={t.id} className="flex">
              <TopicCard topic={t} />
            </li>
          ))}
        </ul>
      )}
      {g.planned.length > 0 && (
        <PlannedList title={plannedTitle ?? `Planned in ${g.title}`} items={g.planned} />
      )}
    </div>
  );
}

function PlannedList({ title, items }: { title: string; items: string[] }) {
  return (
    <p className="text-sm text-muted-foreground">
      <span className="font-extrabold text-ink-soft">{title}:</span> {items.join(" · ")}
    </p>
  );
}

function TopicCard({ topic: t }: { topic: TopicDef }) {
  const specs = specimensOfTopic(t.id);
  const thumb = specs.find((s) => s.id === t.thumbnailSpecimenId) ?? specs[0];
  return (
    <Link
      to="/labs/anatomy/histology/topics/$topicId"
      params={{ topicId: t.id }}
      className="clay-card flex w-full flex-col overflow-hidden bg-card max-sm:flex-row"
    >
      {thumb && (
        <img
          src={derivativesOf(thumb).thumb.url}
          alt={`Micrograph: ${thumb.title}`}
          className="h-36 w-full object-cover max-sm:h-auto max-sm:w-28 max-sm:shrink-0"
          loading="lazy"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col p-5 max-sm:p-4">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
            {groupTitle(t.groupId)}
          </span>
          <PublicationPill status={t.status} />
        </div>
        <h3 className="mt-1 font-display text-xl font-black max-sm:text-lg max-sm:leading-tight">
          {t.title}
        </h3>
        <p className="mt-1 flex-1 text-sm text-ink-soft max-sm:line-clamp-2">{t.summary}</p>
        <p className="mt-3 flex items-center justify-between text-sm font-extrabold">
          <span className="text-muted-foreground">
            {specs.length} specimen{specs.length === 1 ? "" : "s"}
          </span>
          <span className="inline-flex items-center gap-1">
            Explore <ArrowRight size={15} />
          </span>
        </p>
      </div>
    </Link>
  );
}

function SpecimenCard({ specimen: s, topicId }: { specimen: SpecimenDef; topicId?: string }) {
  const annotated = annotationsOf(s.id).length > 0;
  return (
    <Link
      to="/labs/anatomy/histology/lab"
      search={{ specimen: s.id, ...(topicId ? { topic: topicId } : {}), mode: "explore" }}
      className="clay-card flex w-full flex-col overflow-hidden bg-card max-sm:flex-row"
    >
      <img
        src={derivativesOf(s).thumb.url}
        alt={`Micrograph: ${s.title}`}
        className="h-28 w-full object-cover max-sm:h-auto max-sm:w-24 max-sm:shrink-0"
        loading="lazy"
      />
      <div className="min-w-0 p-4">
        <p className="font-extrabold leading-snug">{s.title}</p>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">
          {s.organ.name && s.organ.basis === "source-stated" ? `${s.organ.name} · ` : ""}
          {s.stain.name}
          {s.stain.basis === "observed" ? " (by appearance)" : ""}
          {s.magnification ? ` · ${s.magnification.total}× stated` : ""}
        </p>
        <p className="mt-2 text-xs font-bold">
          {annotated ? (
            <span className="rounded-full bg-mint-soft px-2 py-0.5">Annotated</span>
          ) : (
            <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
              No annotations yet
            </span>
          )}{" "}
          <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
            {s.preparation}
          </span>
        </p>
      </div>
    </Link>
  );
}

function Disclaimer() {
  return (
    <p className="flex gap-2 rounded-2xl bg-yellow-soft px-4 py-3 text-sm text-ink-soft">
      <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
      <span>
        Normal histology for learning only — not a diagnostic, pathology or clinical assessment
        tool, and not a substitute for laboratory teaching. Image credits are listed in the
        microscope (Credits).
      </span>
    </p>
  );
}

export function HistologyTopicPage({ topicId }: { topicId: string }) {
  const t = getTopic(topicId);
  if (!t)
    return (
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-black">Topic not available</h1>
        <p className="text-muted-foreground">
          This histology topic doesn’t exist or isn’t published yet.
        </p>
        <Link
          to="/labs/anatomy/histology"
          className="clay-button inline-flex bg-primary px-5 py-2.5 font-black text-primary-foreground"
        >
          Back to the Histology Lab
        </Link>
      </div>
    );
  const specs = specimensOfTopic(t.id);
  const ref = specs.find((s) => s.role === "reference" && s.primaryTopicId === t.id) ?? specs[0]!;
  const acts = activitiesOfTopic(t.id);
  const cmps = comparisonsOfTopic(t.id);
  const preps = independentPreparations(t.id);
  const tx = t.tissue;
  const btn = "clay-button inline-flex items-center gap-2 px-5 py-2.5 text-sm font-black";
  // Phones: the three secondary actions sit side by side as small tiles.
  const tile =
    "max-sm:flex-col max-sm:justify-center max-sm:gap-1.5 max-sm:px-2 max-sm:py-3 max-sm:text-center max-sm:text-xs max-sm:leading-tight";
  return (
    <div className="space-y-8">
      <CompactAppBar
        back={
          <Link
            to="/labs/anatomy/histology"
            aria-label="Back to the Histology Lab"
            className="compact-icon-button"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
        }
        title={t.title}
        centred
      />
      <Link
        to="/labs/anatomy/histology"
        className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink-soft hover:underline max-lg:hidden"
      >
        <ArrowLeft size={15} /> Histology Lab
      </Link>
      <header className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-ink-soft">
            {groupTitle(t.groupId)} <PublicationPill status={t.status} />
          </div>
          <h1 className="mt-2 font-display text-3xl font-black md:text-4xl">{t.title}</h1>
          <p className="mt-3 text-base text-ink-soft md:text-lg">{t.summary}</p>
          <div className="mt-5 flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-3">
            <Link
              to="/labs/anatomy/histology/lab"
              search={{ topic: t.id, specimen: ref.id, mode: "explore" }}
              className={`${btn} bg-primary text-primary-foreground max-sm:col-span-3 max-sm:justify-center max-sm:py-3.5 max-sm:text-base`}
            >
              <Microscope size={16} /> Explore specimen
            </Link>
            <Link
              to="/labs/anatomy/histology/lab"
              search={{
                topic: t.id,
                mode: "compare",
                ...(cmps[0] ? { cmp: cmps[0].id, cmode: "guided" as const } : {}),
              }}
              className={`${btn} bg-blue-soft ${tile}`}
            >
              <Columns2 size={16} /> Compare tissues
            </Link>
            <Link
              to="/labs/anatomy/histology/lab"
              search={{ topic: t.id, specimen: ref.id, mode: "activities" }}
              className={`${btn} bg-lavender-soft ${tile}`}
            >
              <ListChecks size={16} /> Do an activity
            </Link>
            <Link
              to="/labs/anatomy/histology/practice"
              search={{ topics: t.id }}
              className={`${btn} bg-mint-soft ${tile}`}
            >
              <Dumbbell size={16} /> Practise this topic
            </Link>
          </div>
        </div>
        <img
          src={derivativesOf(ref).preview.url}
          alt={`Micrograph: ${ref.title}`}
          className="clay-card w-full rounded-[24px] object-cover max-lg:order-first"
          style={{ aspectRatio: "16 / 10", transform: "none" }}
        />
      </header>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="clay-card bg-card p-6" style={{ transform: "none" }}>
          <h2 className="font-display text-xl font-black">You’ll learn to</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
            {t.objectives.map((o) => (
              <li key={o.id}>{o.text}</li>
            ))}
          </ul>
        </div>
        <div className="clay-card bg-lavender-soft p-6" style={{ transform: "none" }}>
          <h2 className="font-display text-xl font-black">Recognition clues</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
            {tx.characteristicFeatures.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="clay-card bg-card p-6" style={{ transform: "none" }}>
        <h2 className="font-display text-xl font-black">Morphology</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm md:grid-cols-2">
          {(
            [
              ["Classification", tx.classification],
              ["Organisation", tx.organisation],
              ["Cells", tx.cellMorphology],
              ["Nuclei", tx.nuclei],
              ...(tx.layers ? [["Layers", tx.layers]] : []),
              ...(tx.extracellularMatrix ? [["Extracellular matrix", tx.extracellularMatrix]] : []),
              ["Function", tx.function],
              ["Structure and function", tx.structureFunction],
            ] as [string, string][]
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="font-extrabold text-ink-soft">{k}</dt>
              <dd className="mt-0.5">{v}</dd>
            </div>
          ))}
          <div>
            <dt className="font-extrabold text-ink-soft">Typical locations</dt>
            <dd className="mt-0.5">{tx.locations.join(" · ")}</dd>
          </div>
        </dl>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-black">Commonly confused with</h2>
        <ul className="grid gap-3 md:grid-cols-3">
          {tx.confusedWith.map((c) => (
            <li key={c.name} className="rounded-[20px] border-2 border-border bg-card p-4 text-sm">
              <p className="font-extrabold">
                {c.topicId && getTopic(c.topicId) ? (
                  <Link
                    to="/labs/anatomy/histology/topics/$topicId"
                    params={{ topicId: c.topicId }}
                    className="hover:underline"
                  >
                    {c.name}
                  </Link>
                ) : (
                  c.name
                )}
              </p>
              <p className="mt-1 text-ink-soft">{c.clue}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-black">Specimens</h2>
        <p className="text-sm text-muted-foreground">
          {specs.length} specimen{specs.length === 1 ? "" : "s"} from {preps} independent
          preparation
          {preps === 1 ? "" : "s"}. Photos of the same slide at another magnification are listed but
          not counted as independent.
        </p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {specs.map((s) => (
            <li key={s.id} className="flex">
              <SpecimenCard specimen={s} topicId={t.id} />
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="clay-card bg-card p-6" style={{ transform: "none" }}>
          <h2 className="font-display text-xl font-black">Activities</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {acts.map((a) => (
              <li key={a.id}>
                <Link
                  to="/labs/anatomy/histology/lab"
                  search={{
                    topic: t.id,
                    mode: "activities",
                    activity: a.id,
                    ...(a.specimenIds[0] ? { specimen: a.specimenIds[0] } : {}),
                  }}
                  className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-muted"
                >
                  <span className="font-bold">{a.title}</span>
                  <span className="text-xs font-bold text-muted-foreground">
                    {TEMPLATE_LABEL[a.def.template]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="clay-card bg-card p-6" style={{ transform: "none" }}>
          <h2 className="font-display text-xl font-black">Comparisons</h2>
          {cmps.length ? (
            <ul className="mt-3 space-y-1.5 text-sm">
              {cmps.map((c) => (
                <li key={c.id}>
                  <Link
                    to="/labs/anatomy/histology/lab"
                    search={{ topic: t.id, mode: "compare", cmp: c.id, cmode: "guided" }}
                    className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-muted"
                  >
                    <span className="font-bold">{c.title}</span>
                    <ArrowRight size={15} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No comparison pairs yet.</p>
          )}
          <h3 className="mt-6 font-display text-lg font-black">References</h3>
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            {t.sourceIds.map((id) => {
              const s = HISTOLOGY_SOURCES[id];
              return s ? (
                <li key={id}>
                  {s.author}. <em>{s.title}</em>. {s.bibliographic}
                </li>
              ) : null;
            })}
          </ul>
        </div>
      </section>
      <Disclaimer />
    </div>
  );
}
