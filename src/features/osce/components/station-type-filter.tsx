import { Link } from "@tanstack/react-router";
import type { AnyOsceStation } from "../catalog";
import { STATION_TYPE_META, STATION_TYPE_ORDER } from "./station-type-meta";

const FILTER_CLASS =
  "inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-bold hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 aria-[current=page]:border-foreground aria-[current=page]:bg-foreground aria-[current=page]:text-background";

export function OsceStationTypeFilter({ scenarios }: { scenarios: readonly AnyOsceStation[] }) {
  if (!scenarios.length) return null;

  return (
    <nav
      aria-label="Filter by station type"
      data-osce-tour="hub-types"
      className="flex flex-wrap gap-2"
    >
      <Link to="/osce" activeOptions={{ exact: true }} className={FILTER_CLASS}>
        All station types <span className="text-xs tabular-nums">{scenarios.length}</span>
      </Link>
      {STATION_TYPE_ORDER.map((type) => {
        const count = scenarios.filter((station) => station.type === type).length;
        if (!count) return null;
        return (
          <Link
            key={type}
            to="/osce/library/$stationType"
            params={{ stationType: type }}
            activeOptions={{ exact: true }}
            className={FILTER_CLASS}
          >
            {STATION_TYPE_META[type].label} <span className="text-xs tabular-nums">{count}</span>
          </Link>
        );
      })}
    </nav>
  );
}
