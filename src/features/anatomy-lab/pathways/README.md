# Anatomy Lab — Guided Anatomy Pathways

Guided pathways turn the 3D Explorer into structured, hands-on lessons. Each module runs through
four stages — **Discover → Interact → Apply → Test Yourself** — on the same BodyParts3D renderer
and catalogue as Free Anatomy Exploration (no second renderer). The pilot is **Lower Limb Anatomy →
Femoral triangle and femoral sheath**.

> **Status: draft / development content.** The pilot module works end to end, but its anatomy,
> answers, explanations and clinical cases were drafted with AI assistance and have **not** had
> medical review. It must not be presented as reviewed or complete. See
> [Publication readiness](#publication-readiness).

## Routes

| Route                                                   | Screen                                                            |
| ------------------------------------------------------- | ----------------------------------------------------------------- |
| `/labs/anatomy`                                         | Anatomy Lab home: Continue Learning, pathways, link to explorer   |
| `/labs/anatomy/explore`                                 | Free Anatomy Exploration (moved from `/labs/anatomy`)             |
| `/labs/anatomy/pathways`                                | Catalogue: search, region/system/difficulty filters, planned list |
| `/labs/anatomy/pathways/$pathwayId`                     | Pathway details: outcomes, counts, ordered module journey         |
| `/labs/anatomy/pathways/$pathwayId/$moduleId`           | Module overview: objectives, four stage cards, reset              |
| `/labs/anatomy/learn/$pathwayId/$moduleId?stage=&step=` | Full-viewport learning workspace (lazy)                           |

`/anatomy` still redirects to `/labs/anatomy`. All routes sit behind the existing
`VITE_ENABLE_ANATOMY_LAB` flag and the app-wide sign-in gate.

## Architecture

```text
pathways/
├── schema.ts            Pathway → Module → Stage → Step (+ Activity), coverage, sources, review
├── editorial.ts         Authoring/publication validator (never shown to students)
├── anchor-needs.ts      Which structures get labels/markers in which view
├── scene-config.ts      Renderer adapter: lesson scene, step configuration, labels, pick → id
├── session.ts           View policy: labels, hover names, Explore, pick routing, leak prevention
├── engine/              Shared deterministic activity engine (pure)
│   ├── types.ts           15 templates + completion rules
│   ├── validate.ts        Deterministic validation, explicit aliases, solutions
│   ├── lifecycle.ts       Attempt reducer: check / hint / retry / reveal / skip / complete
│   └── camera.ts          Orientation maths (quaternion → view direction, tolerances)
├── progress/            Pathway progress only (pure model + store + server functions)
│   ├── model.ts           Completion roll-up, status, resume target, reset
│   ├── merge.ts           Device/account merge (union, resets, newest position)
│   ├── migrate.ts         Content-version migration + parsing of untrusted stored data
│   ├── actions.ts         Step/position/draft/reset updates
│   ├── store.ts           Local-first store, debounced account sync, honest save status
│   ├── progress.functions.ts  Server functions (requireAuth, server-side merge)
│   └── use-progress.ts    React hook
├── content/             Educational content (data)
│   ├── catalogue.ts       Seven pathway categories; Lower Limb with 7 modules (1 authored)
│   ├── femoral-triangle.ts            The pilot module
│   ├── femoral-triangle.anchors.ts    GENERATED view-aware label/marker anchors
│   ├── anchors.ts         Generic structure anchors + derived bony landmarks
│   └── sources.ts         Source register (licence, version, review status)
├── diagrams/            Data-driven schematics (SVG paths, regions, anchors)
└── ui/                  Pages, workspace, activity views, diagram renderer, styles
```

Everything outside `ui/` is free of React and Three.js and is unit tested in node.

### Renderer integration (no second renderer)

- A module's structures load **once** as a `lesson` scene (`lessonScene`). Each step only applies a
  `configure` action to the existing workspace reducer — visibility, opacity, a multi-structure
  `highlights` map and selection — so moving between steps never reloads geometry.
- Selections resolve to canonical catalogue ids (`pickedStructure`, `matchesStructure`), which
  handles multi-mesh structures, bilateral groups, side-specific ids and component-based records.
- Camera stops are `{ view, focus, margin }` and use the viewer's `frame()`; tweens respect reduced
  motion. Orientation challenges read the camera through `subscribeCamera`.
- Label modes: `none` (retrieval), `selected`, `guided`. Numbered markers use a `marker` label tone.
- Renderer extensions made for this feature (see `../MODIFICATIONS.md`): label anchor points
  (`LabelSpec.at`), the `marker`/`guided` tones, `frame(..., { margin })`, re-layout of labels when
  only labels change, and the workspace `highlights`/`configure`/`restore` actions.
- Explore mode reuses the explorer's `InfoPanel`, `ViewToolbar` and `ModeDock`. Entering it snapshots
  the workspace state and camera; **Return to lesson** restores both exactly. Explore picks and
  camera moves never reach the activity (`session.ts`, tested).

### View-aware anchors

A numbered marker must sit on a part of its structure that is visible from that step's camera —
otherwise "1" drawn on pectineus behind the femoral vein reads as the vein.
`scripts/anatomy-pathways/compute-anchors.ts` ray-casts every candidate vertex towards the camera
against all shown meshes and keeps the nearest point that is front-most and not crowded by another
structure at the same depth or nearer (two rings of samples, 5 → 2.5 mm clearance). Results go to
`content/femoral-triangle.anchors.ts`; the tests re-check every anchor and the editorial validator
fails if one is missing. **Re-run it after changing any step's scene, camera or labels:**

```sh
bun scripts/anatomy-pathways/compute-anchors.ts
```

## Activity engine

> The engine is shared with the Histology Lab, which adds micrograph templates through
> `MicroscopyActivityDef` / `EngineActivity` without changing `ActivityDef`; see
> `../histology/README.md`. Two lifecycle refinements apply to pathways too: `retry` can clear the
> response, and Show solution stays available while a student revises after an attempt.

Templates: `confirm`, `guided_camera_step`, `guided_reveal`, `single_choice`, `multi_choice`,
`identify_3d`, `unlabel_3d`, `identify_image_region`, `match_pairs`, `order_items`,
`categorize_items`, `label_anchors` (3D markers or diagram anchors), `orientation_challenge`,
`assemble_scene`, `clinical_case_chain`.

- Validation uses curated answers, canonical ids, explicit aliases and authored rules only.
  `normaliseAnswer` handles case, accents, apostrophes, punctuation, spacing, a leading "the" and a
  leading side word matching the lesson — every other variant must be an explicit alias.
- Completion is separate from correctness: `confirm` (informational, after visiting every stop),
  `correct-or-solution` (practice: correct, or reviewing the worked solution), `submitted` (Test
  Yourself: completes on submission even if wrong), `auto` (camera reached, all layers revealed).
  Skip never completes. Completion is sticky and idempotent.
- Hints are graduated; Show Solution appears only after an attempt; independent correctness and
  first-attempt results are kept apart from solution reveals — in session state only.
- Accessibility alternatives: identify_3d offers numbered markers (keyboard/tap) instead of precise
  picking; ordering uses up/down buttons; matching and labelling use selects; categorising uses
  radio buttons; diagram regions are focusable buttons with neutral names; orientation challenges
  accept the Views menu and keyboard orbit on the canvas.

## Leak prevention during retrieval (Test Yourself)

Before submission: no lesson labels, no selection or hover names, no hints, Explore disabled,
neutral item titles in the outline ("Item 3 · Roof and floor"), diagrams drawn without names and
regions announced as "Region N". The editorial validator rejects retrieval scenes with labels and any
lesson label placed on an answer structure. After submission: correctness, the correct response,
the explanation, visual confirmation and a link to the related lesson.

## Progress and persistence

Only pathway progress is stored: completed step/stage/module ids with timestamps, the resume
position, content version, explicit resets and at most one minimal practice draft. No scores, wrong
answers, attempt histories, time or exploration data. Test Yourself attempts and the recap live in
React state only.

- **Local first**: every meaningful change is written to `localStorage` (`medley.anatomy.pathways.v1:<owner>`).
- **Account sync** (signed in): debounced push to `anatomy_pathway_progress`, immediate on Save &
  Exit. The status reads "Saved to your account" only after the server confirms; failures say
  "Not saved to your account" with Retry, and Save & Exit offers Retry / Exit anyway.
- **Merge** (`merge.ts`, tested): union of completions (earliest time), explicit reset wins over
  anything completed before it, newest resume position and draft win; commutative and idempotent.
  The server merges too, so two devices cannot overwrite each other.
- **Sign-in**: anonymous device progress merges into the account; the anonymous copy is cleared only
  after a confirmed save. (Today the whole app requires sign-in, so the anonymous path is reachable
  only if the gate is opened for the lab — see To-do.)
- **Versioning**: `stepIdMigrations` map renamed steps; removed steps' completion is dropped but
  earned stage/module completion is kept; invalid resume positions move to the nearest valid step;
  outdated links show a notice.
- **Schema**: `supabase/migrations/20261127120000_anatomy_pathway_progress.sql` — backend-only
  (service role), RLS enabled with no client policies, every query scoped to the session's user.

## Authoring a module

1. Add a `ModuleDef` (see `content/femoral-triangle.ts`) and put it in the pathway's `modules`.
   Use canonical side-less ids; list every structure in `sceneStructures`.
2. Missing geometry → author a diagram in `diagrams/` (regions, anchors, orientation, rights).
3. Fill the coverage checklist; mark dimensions `covered`, `not-applicable` or `unavailable`.
4. `bun scripts/anatomy-pathways/compute-anchors.ts`, then `npm run test:anatomy-pathways` — the
   editorial validator runs against the real catalogue (ids, answers, leakage, anchors, coverage,
   publication blockers) and the tests compute the exact `prefetch` pack list.
5. Keep `status: "draft"` until every [publication requirement](#publication-readiness) is met.

## Pilot module — what exists

- **Discover** (21 steps, units A–F): camera tour with landmark labels; orientation challenge;
  progressive reveals of boundaries, roof/floor and contents; 3D identification; ordering;
  categorising; the femoral sheath in section; femoral nerve course and distribution; checks.
- **Interact** (10): unlabelled naming (typed), numbered 3D labelling, scene reconstruction, floor
  ordering, sheath compartments, lateral-view orientation, identification from the medial side,
  relationship matching, landmark labelling on a schematic.
- **Apply** (7): nerve–artery and artery–vein relationships, the vein behind the artery at the apex,
  walking medially to the lacunar ligament, two clinical anatomy cases (femoral hernia; femoral nerve
  injury from an iliac haematoma), anatomical variation.
- **Test Yourself** (12): eight formats, all retrieval-safe, with a recap (attempted, right first
  time, concepts to revisit with lesson links, retry missed, redo, back to pathway).

### Assets and their limits

3D (BodyParts3D 4.0 + Z-Anatomy nerves, right side): sartorius, adductor longus/brevis, iliacus,
psoas major, pectineus, rectus femoris, vasti, tensor fasciae latae, femoral artery and vein, great
saphenous and deep femoral veins, femoral, obturator, saphenous, lateral femoral cutaneous and
genitofemoral (femoral branch) nerves, hip bone, femur, skin. ASIS and pubic tubercle are **derived**
landmark vertices on the hip bone, checked against the sartorius and adductor longus origins.

**Not modelled, taught with schematics:** inguinal ligament, fascia lata and cribriform fascia,
femoral sheath, canal and ring, lacunar and pectineal ligaments, superficial and deep inguinal lymph
nodes. **Not modelled, text only:** deep femoral (profunda) artery. The tests assert that none of
these exists as geometry, and spatial facts that are taught (lateral-to-medial order, vein behind the
artery at the apex, floor deep to the vessels, floor order, apex convergence) are checked against the
meshes.

If the nerve supplement fails to load or WebGL is unavailable, steps that need the missing 3D show an
explicit unavailable state (Skip only, no completion); questions whose 3D view is only illustrative
stay answerable with a notice; schematic steps are unaffected.

## Publication readiness

`validateModule()` reports the pilot as **comprehensive** (all applicable coverage dimensions
covered) but **not publishable**. Outstanding blockers:

- **Medical review** of every fact, answer, explanation, hint and both clinical cases (anatomist and
  clinician). Points that deserve particular attention: the femoral branch of the genitofemoral
  nerve in the lateral compartment; adductor longus as both medial boundary and medial floor (some
  texts include part of adductor brevis); the femoral nerve's level of division; the strangulation
  explanation; the "below and lateral to the pubic tubercle" rule; the iliac haematoma case.
- **Sources**: textbook editions and page references are not recorded; every source is
  `unreviewed`.
- **Diagrams**: the four schematics are Medley drafts (not to scale) and need review.
- Content review should also confirm the derived ASIS / pubic tubercle landmarks.

Until then the module is `draft`. Students can use it; the UI shows a small **Preview** pill on
draft modules and pathways (`SHOW_PREVIEW_BADGES` in `ui/shared.tsx`), and a draft-only pathway is
never reported as complete.

## QA

- `npm run test:anatomy-pathways` — 45 tests: content and editorial validation, anchors and
  landmarks against the meshes, taught spatial facts, prefetch list, scene configuration without
  reloads, Explore restore, labels/markers, pick resolution, normalisation and every template's
  validation, lifecycle (hints, retry, reveal, skip, idempotent completion, cases), orientation
  maths, view policy and leakage, missing-geometry availability, completion roll-up, resume, merge,
  migration, untrusted-data parsing, and the store (anonymous, sign-in merge, failure/retry, no-op
  saves).
- Browser journeys were run in headless Chrome (software WebGL) against a scratchpad Vite harness
  with the real feature code and geometry, a mock router/auth and an in-browser fake server: (1) all
  50 steps through the UI to module completion; (2) save & exit, resume the exact step, cross-device
  resume, anonymous progress and sign-in merge; (3) enter Apply directly, revisit Discover, skip and
  return; (4) Explore round trip (camera restored exactly), a real 3D pick, retrieval leak checks;
  (5) missing nerve supplement and no WebGL; (6) mobile (touch rotate, sheet, outline, exit/resume).
  Repeated navigation between workspace, home and explorer kept the JS heap flat (26 → 27 → 27 MB)
  with no WebGL context warnings. There is no browser test runner in the repository, so these
  journeys are not part of `npm test`.
- Not measured: a physical low-end phone/GPU.
