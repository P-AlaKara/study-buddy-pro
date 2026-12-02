import type { DiagramDef } from "./schema";

/**
 * Schematics for the popliteal fossa and knee joint module (right knee). Original Medley
 * drawings: simplified, not to scale, drafted from the standard descriptions in the module's
 * sources.
 */

const RIGHTS =
  "Original schematic drawn for Medley (no third-party artwork); © Medley, for use in Medley.";
const SOURCES = ["moore-coa", "gray-anatomy", "medley-schematics"];

/**
 * The right tibial plateau seen from above, anterior at the top. Looking down with the front of
 * the knee at the top of the page, the subject's right — the lateral side of the right knee — is
 * on the right.
 */
export const TIBIAL_PLATEAU: DiagramDef = {
  id: "tibial-plateau",
  title: "Tibial plateau, superior view (right)",
  description:
    "Schematic view looking down on the top of the right tibia, front at the top, showing two crescent-shaped cartilages on the two condyles and two attachment areas between them, with a ligament along one edge.",
  view: "Superior view, right tibia",
  viewBox: [420, 320],
  orientation: { top: "Anterior", bottom: "Posterior", left: "Medial", right: "Lateral" },
  shapes: [
    {
      id: "patellar-ligament",
      role: "decor",
      tone: "ligament",
      d: "M188 44 L232 44 L228 10 L192 10 Z",
      label: "Patellar ligament",
      labelAt: [244, 26],
      labelAlign: "start",
    },
    {
      id: "plateau",
      role: "decor",
      tone: "bone",
      d: "M40 150 Q40 60 140 50 Q210 42 280 50 Q382 60 384 150 Q384 230 300 262 Q262 276 226 262 L210 246 L194 262 Q158 276 120 262 Q40 236 40 150 Z",
    },
    {
      id: "mcl",
      role: "decor",
      tone: "ligament",
      d: "M30 112 L44 112 L44 204 L30 204 Z",
      label: "Medial collateral ligament",
      labelAt: [24, 230],
      labelAlign: "start",
    },
    {
      id: "medial-meniscus",
      role: "region",
      tone: "fascia",
      d: "M150 68 Q66 70 58 150 Q62 234 156 250 L172 228 Q90 214 86 150 Q90 96 158 92 Z",
      label: "Medial meniscus",
      labelAt: [120, 150],
    },
    {
      id: "lateral-meniscus",
      role: "region",
      tone: "fascia",
      d: "M262 104 Q300 76 342 98 Q376 130 364 188 Q332 228 282 214 Q248 198 250 166 L272 164 Q276 190 298 192 Q338 190 344 150 Q338 112 298 108 Q282 112 276 124 Z",
      label: "Lateral meniscus",
      labelAt: [306, 154],
    },
    {
      id: "acl-attachment",
      role: "region",
      tone: "zone-a",
      d: "M190 108 a20 12 0 1 0 40 0 a20 12 0 1 0 -40 0 Z",
      label: "ACL",
      labelAt: [210, 88],
    },
    {
      id: "pcl-attachment",
      role: "region",
      tone: "zone-b",
      d: "M192 236 a18 11 0 1 0 36 0 a18 11 0 1 0 -36 0 Z",
      label: "PCL",
      labelAt: [210, 222],
    },
    {
      id: "popliteus-tendon",
      role: "decor",
      tone: "muscle",
      d: "M352 214 L380 240 L370 250 L344 224 Z",
      label: "Popliteus tendon",
      labelAt: [374, 274],
    },
  ],
  anchors: [
    { id: "medial-meniscus", x: 74, y: 176, label: "Medial meniscus" },
    { id: "lateral-meniscus", x: 354, y: 150, label: "Lateral meniscus" },
    { id: "acl", x: 210, y: 108, label: "ACL attachment" },
    { id: "pcl", x: 210, y: 236, label: "PCL attachment" },
  ],
  sourceIds: SOURCES,
  status: "draft",
  rights: RIGHTS,
};

/** Anterior view of the flexed right knee with the patella removed. */
export const KNEE_LIGAMENTS: DiagramDef = {
  id: "knee-ligaments",
  title: "Ligaments of the knee, anterior view (right, flexed)",
  description:
    "Schematic anterior view of the flexed right knee with the kneecap removed, showing the femoral condyles, the top of the tibia and the head of the fibula, two ligaments crossing in the middle of the joint and one ligament on each side.",
  view: "Anterior view, right knee in flexion, patella removed",
  viewBox: [400, 420],
  orientation: { top: "Superior", bottom: "Inferior", left: "Lateral", right: "Medial" },
  shapes: [
    {
      id: "femur",
      role: "decor",
      tone: "bone",
      d: "M110 20 L290 20 L300 120 Q350 160 342 220 Q322 254 270 252 Q240 248 230 216 L218 184 L182 184 L170 216 Q160 248 130 252 Q78 254 58 220 Q50 160 100 120 Z",
      label: "Femur",
      labelAt: [200, 80],
    },
    {
      id: "tibia",
      role: "decor",
      tone: "bone",
      d: "M64 282 Q200 268 336 282 L338 304 Q300 322 290 362 L282 420 L150 420 L142 362 Q124 322 78 306 Z",
      label: "Tibia",
      labelAt: [214, 380],
    },
    {
      id: "fibula",
      role: "decor",
      tone: "bone",
      d: "M40 322 Q58 304 80 318 L72 420 L50 420 Z",
      label: "Fibula",
      labelAt: [60, 410],
    },
    {
      id: "lateral-meniscus",
      role: "decor",
      tone: "fascia",
      d: "M78 274 Q120 262 168 270 L164 282 Q122 278 82 286 Z",
    },
    {
      id: "medial-meniscus",
      role: "decor",
      tone: "fascia",
      d: "M232 270 Q280 262 324 274 L320 286 Q278 278 236 282 Z",
    },
    {
      id: "pcl",
      role: "region",
      tone: "zone-b",
      stroke: 16,
      d: "M194 290 L226 198",
      label: "Posterior cruciate",
      labelAt: [240, 168],
      labelAlign: "start",
    },
    {
      id: "acl",
      role: "region",
      tone: "zone-a",
      stroke: 14,
      d: "M214 278 L178 200",
      label: "Anterior cruciate",
      labelAt: [160, 168],
      labelAlign: "end",
    },
    {
      id: "mcl",
      role: "region",
      tone: "ligament",
      d: "M326 162 L350 170 L342 352 L318 346 Z",
      label: "Medial collateral",
      labelAt: [312, 236],
      labelAlign: "end",
    },
    {
      id: "lcl",
      role: "region",
      tone: "ligament",
      stroke: 10,
      d: "M74 178 L58 314",
      label: "Lateral collateral",
      labelAt: [86, 236],
      labelAlign: "start",
    },
  ],
  anchors: [],
  sourceIds: SOURCES,
  status: "draft",
  rights: RIGHTS,
};

export const KNEE_DIAGRAMS: DiagramDef[] = [TIBIAL_PLATEAU, KNEE_LIGAMENTS];
