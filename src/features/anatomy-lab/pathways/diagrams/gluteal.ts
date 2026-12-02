import type { DiagramDef } from "./schema";

/**
 * Schematics for the gluteal region module (right side, posterior views). Original Medley
 * drawings: simplified, not to scale, drafted from the standard descriptions in the module's
 * sources.
 */

const RIGHTS =
  "Original schematic drawn for Medley (no third-party artwork); © Medley, for use in Medley.";
const SOURCES = ["moore-coa", "gray-anatomy", "medley-schematics"];

/** Posterior view of the right hemipelvis: the sciatic foramina and what passes through them. */
export const GLUTEAL_FORAMINA: DiagramDef = {
  id: "gluteal-foramina",
  title: "Sciatic foramina, posterior view (right)",
  description:
    "Schematic posterior view of the right half of the pelvis and upper femur, showing two ligaments running from the sacrum to the ischium, the two openings they create, a muscle and a tendon passing out to the femur, and several nerves emerging from the pelvis.",
  view: "Posterior view, right gluteal region",
  viewBox: [440, 440],
  orientation: { top: "Superior", bottom: "Inferior", left: "Medial", right: "Lateral" },
  shapes: [
    {
      id: "hip-bone",
      role: "decor",
      tone: "bone",
      d: "M124 40 Q260 0 392 46 Q402 110 372 170 Q340 220 318 250 L300 340 Q292 378 258 376 Q236 372 234 344 Q236 318 226 302 Q212 284 192 266 L184 262 Q186 236 176 210 Q160 160 132 122 Z",
      label: "Hip bone",
      labelAt: [330, 70],
    },
    {
      id: "sacrum",
      role: "decor",
      tone: "bone",
      d: "M20 30 L124 40 L132 122 Q136 200 120 280 L86 330 L56 330 Q34 200 20 30 Z",
      label: "Sacrum",
      labelAt: [74, 120],
    },
    {
      id: "coccyx",
      role: "decor",
      tone: "bone",
      d: "M58 332 L84 332 L78 372 L64 372 Z",
    },
    {
      id: "femur",
      role: "decor",
      tone: "bone",
      d: "M338 196 Q372 178 404 186 Q424 200 418 232 L412 252 L414 440 L370 440 L372 262 Q350 244 338 222 Z",
      label: "Greater trochanter",
      labelAt: [396, 160],
    },
    {
      id: "greater-sciatic-foramen",
      role: "region",
      tone: "space",
      d: "M134 124 Q160 162 176 210 Q184 236 192 256 L126 240 Q138 180 134 124 Z",
      label: "Greater sciatic foramen",
      labelAt: [120, 224],
      labelAlign: "end",
    },
    {
      id: "lesser-sciatic-foramen",
      role: "region",
      tone: "space",
      d: "M194 272 Q216 292 228 310 Q238 328 242 344 Q198 318 128 290 L118 284 Z",
      label: "Lesser sciatic foramen",
      labelAt: [250, 318],
      labelAlign: "start",
    },
    {
      id: "sacrospinous-ligament",
      role: "region",
      tone: "ligament",
      d: "M126 240 L198 258 L194 272 L118 284 Z",
      label: "Sacrospinous ligament",
      labelAt: [12, 262],
      labelAlign: "start",
    },
    {
      id: "sacrotuberous-ligament",
      role: "region",
      tone: "ligament",
      d: "M112 292 Q196 318 246 346 L240 360 Q170 346 96 326 Z",
      label: "Sacrotuberous ligament",
      labelAt: [150, 392],
      labelAlign: "middle",
    },
    {
      id: "piriformis",
      role: "region",
      tone: "muscle",
      d: "M130 150 Q230 152 392 192 L394 206 Q234 188 132 200 Z",
      label: "Piriformis",
      labelAt: [300, 186],
    },
    {
      id: "obturator-internus",
      role: "region",
      tone: "muscle-deep",
      d: "M214 290 Q300 262 392 222 L396 240 Q304 284 222 314 Z",
      label: "Obturator internus",
      labelAt: [346, 280],
      labelAlign: "middle",
    },
    {
      id: "superior-gluteal-nerve",
      role: "decor",
      tone: "nerve",
      stroke: 6,
      d: "M148 132 Q200 116 250 112 Q300 108 344 122",
      label: "Superior gluteal nerve",
      labelAt: [250, 104],
    },
    {
      id: "pudendal-nerve",
      role: "region",
      tone: "nerve",
      stroke: 5,
      d: "M148 204 Q166 236 184 260 Q196 280 180 300 Q160 316 132 328",
      label: "Pudendal nerve",
      labelAt: [104, 306],
      labelAlign: "end",
    },
    {
      id: "sciatic-nerve",
      role: "region",
      tone: "nerve",
      stroke: 13,
      d: "M168 204 C204 230 252 262 286 300 C300 330 306 380 310 440",
      label: "Sciatic nerve",
      labelAt: [318, 380],
      labelAlign: "start",
    },
  ],
  anchors: [
    { id: "greater-foramen", x: 160, y: 226, label: "Greater sciatic foramen" },
    { id: "lesser-foramen", x: 206, y: 300, label: "Lesser sciatic foramen" },
    { id: "sacrospinous", x: 150, y: 262, label: "Sacrospinous ligament" },
    { id: "sacrotuberous", x: 168, y: 330, label: "Sacrotuberous ligament" },
  ],
  sourceIds: SOURCES,
  status: "draft",
  rights: RIGHTS,
};

