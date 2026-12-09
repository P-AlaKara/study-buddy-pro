import { Link } from "@tanstack/react-router";
import { Check, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AnyOsceStation } from "../catalog";
import type { OsceStationType } from "../schema";
import { STATION_TYPE_META, STATION_TYPE_ORDER } from "./station-type-meta";

const ITEM_CLASS = "min-h-10 cursor-pointer justify-between gap-4 rounded-lg px-2.5 text-sm";

/**
 * Station-type switcher for a station-type library. Each choice is a library page;
 * the specialty and difficulty carry over in the URL.
 */
export function OsceStationTypeFilter({
  scenarios,
  current,
}: {
  /** Scenarios in scope across all station types (already narrowed by specialty). */
  scenarios: readonly AnyOsceStation[];
  /** The station type being browsed. */
  current: OsceStationType;
}) {
  if (!scenarios.length) return null;
  const types = STATION_TYPE_ORDER.map((type) => ({
    type,
    count: scenarios.filter((station) => station.type === type).length,
  })).filter(({ type, count }) => count > 0 || type === current);

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-black transition-colors hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-offset-2 data-[state=open]:border-foreground/30">
        <span className="font-bold text-muted-foreground">Station type:</span>
        <span className="max-w-[12rem] truncate">{STATION_TYPE_META[current].label}</span>
        <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-64 rounded-xl p-1.5">
        {types.map(({ type, count }) => (
          <DropdownMenuItem
            key={type}
            asChild
            className={`${ITEM_CLASS} ${type === current ? "font-extrabold" : "font-semibold"}`}
          >
            <Link
              to="/osce/library/$stationType"
              params={{ stationType: type }}
              aria-current={type === current ? "page" : undefined}
            >
              <span>{STATION_TYPE_META[type].label}</span>
              <span className="inline-flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                {count}
                {type === current && (
                  <Check className="size-4 text-foreground" aria-hidden="true" />
                )}
              </span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The same choices as a list, for the compact (below `lg`) filters sheet. */
export function OsceStationTypeList({
  scenarios,
  current,
}: {
  scenarios: readonly AnyOsceStation[];
  current: OsceStationType;
}) {
  if (!scenarios.length) return null;
  const types = STATION_TYPE_ORDER.map((type) => ({
    type,
    count: scenarios.filter((station) => station.type === type).length,
  })).filter(({ type, count }) => count > 0 || type === current);
  return (
    <ul className="space-y-1.5">
      {types.map(({ type, count }) => {
        const meta = STATION_TYPE_META[type];
        const Icon = meta.icon;
        const selected = type === current;
        return (
          <li key={type}>
            <Link
              to="/osce/library/$stationType"
              params={{ stationType: type }}
              aria-current={selected ? "page" : undefined}
              className={`flex min-h-12 items-center gap-3 rounded-2xl px-3 py-2 text-sm ${selected ? "bg-pink-soft font-black" : "bg-muted/60 font-bold"}`}
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-xl ${meta.tile}`}
                aria-hidden="true"
              >
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">{meta.label}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{count}</span>
              {selected && <Check className="size-4 shrink-0" aria-hidden="true" />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
