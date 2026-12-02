# Upstream modifications

Record of changes made to the Human Atlas sources (MIT) and BodyParts3D assets
(CC BY 4.0) when integrating them into Medley. Upstream revision: `ashemag/human-atlas`
`main` as retrieved during integration.

## Code — `engine/` (preserved close to verbatim)

| File                         | Origin                    | Change                                                                                                                                                                     |
| ---------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `engine/scene.tsx`           | `app/scene.tsx`           | Copied verbatim; only reformatted with the repo's Prettier config.                                                                                                         |
| `engine/explosion-layout.ts` | `app/explosion-layout.ts` | Copied verbatim; reformatted.                                                                                                                                              |
| `engine/pointer-tap.ts`      | `app/pointer-tap.ts`      | Copied verbatim; reformatted.                                                                                                                                              |
| `engine/model-download.ts`   | `app/model-download.ts`   | Copied verbatim; reformatted.                                                                                                                                              |
| `engine/anatomy.ts`          | `app/anatomy.ts`          | Copied verbatim; reformatted. `Part.bounds` typed as a fixed `[number, number, number]` tuple (was `number[]`) — a safe type refinement for the project's stricter config. |

Medley's root `tsconfig` is stricter than upstream's (it adds `noUncheckedIndexedAccess`
and `noPropertyAccessFromIndexSignature`). To keep the engine on the same single strict
config as the rest of the app, `engine/scene.tsx` received non-null assertions (`!`) on
provably-safe parallel-array / TypedArray reads inside the render loop, and bracket access
for Three.js shader `uniforms` / geometry `attributes` index signatures. Logic is unchanged.
The `[atlas]`-only `useEffect` dependency (intentional — callbacks are read via refs; adding
them would rebuild the whole scene) is annotated with an `eslint-disable` + rationale.

Not ported: `app/page.tsx` (UI), `app/agent-tools.ts` (optional WebMCP tools),
`app/globals.css`, and the project's own shadcn/ui copies. The UI was rebuilt in
Medley's design system (`anatomy-lab.tsx`, `anatomy-lab.css`) against the same
`SceneState` contract, so the engine is driven exactly as upstream expects. The
WebMCP/agent tooling was intentionally omitted (no LLM in this release).

The build/convert scripts (`scripts/convert-anatomy.py`, `optimize-anatomy.mjs`,
`compress-models.mjs`) were not copied; the repository already ships browser-ready
geometry and regenerating it is out of scope.

## Free Anatomy Exploration upgrade (2026-11)

The engine was extended rather than replaced; the batching model (merged per-system geometry,
per-part state in GPU data textures, picking meshes, gzip chunk streaming) is unchanged.

| File                                                | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `engine/scene.tsx`                                  | Now a `forwardRef` viewer exposing `ViewerHandle` (focus/frame/view presets/orbit/zoom/pan/camera snapshot/subscribe/retry). Chunks load on demand for the parts a scene requires (max 3 in flight, cached, retryable) instead of all at start-up. The part-state texture's `w` channel carries opacity (0 = hidden); each system has an opaque and a translucent material, and parts not drawn by a pass are culled in the vertex shader. The selection texture's green channel adds a second ("related") highlight tone. Explosion split into spatial offsets (`spatial-explode.ts`) and the inventory grid, blended from original bounds every frame. Focus keeps the viewing direction; presets keep the distance; moves are short tweens (instant with reduced motion). Framing respects floating-panel insets. Engine-managed DOM labels and hover names. Keyboard orbit/pan/zoom on the focusable canvas. Lights follow the camera (identical to upstream in the anterior view, readable from every preset). Auto-rotate kept. |
| `engine/explosion-layout.ts`                        | Optional `groupRank` so inventory rows are organised by tissue type; sizes still true to scale.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `engine/anatomy.ts`                                 | Removed the upstream `SceneState`/`View`/`DEFAULT_VISIBLE`/`explanation()` (replaced by `state/workspace.ts` and `content/resolve.ts`). System colours and overviews and the organ `EXPLANATIONS` are unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `engine/model-download.ts`, `engine/pointer-tap.ts` | Unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

### Corrections applied when the catalogue is built (names and geometry untouched)

