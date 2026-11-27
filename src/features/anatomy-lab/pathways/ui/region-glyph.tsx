import { BODY_FIGURE } from "../../ui/body-map";
import type { PathwayDef } from "../schema";

/**
 * Pastel pathway illustration: the Anatomy Lab body figure with the pathway's region tinted.
 * Decorative (the card text names the region), so it is hidden from assistive technology.
 */
const HIGHLIGHT: Record<
  PathwayDef["illustration"],
  { view: "anterior" | "posterior"; keys: string[] }
> = {
  "lower-limb": { view: "anterior", keys: ["ll-r", "ll-l"] },
  "upper-limb": { view: "anterior", keys: ["ul-r", "ul-l"] },
  thorax: { view: "anterior", keys: ["thorax"] },
  "abdomen-pelvis": { view: "anterior", keys: ["abdomen", "pelvis"] },
  "head-neck": { view: "anterior", keys: ["head"] },
  back: { view: "posterior", keys: ["back"] },
  neuro: { view: "anterior", keys: ["head"] },
};

export function RegionGlyph({
  region,
  tint = "var(--lavender)",
  className,
}: {
  region: PathwayDef["illustration"];
  tint?: string;
  className?: string;
}) {
  const { view, keys } = HIGHLIGHT[region];
  const shapes = BODY_FIGURE[view];
  return (
    <svg viewBox="20 0 160 470" className={className} aria-hidden focusable="false">
      {shapes.map((s) => {
        const on = keys.includes(s.key);
        return (
          <path
            key={s.key}
            d={s.d}
            fill={on ? tint : "oklch(1 0 0 / 0.75)"}
            stroke={on ? "oklch(0.45 0.06 290 / 0.55)" : "oklch(0.45 0.03 280 / 0.18)"}
            strokeWidth={on ? 3 : 2}
          />
        );
      })}
      {region === "neuro" && (
        <path
          d="M100 24c10 0 17 7 17 17 0 4-2 7-5 9 1 5-4 9-12 9s-13-4-12-9c-3-2-5-5-5-9 0-10 7-17 17-17z"
          fill="oklch(0.6 0.12 330 / 0.55)"
        />
      )}
    </svg>
  );
}
