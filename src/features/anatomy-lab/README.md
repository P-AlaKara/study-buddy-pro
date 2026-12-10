# Anatomy Lab — 3D Explorer (Free Anatomy Exploration)

A self-directed anatomy workspace built on the BodyParts3D 4.0 reference model — supplemented with
peripheral nerves, cranial nerves and the spinal cord from [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy)
— and an engine adapted from [Human Atlas](https://github.com/ashemag/human-atlas). Students start from a body map,
a region tree, the body systems or search; explore a regional scene in 3D; peel back layers; read
structured, type-aware information; follow related anatomy; and switch between assembled anatomy,
a spatial explosion and a component inventory. There is no required sequence and no progress
tracking.

Route: `/labs/anatomy/explore` (`src/routes/labs.anatomy.explore.tsx`, lazy). `/labs/anatomy` is
now the Anatomy Lab home, which also hosts **Guided Anatomy Pathways** — see
[`pathways/README.md`](./pathways/README.md). Feature flag: `VITE_ENABLE_ANATOMY_LAB` (enabled
unless `"false"`).

## Architecture

```text
anatomy-lab/
├── engine/          Renderer only — knows parts by index, nothing about regions or content
│   ├── scene.tsx            Three.js viewer (forwardRef → ViewerHandle)
│   ├── viewer-types.ts      Public renderer contract: props, handle, view presets, labels
│   ├── spatial-explode.ts   Spatial explosion offsets (pure)
│   ├── explosion-layout.ts  Component inventory grid (pure)
│   ├── anatomy.ts           Dataset types, system colours/overviews (upstream)
│   ├── model-download.ts    Gzip-aware chunk decoding (upstream)
│   └── pointer-tap.ts       Tap vs orbit/pinch discrimination (upstream)
├── catalog/         Canonical structures built from the manifest (pure)
│   ├── catalog.ts           Structures, groups, laterality, mesh mapping, lazy FMA groups
│   ├── regions.ts           Region tree + deterministic membership rules
│   ├── structure-types.ts   Type inference + upstream system corrections
│   └── search.ts            Local search index, synonyms, ranking
├── content/         Educational content, separate from geometry (pure)
│   ├── schema.ts            Record, relationship, source types
│   ├── templates.ts         Sections per structure type
│   ├── records.ts           Representative records (draft)
│   ├── sources.ts           Source registry
│   ├── resolve.ts           Record lookup (exact / same structure on either side / parent)
│   └── validate.ts          Publication checks against the dataset
├── data/            Shared, cached dataset + catalogue loader (explorer and pathways)
├── state/           Workspace state (pure reducer) and scene definitions
├── pathways/        Guided Anatomy Pathways (see pathways/README.md)
├── ui/              Panels, body map, viewport controls
├── anatomy-lab.tsx  Shell: data loading, reducer, camera intents, layout
└── anatomy-lab.css  Scoped dark workspace styles
```

Everything under `catalog/`, `content/` and `state/` is free of React and Three.js, so it is unit
tested in node and can be reused by future guided pathways or practice features.

### Identifiers

- **Canonical structure id** = the dataset's FMA concept id (`FMA70249`, right femoral artery).
  Stable, independent of display names and renderer indices.
- A concept with its own meshes is a **structure**; one without is a **group** (an organ such as
  the heart `FMA7088`, a left/right pair such as the femoral artery `FMA70248`, or a class such as
  "muscle of thigh"). Groups are materialised lazily (`getStructure`).
- Anatomy the dataset does not model uses a `jua:` id (`jua:femoral-nerve`). No FMA id or mesh
  mapping is ever invented. A record with `geometry: "components"` (the knee joint, the femoral
  triangle) is shown in 3D only through the modelled structures it lists.
- Mesh mapping: structure → BodyParts3D mesh ids (`FJ…`) → renderer part indices; asset version is
  the manifest `version` plus `packing`.

### Laterality

The dataset is Y-up, +Z anterior and **+X towards the subject's left**. A structure is labelled
left/right only when its name says so, a mirrored counterpart exists on the other side, and its
position agrees. Where the source name and position disagree (five structures, e.g. "Left flexor
pollicis brevis"), no side is shown and the technical details explain why. "Right/left" inside the
heart (right atrium, left coronary artery) names the heart's sides, not the body's, and never
produces a side label. In one-sided limb scenes, bilateral picks resolve to the scene's side.

### Regions

`catalog/regions.ts` defines the tree (head and neck, thorax, abdomen, pelvis and perineum, upper
limb, lower limb, back, neuroanatomy — with sub-regions, compartments, the femoral triangle and the
adductor canal). Membership uses only verified metadata: source names, the FMA groupings shipped in
the manifest, and mesh bounding boxes compared with landmarks measured from the dataset's own bones.
Curated scenes (compartments, femoral triangle, adductor canal) are explicit name lists; anything the
dataset lacks (the inguinal ligament, the femoral nerve) simply is not shown, and the text says so.
Every mesh except the whole-body skin belongs to at least one region (tested).

### Workspace state

`state/workspace.ts` is the single source of truth for the scene tree, information panel and viewer:
loaded scene, extra structures, selection and history, related highlight, group/structure visibility,
group/structure opacity (an individual override wins over its group), isolation (an overlay — exiting
restores the previous configuration exactly), mode, explosion amount, labels and the inventory filter.
`resolveRender()` turns it into per-part opacity/highlight arrays for the viewer. The live camera is
owned by the viewer and snapshotted through its handle, so camera motion never re-renders React.

Free exploration persists nothing except the first-run tour flag (`tour-storage.ts`). Guided
pathways store their own progress separately (`pathways/progress/`), and Explore mode inside a
lesson never counts towards it.

Guided lessons drive the same reducer with three extra actions: `configure` (replace visibility,
opacity, a multi-structure `highlights` map and selection in one step, on an already-loaded scene),
`setHighlights` and `restore` (return to an exact earlier state after Explore).

### Programmatic control (for future pathways/practice)

`ViewerHandle` (`engine/viewer-types.ts`): `focus(parts, {context})`, `frame(parts, view, {margin})`,
`setView(preset)`, `orbit`, `zoom`, `pan`, `getCamera`/`setCamera`, `subscribeCamera`, `retry`.
Selections are reported through the viewer's `onPick`. Scene loading, selection, visibility,
opacity, isolation and labels are workspace actions (`WorkspaceAction`), and `contextParts()`
resolves a canonical structure to the meshes available in the current context.

## Content

Records live in `content/records.ts` and follow `content/schema.ts`. Each type has a template
(`content/templates.ts`); a record may fill only sections of its type's template, and the panel
shows only the sections a record fills. Relationships carry a type, a short label, a description and
the anatomical context in which they hold.

Panel behaviour when content is missing: the verified name, type, region, system and side are
always shown; the panel says that a detailed description is not yet available; a larger structure's
overview is offered only explicitly labelled as such; system overviews are always labelled as
general. Every exploration control still works.

`npm run test:anatomy` validates the shipped records against the dataset (ids, geometry claims,
template sections, resolvable relationship targets, sources, review status).

Records: femoral artery, femoral vein, deep femoral artery, sartorius, femur, femoral triangle,
knee joint, heart and right atrium (`records.ts`), and the femoral, sciatic, tibial, common fibular,
obturator, median, ulnar, radial, musculocutaneous and axillary nerves (`nerve-records.ts`).

**Status (internal — not shown in the app):** all nineteen records are `draft`, written from
standard anatomical knowledge and pending expert review and citation. Clinical relevance is not yet
available. Both are tasks in the repository README to-do list.

## Nerves (Z-Anatomy supplement)

BodyParts3D models only the brain and the orbital nerves. The rest of the nervous system — 246
meshes: brachial, lumbar and sacral plexus nerves down to the digital branches, intercostal nerves,
cranial nerves I and V–XII with major branches, the sympathetic trunk, spinal cord, roots and
cauda equina — comes from Z-Anatomy (CC BY-SA 4.0), registered onto this model:

- Extracted from the Z-Anatomy Blender atlas, converted to meshes (8-sided tubes) and **warped onto
  the BodyParts3D anatomy** using 699 structures present in both models (affine fit + smooth local
  warp). Hold-out fit on structures not used for the warp: median 3.4 mm, 90th percentile 7.4 mm.
- Tests check anatomical positions on the warped geometry (femoral nerve lateral to the femoral
  artery, sciatic posterior to the femur, tibial nerve superficial to the popliteal artery, common
  fibular nerve on the fibular neck, median nerve beside the brachial artery, ulnar nerve behind the
  elbow).
- Shipped as a **separate, optional supplement** (`public/models/anatomy/nerves/`, 2.85 MB gzip in
  six packs) because of its ShareAlike licence. If it fails to load, the explorer works with
  BodyParts3D alone and nerve records fall back to text with "No 3D model".
- Ids are `jua:` concepts (`jua:right-femoral-nerve`, group `jua:femoral-nerve`); sides
  come from Z-Anatomy's explicit `.r`/`.l` labels, checked against position.
- Rebuild pipeline and method: [`scripts/anatomy-nerves/README.md`](../../../scripts/anatomy-nerves/README.md).
- Not in Z-Anatomy, so still text-only: the phrenic, recurrent laryngeal and inferior gluteal nerves
  and the cutaneous branches of the cervical plexus.

## Performance

- The body map needs no geometry; the renderer bundle and the catalogue are prepared in the
  background after it paints.
- Geometry is packed by region × side × layer (`scripts/repack-anatomy-geometry.ts`, verified
  byte-for-byte), and the viewer downloads only the packs a scene needs. Loaded packs are reused.
- Hidden meshes are culled in the vertex shader, so hidden geometry in a shared batch is never
  rasterised; batches with nothing to draw are skipped.

Measured on a production build in headless Chrome with software WebGL (SwiftShader). Bytes are
exact; timings are pessimistic compared with a real GPU.

| Profile                                           | Before                        | After                                                                                 |
| ------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------- |
| Geometry downloaded on entry                      | 32.4 MB                       | 0 MB (body map)                                                                       |
| Right lower limb scene                            | — (whole body already loaded) | 3.4 MB, 5 requests                                                                    |
| Thorax scene                                      | —                             | 12.3 MB more                                                                          |
| Desktop: entry → model available                  | 43.3 s                        | body map 1.2 s; lower limb 9.4 s after choosing it (9.0 s is software-WebGL start-up) |
| Mobile (CPU ×4, 10 Mbps): entry → model available | 53.7 s                        | body map 4.7 s; lower limb 8.5 s after choosing it                                    |
| Heart scene, two frames, software WebGL           | 9.6 s before vertex culling   | 0.14 s after                                                                          |
| JS heap after 18 scene switches (forced GC)       | —                             | 15.5 → 15.8 → 15.9 MB per round of six; no re-downloads                               |

The anatomy UI chunk grew from 14 kB to 38 kB gzipped (catalogue, content and panels).
Physical-device GPU performance has not been measured.

## Phones and tablets

Below `lg` (64rem, `useCompactLayout`) the explorer switches to a compact layout; desktop is
unchanged. The shared pieces live in `ui/compact-chrome.tsx` and are reused by guided pathways and
the Histology Lab:

- **Top bar** (`.lab-bar`): back (body map, or the Anatomy Lab from the map), the current scene as
  a title that opens navigation, and a ⋯ menu (`LabMenu`) for the body map, search, tour, credits
  and exit.
- **Tool rail**: reset camera, focus, isolate, hide and labels stay on the rail; restore hidden,
  auto-rotate, reset scene and the camera buttons sit in its "More tools" menu.
- **Sheets**: navigation is a modal sheet; structure information is a non-modal sheet (peek or
  full) so the model stays live above it. Both are dragged by their header (`useSheetDrag`).
  Closing the information sheet leaves a pill naming the selection. Phones held sideways
  (wider than tall and under 560px high) get side panels instead (`data-sideways`); the tool rail
  then sits beside the information panel and the mode dock hides while it is open, as it does
  under the sheet in portrait. Guided pathways and the Histology Lab use the same test.
- **Icon names**: every icon-only control names itself on press-and-hold (`LabTip`, built on
  `components/icon-tip.tsx`, also used by the case HUD). One-time hints (`LabHints`) say so, one
  at a time: first "tap a structure to see its details" (`jua:lab-tap-hint`, gone once the user
  selects one), then press-and-hold (`jua:lab-icon-tips-hint`). They wait while a full sheet or
  menu covers the workspace. The tour gains a compact-only step.
- **Sheets never hide a change**: when a full sheet covers the model, its buttons that change the
  model (focus, isolate, hide, opacity, related structures) lower it first (`revealingActions`).
  Guided lessons and the Histology Lab follow the same rule.
- **Body map**: a search field on top, figure and region list side by side.

## Known limitations

- The models have no inguinal ligament, menisci, cruciate ligaments, lung parenchyma or most of the
  liver parenchyma, and Z-Anatomy lacks a few nerves (see above). These appear in text and
  relationships, marked "No 3D model".
- Nerve positions come from a registration, not from the same dissection: small offsets (a few
  millimetres) from neighbouring BodyParts3D structures are expected.
- Regional membership is rule-based; edge cases near boundaries are possible. Rules are in one file
  and covered by tests.
- The spatial explosion is a visual aid, not a dissection; it is unavailable for a single structure.
- Browser end-to-end tests are not part of the repository (there is no browser test runner); the
  three student journeys were run manually in headless Chrome.
- Requires `DecompressionStream` (all current browsers).

## Attribution

Application code adapted from Human Atlas (MIT); anatomy data BodyParts3D (CC BY 4.0); nerve
geometry adapted from Z-Anatomy (CC BY-SA 4.0). See
[`ATTRIBUTION.md`](./ATTRIBUTION.md), [`MODIFICATIONS.md`](./MODIFICATIONS.md),
[`LICENSE-human-atlas.txt`](./LICENSE-human-atlas.txt) and the in-app **Sources & credits** panel.