- System reassignments (`catalog/structure-types.ts` → `SYSTEM_CORRECTIONS`): the brain's third,
  fourth and lateral ventricles and the interventricular foramen (grouped with the heart upstream
  because of the word "ventricle") and the choroid plexus → nervous; flexor retinaculum of the wrist
  → connective; lacrimal bones → skeletal; tensor fasciae latae → muscular; pharyngeal constrictors,
  palatopharyngeus, salpingopharyngeus and stylopharyngeus → muscular. 25 meshes in total.
- Grouping fix (`catalog/catalog.ts` → `GROUP_FIXES`): the source "mitral valve" concept (FMA7235)
  also lists two aortic-valve cusps; the group keeps only the mitral leaflets.

## Guided Anatomy Pathways (2026-11)

Small, backwards-compatible renderer extensions; the explorer's behaviour is unchanged.

| File                     | Change                                                                                                                                                                                                                                                                                                                                    |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `engine/viewer-types.ts` | `LabelSpec` gains `at` (a model-space anchor point), `ariaLabel` and the `guided` / `marker` tones. `ViewerHandle.frame()` accepts `{ margin, includeHidden }`.                                                                                                                                                                           |
| `engine/scene.tsx`       | Labels with `at` are placed at that point (moved with the part's offset) instead of the top of the bounding box; labels are re-laid out when only the label list changes; `frame()` expands the framed box by `margin` (default 1) and, with `includeHidden` (guided lessons), frames every given part rather than only the visible ones. |
| `state/workspace.ts`     | `highlights` map (applied beneath selection/related), `configure`, `setHighlights` and `restore` actions, `lesson` scene kind.                                                                                                                                                                                                            |
| `anatomy-lab.tsx`        | Dataset/catalogue loading moved to the shared `data/use-anatomy-data.ts`; breadcrumb and exit now return to the Anatomy Lab home.                                                                                                                                                                                                         |

## Assets — `/public/models/anatomy/`

**Repacked 2026-11** (`scripts/repack-anatomy-geometry.ts`): the 15 `body-*.bin.gz` chunks were
regrouped into 29 packs named by body region, side (limbs) and layer — e.g.
`lower-limb-r-muscle.bin.gz` — so a scene downloads only what it shows. Every mesh's position,
normal and index bytes are copied unchanged and verified byte-for-byte (after a gzip round trip)
before anything is written. `atlas.json` keeps all names, concepts, ids and systems; only each
part's `chunk`/offsets, the `chunks` list and a new `packing` field changed. Total size is unchanged
(31.6 MB gzip).

Original integration notes:

- `atlas.json`: chunk `url`/`gzip` paths rewritten from `/models/…` to the
  namespaced `/models/anatomy/…` so the assets are hosted under Medley's own `/public`
  and never collide with other model assets. No geometry, names, concepts, system
  groupings or source identifiers were altered.
- Geometry chunks (since repacked, see above): only the gzip-compressed `body-*.bin.gz` files were shipped (~32 MB,
  the compressed geometry the viewer actually streams). The uncompressed `body-*.bin`
  fallback files were omitted to keep the repository lean. All modern browsers support
  `DecompressionStream`, which the loader uses whenever available; see "Known limitations"
  in the feature README.
- `ATTRIBUTION.md`: copied verbatim alongside the assets.

## Dependencies added

- `three@0.159.0` and `@types/three@0.159.0` (the versions the upstream engine targets).

## Nerve supplement (2026-11) — Z-Anatomy, CC BY-SA 4.0

New, separately licensed assets in `/public/models/anatomy/nerves/` (manifest `nerves.json` + six
gzip packs), built by `scripts/anatomy-nerves/` from Z-Anatomy's `Startup.blend`: 246 nerve meshes
selected by name (skipping labels, bone grooves, brainstem nuclei and the orbital nerves BodyParts3D
already has), curves converted to meshes at reduced resolution, transformed to the dataset's axes and
registered onto BodyParts3D (affine + local warp from 699 shared structures; hold-out median 3.4 mm),
normals recomputed, renamed ("Femoral nerve.r" → "Right femoral nerve", "(X)" → "(CN X)").
BodyParts3D files are unchanged; the supplement is merged at load time (`catalog/merge.ts`) and adds
its spinal cord mesh to the existing BodyParts3D "spinal cord" group.
