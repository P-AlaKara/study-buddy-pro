import { useState } from "react";
import { ArrowRight, Loader2, Search } from "lucide-react";
import type { Side } from "../catalog/regions";

/**
 * Landing navigation: a lightweight SVG figure with selectable regions. It never loads geometry —
 * it only chooses which regional scene to open.
 *
 * Anatomical left and right are the SUBJECT's: in the anterior view the subject's right limb is
 * on the viewer's left; in the posterior view it is on the viewer's right.
 */

export interface BodyMapChoice {
  regionId: string;
  side?: Side;
}

interface Shape {
  key: string;
  label: string;
  choice: BodyMapChoice;
  d: string;
}

// Figure drawn in a 200×460 box, viewer's-left → viewer's-right.
const HEAD = "M100 12c14 0 24 11 24 28s-9 32-24 32-24-15-24-32 10-28 24-28z";
const NECK = "M89 70h22l3 22H86z";
const THORAX = "M60 96q40-14 80 0l3 24q-3 30-7 52H64q-4-22-7-52z";
const ABDOMEN = "M64 172h72q3 26 0 52H64q-3-26 0-52z";
const PELVIS = "M64 224h72q5 18 0 34l-24 14q-12 6-24 0l-24-14q-5-16 0-34z";
const TRUNK_BACK = "M60 96q40-14 80 0l3 24q-1 56-7 104H64q-6-48-7-104z";
const ARM_VIEWER_LEFT =
  "M58 98q-15 4-19 26l-5 64q-4 40-8 72q-2 16 5 21q8 3 10-12l6-42q6-32 8-56l4-44z";
const LEG_VIEWER_LEFT =
  "M64 258l35 15q0 28-2 58l-3 50q-2 30-2 48q0 12-10 13H70q-5-6 2-14q2-18 0-48l-4-50q-7-40-4-72z";
const BUTTOCK_VIEWER_LEFT = "M64 224h36v48q-12 6-24 0l-12-14q-5-16 0-34z";

const mirror = (d: string) =>
  // Mirror x about the figure's midline (x = 100). Coordinates in these paths come in pairs
  // after each command; relative commands only mirror their x deltas.
  d.replace(/([MLHQqlhmczs])([^MLHQqlhmczs]*)/g, (_, cmd: string, args: string) => {
    const nums = args
      .trim()
      .split(/[\s,]+|(?=-)/)
      .filter(Boolean)
      .map(Number);
    if (!nums.length) return cmd;
    const abs = cmd === cmd.toUpperCase();
    const out = nums.map((v, i) => {
      if (cmd === "H" || cmd === "h") return abs ? 200 - v : -v;
      if (i % 2 === 0) return abs ? 200 - v : -v;
      return v;
    });
    return cmd + out.join(" ");
  });

const ANTERIOR: Shape[] = [
  { key: "head", label: "Head and neck", choice: { regionId: "head-neck" }, d: `${HEAD} ${NECK}` },
  { key: "thorax", label: "Thorax", choice: { regionId: "thorax" }, d: THORAX },
  { key: "abdomen", label: "Abdomen", choice: { regionId: "abdomen" }, d: ABDOMEN },
  { key: "pelvis", label: "Pelvis and perineum", choice: { regionId: "pelvis" }, d: PELVIS },
  // Anterior view: the subject's RIGHT limbs are drawn on the viewer's left.
  {
    key: "ul-r",
    label: "Right upper limb",
    choice: { regionId: "upper-limb", side: "right" },
    d: ARM_VIEWER_LEFT,
  },
  {
    key: "ul-l",
    label: "Left upper limb",
    choice: { regionId: "upper-limb", side: "left" },
    d: mirror(ARM_VIEWER_LEFT),
  },
  {
    key: "ll-r",
    label: "Right lower limb",
    choice: { regionId: "lower-limb", side: "right" },
    d: LEG_VIEWER_LEFT,
  },
  {
    key: "ll-l",
    label: "Left lower limb",
    choice: { regionId: "lower-limb", side: "left" },
    d: mirror(LEG_VIEWER_LEFT),
  },
];