/** Posterior view of the right buttock divided into quadrants (injection anatomy). */
export const GLUTEAL_QUADRANTS: DiagramDef = {
  id: "gluteal-quadrants",
  title: "Quadrants of the buttock, posterior view (right)",
  description:
    "Schematic posterior view of the right buttock divided into four quadrants by a vertical and a horizontal line, with the upper and lower limits of the region marked.",
  view: "Posterior view, right buttock",
  viewBox: [360, 380],
  orientation: { top: "Superior", bottom: "Inferior", left: "Medial", right: "Lateral" },
  shapes: [
    {
      id: "outline",
      role: "decor",
      tone: "skin",
      d: "M30 40 Q180 10 320 50 Q350 160 334 250 Q304 330 190 352 Q90 358 38 322 Q22 200 30 40 Z",
    },
    {
      id: "superomedial",
      role: "region",
      tone: "zone-c",
      d: "M34 46 Q100 26 180 22 L180 185 L28 185 Q26 110 34 46 Z",
      label: "Superomedial",
      labelAt: [104, 120],
    },
    {
      id: "superolateral",
      role: "region",
      tone: "zone-c",
      d: "M180 22 Q262 26 316 54 Q340 110 342 185 L180 185 Z",
      label: "Superolateral",
      labelAt: [258, 120],
    },
    {
      id: "inferolateral",
      role: "region",
      tone: "zone-c",
      d: "M180 185 L342 185 Q340 248 304 306 Q256 342 180 350 Z",
      label: "Inferolateral",
      labelAt: [258, 258],
    },
    {
      id: "inferomedial",
      role: "region",
      tone: "zone-c",
      d: "M180 185 L180 350 Q96 354 42 320 Q26 252 28 185 Z",
      label: "Inferomedial",
      labelAt: [104, 258],
    },
    {
      id: "iliac-crest",
      role: "decor",
      tone: "bone",
      stroke: 7,
      d: "M40 46 Q180 14 316 54",
      label: "Iliac crest",
      labelAt: [180, 12],
    },
    {
      id: "gluteal-fold",
      role: "decor",
      tone: "skin",
      stroke: 4,
      d: "M44 322 Q120 352 214 346",
      label: "Gluteal fold",
      labelAt: [128, 374],
    },
    {
      id: "natal-cleft",
      role: "decor",
      tone: "skin",
      stroke: 4,
      d: "M30 60 Q26 200 40 320",
    },
    {
      id: "dividing-lines",
      role: "decor",
      tone: "fascia",
      stroke: 2,
      dashed: true,
      d: "M180 18 V352 M24 185 H344",
    },
    {
      id: "sciatic-path",
      role: "decor",
      tone: "nerve",
      stroke: 10,
      onlyWhenHighlighted: true,
      d: "M120 168 Q150 222 172 262 Q186 300 188 352",
      label: "Sciatic nerve",
      labelAt: [96, 214],
      labelAlign: "end",
    },
  ],
  anchors: [],
  sourceIds: SOURCES,
  status: "draft",
  rights: RIGHTS,
};

export const GLUTEAL_DIAGRAMS: DiagramDef[] = [GLUTEAL_FORAMINA, GLUTEAL_QUADRANTS];
