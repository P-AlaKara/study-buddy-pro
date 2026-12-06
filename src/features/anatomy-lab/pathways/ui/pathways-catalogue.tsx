import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Search, X } from "lucide-react";
import { PATHWAYS, isPathwayAvailable } from "../content/catalogue";
import { useProgress } from "../progress/use-progress";
import type { Difficulty } from "../schema";
import { PathwayCard } from "./pathway-card";

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

export function PathwaysCatalogue() {
  const { doc } = useProgress();
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("all");
  const [system, setSystem] = useState("all");
  const [difficulty, setDifficulty] = useState<"all" | Difficulty>("all");
  const regions = useMemo(() => [...new Set(PATHWAYS.map((p) => p.regionLabel))], []);
  const systems = useMemo(() => [...new Set(PATHWAYS.flatMap((p) => p.systems))].sort(), []);

  const results = PATHWAYS.filter((p) => {
    if (region !== "all" && p.regionLabel !== region) return false;
    if (system !== "all" && !p.systems.includes(system)) return false;
    if (difficulty !== "all" && p.difficulty !== difficulty) return false;
    if (!query.trim()) return true;
    const hay = norm(
      [
        p.title,
        p.description,
        p.regionLabel,
        ...p.systems,
        ...p.scope,
        ...p.modules.map((m) => m.title),
      ].join(" "),
    );
    return norm(query)
      .split(/\s+/)
      .every((w) => hay.includes(w));
  });
  const available = results.filter(isPathwayAvailable);
  const planned = results.filter((p) => !isPathwayAvailable(p));
  const filtered = query.trim() || region !== "all" || system !== "all" || difficulty !== "all";
  const clear = () => {
    setQuery("");
    setRegion("all");
    setSystem("all");
    setDifficulty("all");
  };
  const select =
    "h-11 rounded-2xl border border-border bg-card px-3 text-sm font-bold text-foreground focus-visible:outline-2 focus-visible:outline-primary";

  return (
    <div className="space-y-8">
      <header>
        <Link
          to="/labs/anatomy"
          className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink-soft hover:underline"
        >
          <ArrowLeft size={15} /> Anatomy Lab
        </Link>
        <h1 className="mt-3 font-display text-3xl font-black md:text-5xl">Pathways</h1>
        <p className="mt-3 max-w-2xl text-base text-muted-foreground">
          Curated sequences of modules by body region. Choose any pathway — there are no
          prerequisites, and you can open any available module or stage directly.
        </p>
      </header>

      <div className="flex flex-col gap-3 rounded-[24px] bg-card p-4 shadow-[0_10px_22px_-14px_oklch(0.43_0.035_280/18%)] lg:flex-row lg:items-center">
        <label className="flex h-11 flex-1 items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:outline-2 focus-within:outline-primary">
          <Search size={17} className="text-muted-foreground" aria-hidden />
          <span className="sr-only">Search pathways</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a region, structure or topic"
            className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none"
          />
        </label>
        <div className="grid grid-cols-3 gap-2 lg:flex">
          <label className="sr-only" htmlFor="pf-region">
            Region
          </label>
          <select
            id="pf-region"
            className={select}
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          >
            <option value="all">All regions</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="pf-system">
            System
          </label>
          <select
            id="pf-system"
            className={select}
            value={system}
            onChange={(e) => setSystem(e.target.value)}
          >
            <option value="all">All systems</option>
            {systems.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="pf-difficulty">
            Difficulty
          </label>
          <select
            id="pf-difficulty"
            className={select}
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as "all" | Difficulty)}
          >
            <option value="all">Any difficulty</option>
            <option value="introductory">Introductory</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
      </div>

      <p className="sr-only" role="status">
        {results.length} pathway{results.length === 1 ? "" : "s"} shown
      </p>

      {results.length === 0 ? (
        <div className="rounded-[24px] border-2 border-dashed border-border bg-card/60 p-10 text-center">
          <p className="font-display text-xl font-black">No pathways match</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Try another word, or clear the filters to see every pathway.
          </p>
          <button
            type="button"
            onClick={clear}
            className="clay-button mt-5 inline-flex items-center gap-1.5 bg-card px-4 py-2 text-sm font-black"
          >
            <X size={15} /> Clear filters
          </button>
        </div>
      ) : (
        <>
          <section aria-labelledby="avail-h" className="space-y-3">
            <h2 id="avail-h" className="font-display text-xl font-black">
              Available now
            </h2>
            {available.length ? (
              <ul className="grid gap-4 lg:grid-cols-2">
                {available.map((p) => (
                  <li key={p.id} className="flex">
                    <PathwayCard pathway={p} progress={doc.pathways[p.id]} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No available pathway matches{filtered ? " these filters" : ""}.
              </p>
            )}
          </section>
          {planned.length > 0 && (
            <section aria-labelledby="planned-h" className="space-y-3">
              <h2 id="planned-h" className="font-display text-xl font-black">
                Planned
              </h2>
              <p className="text-sm text-muted-foreground">
                These pathways are being prepared and have no lessons yet.
              </p>
              <ul className="grid gap-3 lg:grid-cols-2">
                {planned.map((p) => (
                  <li key={p.id} className="flex">
                    <PathwayCard pathway={p} progress={undefined} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