const POSTERIOR: Shape[] = [
  { key: "head", label: "Head and neck", choice: { regionId: "head-neck" }, d: `${HEAD} ${NECK}` },
  { key: "back", label: "Back and vertebral column", choice: { regionId: "back" }, d: TRUNK_BACK },
  // Posterior view: the subject's LEFT side is on the viewer's left.
  {
    key: "glut-l",
    label: "Left gluteal region",
    choice: { regionId: "ll-gluteal", side: "left" },
    d: BUTTOCK_VIEWER_LEFT,
  },
  {
    key: "glut-r",
    label: "Right gluteal region",
    choice: { regionId: "ll-gluteal", side: "right" },
    d: mirror(BUTTOCK_VIEWER_LEFT),
  },
  {
    key: "ul-l",
    label: "Left upper limb",
    choice: { regionId: "upper-limb", side: "left" },
    d: ARM_VIEWER_LEFT,
  },
  {
    key: "ul-r",
    label: "Right upper limb",
    choice: { regionId: "upper-limb", side: "right" },
    d: mirror(ARM_VIEWER_LEFT),
  },
  {
    key: "ll-l",
    label: "Left lower limb",
    choice: { regionId: "lower-limb", side: "left" },
    d: LEG_VIEWER_LEFT,
  },
  {
    key: "ll-r",
    label: "Right lower limb",
    choice: { regionId: "lower-limb", side: "right" },
    d: mirror(LEG_VIEWER_LEFT),
  },
];

/** Figure shapes (200×460 box), reused for small pathway illustrations. */
export const BODY_FIGURE = { anterior: ANTERIOR, posterior: POSTERIOR } as const;

const LIST: {
  label: string;
  choices: { label: string; choice: BodyMapChoice; shape: string }[];
}[] = [
  {
    label: "Head and neck",
    choices: [{ label: "Head and neck", choice: { regionId: "head-neck" }, shape: "head" }],
  },
  {
    label: "Thorax",
    choices: [{ label: "Thorax", choice: { regionId: "thorax" }, shape: "thorax" }],
  },
  {
    label: "Abdomen",
    choices: [{ label: "Abdomen", choice: { regionId: "abdomen" }, shape: "abdomen" }],
  },
  {
    label: "Pelvis and perineum",
    choices: [{ label: "Pelvis and perineum", choice: { regionId: "pelvis" }, shape: "pelvis" }],
  },
  {
    label: "Upper limb",
    choices: [
      { label: "Right", choice: { regionId: "upper-limb", side: "right" }, shape: "ul-r" },
      { label: "Left", choice: { regionId: "upper-limb", side: "left" }, shape: "ul-l" },
    ],
  },
  {
    label: "Lower limb",
    choices: [
      { label: "Right", choice: { regionId: "lower-limb", side: "right" }, shape: "ll-r" },
      { label: "Left", choice: { regionId: "lower-limb", side: "left" }, shape: "ll-l" },
    ],
  },
  {
    label: "Back and vertebral column",
    choices: [{ label: "Back and vertebral column", choice: { regionId: "back" }, shape: "back" }],
  },
];

