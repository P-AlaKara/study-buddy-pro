import { useId, type KeyboardEvent } from "react";
import type { DiagramDef, DiagramShape, DiagramTone } from "../../diagrams/schema";

/**
 * Renders a data-driven schematic. Regions can be selectable (identify_image_region), anchors
 * can carry numbered markers (label_anchors), and every name can be hidden for retrieval — then
 * regions get neutral accessible names ("Region 3") so nothing leaks to screen readers either.
 */

const TONE: Record<DiagramTone, { fill: string; stroke: string }> = {
  skin: { fill: "oklch(0.86 0.04 60)", stroke: "oklch(0.7 0.05 55)" },
  fat: { fill: "oklch(0.93 0.07 95)", stroke: "oklch(0.8 0.08 90)" },
  fascia: { fill: "oklch(0.95 0.01 250)", stroke: "oklch(0.7 0.03 250)" },
  muscle: { fill: "oklch(0.72 0.11 20)", stroke: "oklch(0.55 0.12 20)" },
  "muscle-deep": { fill: "oklch(0.8 0.08 25)", stroke: "oklch(0.62 0.1 25)" },
  bone: { fill: "oklch(0.94 0.03 85)", stroke: "oklch(0.72 0.04 80)" },
  ligament: { fill: "oklch(0.97 0.01 220)", stroke: "oklch(0.6 0.04 230)" },
  artery: { fill: "oklch(0.62 0.2 25)", stroke: "oklch(0.48 0.2 25)" },
  vein: { fill: "oklch(0.58 0.13 255)", stroke: "oklch(0.45 0.13 255)" },
  nerve: { fill: "oklch(0.88 0.15 95)", stroke: "oklch(0.68 0.14 90)" },
  lymph: { fill: "oklch(0.85 0.09 145)", stroke: "oklch(0.6 0.1 150)" },
  space: { fill: "oklch(0.9 0.05 300 / 0.55)", stroke: "oklch(0.6 0.1 300)" },
  hernia: { fill: "oklch(0.86 0.08 340 / 0.85)", stroke: "oklch(0.55 0.15 340)" },
  "zone-a": { fill: "oklch(0.86 0.09 300)", stroke: "oklch(0.6 0.1 300)" },
  "zone-b": { fill: "oklch(0.88 0.09 200)", stroke: "oklch(0.6 0.09 210)" },
  "zone-c": { fill: "oklch(0.92 0.04 90)", stroke: "oklch(0.7 0.05 90)" },
};

export interface DiagramViewProps {
  diagram: DiagramDef;
  showLabels: boolean;
  highlight?: string[];
  /** Shapes revealed even though they are normally hidden (e.g. after a case is answered). */
  reveal?: string[];
  /** Selectable regions (identify_image_region). */
  selectable?: boolean;
  selected?: string | null;
  /** Region-level result after checking: correct target / the student's wrong choice. */
  correctRegion?: string | null;
  wrongRegion?: string | null;
  onSelect?: (id: string) => void;
  /** Numbered anchors (label_anchors): anchor id → number, and optional revealed text. */
  markers?: { anchorId: string; n: number; text?: string | undefined; state?: "right" | "wrong" }[];
}

export function DiagramView({
  diagram: d,
  showLabels,
  highlight = [],
  reveal = [],
  selectable,
  selected,
  correctRegion,
  wrongRegion,
  onSelect,
  markers = [],
}: DiagramViewProps) {
  const titleId = useId();
  const regions = d.shapes.filter((s) => s.role === "region");
  const neutral = (s: DiagramShape) => `Region ${regions.indexOf(s) + 1}`;
  const accessibleName = (s: DiagramShape) => (showLabels && s.label ? s.label : neutral(s));
  const key = (s: DiagramShape) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect?.(s.id);
    }
  };
  const [w, h] = d.viewBox;
  return (
    <figure className="gw-diagram" aria-labelledby={titleId}>
      <figcaption id={titleId} className="gw-diagram-cap">
        <strong>{showLabels ? d.title : "Schematic"}</strong>
        <span>{d.view} · schematic, not to scale</span>
      </figcaption>
      <div className="gw-diagram-frame">
        <span className="gw-orient top">{d.orientation.top}</span>
        <span className="gw-orient bottom">{d.orientation.bottom}</span>
        <span className="gw-orient left">{d.orientation.left}</span>
        <span className="gw-orient right">{d.orientation.right}</span>
        <svg viewBox={`0 0 ${w} ${h}`} role="group" aria-label={d.description}>
          {d.shapes.map((s) => {
            if (s.onlyWhenHighlighted && !highlight.includes(s.id) && !reveal.includes(s.id))
              return null;
            const tone = TONE[s.tone];
            const emph = highlight.includes(s.id);
            const isSel = selected === s.id;
            const result =
              correctRegion === s.id ? "right" : wrongRegion === s.id ? "wrong" : undefined;
            const interactive = selectable && s.role === "region";
            const common = {
              d: s.d,
              className: "gw-shape",
              "data-emph": emph || undefined,
              "data-selected": isSel || undefined,
              "data-result": result,
              strokeDasharray: s.dashed ? "6 4" : undefined,
            };
            const el = s.stroke ? (
              <g key={s.id}>
                {/* Wide transparent hit area for thin lines. */}
                {interactive && (
                  <path
                    d={s.d}
                    stroke="transparent"
                    strokeWidth={Math.max(18, s.stroke + 12)}
                    fill="none"
                  />
                )}
                <path
                  {...common}
                  fill="none"
                  stroke={tone.fill}
                  strokeWidth={s.stroke}
                  strokeLinecap="round"
                />
              </g>
            ) : (
              <path
                key={s.id}
                {...common}
                fill={tone.fill}
                stroke={tone.stroke}
                strokeWidth={1.6}
              />
            );
            if (!interactive)
              return (
                <g key={s.id} aria-hidden>
                  {el}
                </g>
              );
            return (
              <g
                key={s.id}
                role="button"
                tabIndex={0}
                aria-label={accessibleName(s)}
                aria-pressed={isSel}
                className="gw-region"
                onClick={() => onSelect?.(s.id)}
                onKeyDown={key(s)}
              >
                {el}
              </g>
            );
          })}
          {showLabels &&
            d.shapes.map((s) =>
              s.label &&
              s.labelAt &&
              (!s.onlyWhenHighlighted || highlight.includes(s.id) || reveal.includes(s.id)) ? (
                <text
                  key={`t-${s.id}`}
                  x={s.labelAt[0]}
                  y={s.labelAt[1]}
                  textAnchor={s.labelAlign ?? "middle"}
                  className="gw-diagram-label"
                  data-emph={highlight.includes(s.id) || undefined}
                  aria-hidden
                >
                  {s.label}
                </text>
              ) : null,
            )}
          {markers.map((m) => {
            const a = d.anchors.find((x) => x.id === m.anchorId);
            if (!a) return null;
            return (
              <g key={m.anchorId} className="gw-anchor" data-state={m.state} aria-hidden>
                <circle cx={a.x} cy={a.y} r={13} />
                <text x={a.x} y={a.y + 4.5} textAnchor="middle">
                  {m.n}
                </text>
                {m.text && (
                  <text x={a.x + 18} y={a.y + 4.5} className="gw-anchor-text">
                    {m.text}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </figure>
  );
}