export function BodyMap({
  ready,
  onChoose,
  onBrowseSystems,
  onSearch,
  onNeuro,
  compact = false,
}: {
  ready: boolean;
  onChoose: (c: BodyMapChoice) => void;
  onBrowseSystems: () => void;
  onSearch: () => void;
  onNeuro: () => void;
  /** Phones and tablets: a search field on top, figure and list side by side. */
  compact?: boolean;
}) {
  const [view, setView] = useState<"anterior" | "posterior">("anterior");
  const [hot, setHot] = useState<string | null>(null);
  const shapes = view === "anterior" ? ANTERIOR : POSTERIOR;
  const choose = (c: BodyMapChoice) => {
    if (ready) onChoose(c);
  };
  const hotLabel = shapes.find((s) => s.key === hot)?.label;

  return (
    <section
      className="al-bodymap"
      aria-labelledby="al-bodymap-title"
      data-compact={compact || undefined}
    >
      <div className="al-bodymap-intro">
        <p className="al-eyebrow">Free exploration</p>
        <h2 id="al-bodymap-title">Where would you like to start?</h2>
        <p className="al-bodymap-sub">
          {compact
            ? "Tap a region on the figure or choose one from the list."
            : "Choose a body region, or browse by system and search from the panel."}
        </p>
      </div>
      {compact && (
        <button type="button" className="al-bodymap-search" onClick={onSearch}>
          <Search size={17} aria-hidden />
          <span>Search any structure, e.g. “kneecap”</span>
        </button>
      )}
      <div className="al-bodymap-body">
        <figure className="al-bodymap-figure">
          <div className="al-seg" role="group" aria-label="Body map view">
            {(["anterior", "posterior"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => {
                  setView(v);
                  setHot(null);
                }}
              >
                {v === "anterior" ? "Anterior" : "Posterior"}
              </button>
            ))}
          </div>
          <svg
            viewBox="0 0 200 460"
            className="al-bodymap-svg"
            role="group"
            aria-label={`${view === "anterior" ? "Anterior" : "Posterior"} body map. Select a region to explore.`}
          >
            {shapes.map((s) => (
              <path
                key={s.key}
                d={s.d}
                role="button"
                tabIndex={ready ? 0 : -1}
                aria-label={s.label}
                aria-disabled={!ready}
                data-hot={hot === s.key}
                className="al-bodymap-region"
                onMouseEnter={() => setHot(s.key)}
                onMouseLeave={() => setHot((h) => (h === s.key ? null : h))}
                onFocus={() => setHot(s.key)}
                onBlur={() => setHot((h) => (h === s.key ? null : h))}
                onClick={() => choose(s.choice)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    choose(s.choice);
                  }
                }}
              >
                <title>{s.label}</title>
              </path>
            ))}
            {/* Subject-side markers so anatomical left/right is never ambiguous. */}
            <text x="14" y="150" className="al-bodymap-side">
              {view === "anterior" ? "R" : "L"}
            </text>
            <text x="186" y="150" className="al-bodymap-side" textAnchor="end">
              {view === "anterior" ? "L" : "R"}
            </text>
          </svg>
          <figcaption className="al-bodymap-caption" aria-live="polite">
            {hotLabel ??
              (view === "anterior"
                ? "Anterior view · subject's right on your left"
                : "Posterior view · subject's right on your right")}
          </figcaption>
        </figure>

        <div className="al-bodymap-list">
          {!ready && (
            <p className="al-bodymap-wait" role="status">
              <Loader2 size={15} className="al-spin" /> Preparing the anatomy catalogue…
            </p>
          )}
          <ul>
            {LIST.map((row) => (
              <li key={row.label}>
                {row.choices.length === 1 ? (
                  <button
                    type="button"
                    className="al-bodymap-item"
                    disabled={!ready}
                    data-hot={hot === row.choices[0]!.shape}
                    onMouseEnter={() => setHot(row.choices[0]!.shape)}
                    onMouseLeave={() => setHot(null)}
                    onFocus={() => setHot(row.choices[0]!.shape)}
                    onBlur={() => setHot(null)}
                    onClick={() => choose(row.choices[0]!.choice)}
                  >
                    {row.label}
                    <ArrowRight size={15} />
                  </button>
                ) : (
                  <div className="al-bodymap-item split">
                    <span>{row.label}</span>
                    <span className="al-bodymap-sides">
                      {row.choices.map((c) => (
                        <button
                          key={c.label}
                          type="button"
                          disabled={!ready}
                          aria-label={`${c.label} ${row.label.toLowerCase()}`}
                          onMouseEnter={() => setHot(c.shape)}
                          onMouseLeave={() => setHot(null)}
                          onFocus={() => setHot(c.shape)}
                          onBlur={() => setHot(null)}
                          onClick={() => choose(c.choice)}
                        >
                          {c.label}
                        </button>
                      ))}
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="al-bodymap-more">
            <button type="button" onClick={onNeuro} disabled={!ready}>
              Neuroanatomy
            </button>
            <button type="button" onClick={onBrowseSystems}>
              Browse systems
            </button>
            {!compact && (
              <button type="button" onClick={onSearch}>
                Search
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
