# Anatomy Lab — Guided Anatomy Pathways

Guided pathways turn the 3D Explorer into structured, hands-on lessons. Each module runs through
four stages — **Discover → Interact → Apply → Test Yourself** — on the same BodyParts3D renderer
and catalogue as Free Anatomy Exploration (no second renderer). **Lower Limb Anatomy** is complete:
seven modules, 318 steps, from the gluteal region to the foot (see
[Lower Limb pathway](#lower-limb-pathway)).

> **Status: published ahead of expert review.** All seven modules are `published` and usable by
> students, but their anatomy, answers, explanations and clinical cases were drafted with AI
> assistance and have **not** had medical review. As in the Histology Lab, review no longer gates
> publication; outstanding review is tracked internally (validator `unreviewed`, module
> `review.notes`, this README) and never shown to students. See [Review status](#review-status).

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
│   ├── catalogue.ts       Seven pathway categories; Lower Limb with its 7 modules
│   ├── <module-id>.ts     One file per module (femoral-triangle.ts is the original pilot)
│   ├── <module-id>.anchors.ts  GENERATED view-aware label/marker anchors, one per module
│   ├── authoring.ts       Small data helpers shared by modules (scene, camera, tags, review notes)
│   ├── anchors.ts         Generic structure anchors + derived bony landmarks
│   └── sources.ts         Source register (licence, version, review status)
├── diagrams/            Data-driven schematics, one file per module (femoral, gluteal, thigh,
│                        hip, knee, leg, foot) registered in diagrams/index.ts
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
  motion. Orientation challenges read the camera through `subscribeCamera`. The camera is
  perspective, so a large muscle in front of a small focus (gluteus maximus over the short rotators,
  gastrocnemius over the popliteal vessels) fills the screen: frame on the near structure, or raise
  the margin.
- The scene configuration and camera are re-applied when the **view key** changes (step, camera
  stop or reveal layer — the same key the anchors use). Until 2026-12-01 they were keyed on the
  view index, which a reveal step's own visual shares with its first layer, so the first revealed
  layer's 3D (structures, highlights, labels, camera) was not applied until the second reveal.
- Lessons frame with `includeHidden`: the camera fits every authored focus structure, visible or
  not. The viewer's default frames only visible parts, and because a step's visibility is
  dispatched in the same commit as its camera, that used the previous step's visibility (a hidden
  focus structure made the camera zoom onto whatever else was visible).
- Label modes: `none` (retrieval), `selected`, `guided`. Numbered markers use a `marker` label tone.
- Renderer extensions made for this feature (see `../MODIFICATIONS.md`): label anchor points
  (`LabelSpec.at`), the `marker`/`guided` tones, `frame(..., { margin, includeHidden })`, re-layout of labels when
  only labels change, and the workspace `highlights`/`configure`/`restore` actions.
- Explore mode reuses the explorer's `InfoPanel`, `ViewToolbar` and `ModeDock`. Entering it snapshots
  the workspace state and camera; **Return to lesson** restores both exactly. Explore picks and
  camera moves never reach the activity (`session.ts`, tested).

### View-aware anchors

A numbered marker must sit on a part of its structure that is visible from that step's camera —
otherwise "1" drawn on pectineus behind the femoral vein reads as the vein.
`scripts/anatomy-pathways/compute-anchors.ts` ray-casts every candidate vertex towards the camera
against all shown meshes and keeps the nearest point that is front-most and not crowded by another
structure at the same depth or nearer (two rings of samples, 5 → 2.5 mm clearance). Structures
shown with opacity below 0.5 do not occlude or crowd. Results go to `content/<module-id>.anchors.ts`;
the tests re-check every anchor and the editorial validator fails if one is missing. **Re-run it
after changing any step's scene, camera or labels** (all modules, or name some), then format:

```sh
bun scripts/anatomy-pathways/compute-anchors.ts [module-id …]
bunx prettier --write src/features/anatomy-lab/pathways/content/*.anchors.ts
```

When a structure is "not readable" from a view, the usual fixes are to make the structure in front
of it translucent (opacity < 0.5) in that scene, or to drop that label. Thin nerves lying flat on a
muscle (superior gluteal nerve on gluteus minimus, common fibular nerve on biceps) need the muscle
translucent.

Labels in one view are **kept apart at authoring time**, not by the renderer: the script projects
each view onto a reference desktop screen (1400 × 860 with both panels open, the viewer's 34°
perspective camera and `fitDistance` framing) and passes over candidate points whose pill would
overlap a label already placed (landmark labels first, then in `guidedLabels` order; markers too).
Predictions matched the overlaps measured in the browser to within a few pixels. When no readable
point is free it prints `overlaps another label (no free point)` — then keep a view to two or three
labels, shorten the text (`{ id: GM, text: "Medial head" }`), put a bone's label on one of its
landmarks (`{ id: TIB, landmark: "medialMalleolus", text: "Tibia" }`), or frame closer. Narrow phone
screens make pills relatively larger, so some overlap is still possible there.

### Derived bony landmarks

`content/anchors.ts → RIGHT_LANDMARKS` holds 13 landmarks (ASIS, pubic tubercle, iliac crest,
ischial tuberosity, greater and lesser trochanters, head of femur, adductor tubercle, head of fibula,
both malleoli, navicular tuberosity, tuberosity of the fifth metatarsal). Each is a vertex of its
bone, chosen by a stated rule (several moved off silhouette edges so they are visible from the views
that label them) and cross-checked against the attachment or relation that defines it (`check`).
A landmark label must sit on its own bone (validator) and be visible from its view (tests).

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

- **Local first**: every meaningful change is written to `localStorage` (`jua.anatomy.pathways.v1:<owner>`).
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

1. Add a `ModuleDef` in `content/<module-id>.ts` (any Lower Limb module is a template; helpers in
   `content/authoring.ts`) and put it in the pathway's `modules`. Use canonical side-less ids and
   list every structure in `sceneStructures`. Create an empty `content/<module-id>.anchors.ts`
   first (the generator overwrites it).
2. Check the 3D before teaching a spatial fact from it: BodyParts3D positions are approximate in
   places (see the module notes below). Teach fine relations from a schematic when the meshes
   disagree, and pin the relations you do teach from 3D in the spatial-facts tests.
3. Missing geometry → author a diagram in `diagrams/` (regions, anchors, orientation, rights) and
   register it in `diagrams/index.ts`. Screen-reader descriptions must not name a selectable region.
4. Every `identify_3d` candidate and 3D `label_anchors` structure needs a generic anchor in
   `RIGHT_ANCHORS` (a vertex of its own right-side mesh near its centre). Landmark labels use
   `RIGHT_LANDMARKS`.
5. Fill the coverage checklist; mark dimensions `covered`, `not-applicable` or `unavailable`.
6. `bun scripts/anatomy-pathways/compute-anchors.ts <module-id>`, then `npm run test:anatomy-pathways`
   — the editorial validator runs against the real catalogue (ids, answers, leakage, anchors,
   landmarks, coverage) and the tests compute the exact `prefetch` pack list.

## Lower Limb pathway

Seven modules in limb order. Each has 7 objectives (each taught in Discover and assessed in Test
Yourself), Discover units A–F, an Interact stage that uses all eight interactive templates, an Apply
stage with two anatomy-only clinical cases plus spatial reasoning and a variation item, and an
11–12 item retrieval-safe Test Yourself with recap.

| Module                                    | Steps (D / I / A / T) | 3D structures | Schematics                                                          | Min |
| ----------------------------------------- | --------------------- | ------------- | ------------------------------------------------------------------- | --- |
| Gluteal region and posterior thigh        | 20 / 10 / 6 / 11      | 31            | gluteal-foramina, gluteal-quadrants                                 | 50  |
| Femoral triangle and femoral sheath       | 21 / 10 / 7 / 12      | 22            | groin-anterior, triangle-section, femoral-ring, femoral-territories | 55  |
| Adductor canal and medial thigh           | 19 / 10 / 6 / 11      | 31            | thigh-compartments, adductor-canal                                  | 50  |
| Hip joint                                 | 18 / 10 / 5 / 11      | 32            | hip-section, hip-ligaments-anterior, hip-ligaments-posterior        | 50  |
| Popliteal fossa and knee joint            | 18 / 10 / 5 / 11      | 33            | tibial-plateau, knee-ligaments                                      | 55  |
| Leg compartments and neurovascular supply | 16 / 10 / 5 / 11      | 35            | leg-section, foot-territories                                       | 50  |
| Ankle and foot                            | 19 / 10 / 5 / 11      | 57            | ankle-medial, ankle-lateral, foot-arch, foot-territories            | 55  |

### Module plans

- **Gluteal region and posterior thigh** — landmarks (iliac crest, greater trochanter, ischial
  tuberosity); gluteal muscles in layers; piriformis and the sciatic foramina (above/below
  piriformis, structures through both foramina); the sciatic nerve's course and division; the
  hamstrings and true hamstrings; superior/inferior gluteal nerves and the tibial/common fibular
  divisions. Cases: Trendelenburg gait after a lateral hip approach; sciatic injury after posterior
  hip dislocation. Also: the safe injection quadrant, surface marking, hamstring avulsion, sciatic
  division variants.
- **Femoral triangle and femoral sheath** (pilot) — boundaries, roof and floor, contents (NAVEL),
  the femoral sheath and canal, femoral nerve function. Cases: femoral hernia; femoral nerve injury.
- **Adductor canal and medial thigh** — the three thigh compartments and septa; adductors in layers;
  the two parts of adductor magnus and the hiatus; the obturator nerve and its divisions around
  adductor brevis; walls and contents of the adductor canal; where each content goes. Cases:
  obturator nerve injury after pelvic lymph node surgery; the adductor canal (saphenous) block.
  Also: groin strain, saphenous nerve with the great saphenous vein, accessory obturator nerve.
- **Hip joint** — bony features and the neck–shaft angle; lunate surface, fossa, labrum and the
  ligament of the head; capsule and the three spiral ligaments; muscles by movement with nerves;
  blood supply of the femoral head; relations. Cases: displaced intracapsular neck fracture
  (deformity, retinacular arteries, avascular necrosis); posterior dislocation. Also: referred knee
  pain (Hilton's law), the psoas tendon on the capsule, femoral anteversion.
- **Popliteal fossa and knee joint** — boundaries, roof and floor; contents superficial to deep;
  articulations, menisci, cruciate and collateral ligaments; extension, flexion, locking and
  unlocking (popliteus); the genicular anastomosis. Cases: common fibular nerve compression at the
  fibular neck; the "unhappy triad". Also: the popliteal pulse, popliteal artery injury in knee
  dislocation, the fabella.
- **Leg compartments and neurovascular supply** — bones, membrane, malleoli and the subcutaneous
  shin; four compartments and their partitions; muscles of each; one nerve per compartment and the
  cutaneous territories; anterior/posterior tibial arteries, saphenous veins, calf pump. Cases:
  anterior compartment syndrome; calcaneal tendon rupture. Also: the great saphenous vein at the
  medial malleolus, lesion level (deep fibular vs common fibular), dorsalis pedis variation.
- **Ankle and foot** — bones and movement terms; the mortise and wedge-shaped talus; deltoid and
  lateral ligaments; subtalar/transverse tarsal joints with inverters and everters; what passes
  behind each malleolus and in front of the ankle; the arches and their supports; foot arteries,
  plantar nerves and the first layer of the sole. Cases: inversion sprain (ATFL, fifth metatarsal
  avulsion); tarsal tunnel syndrome. Also: the dorsalis pedis pulse, tibialis posterior dysfunction,
  accessory navicular.

### Assets and their limits

3D is BodyParts3D 4.0 plus the Z-Anatomy nerve supplement (right side). **Not modelled, taught
with schematics or text:** inguinal ligament, fascia lata, femoral sheath/canal/ring, inguinal
nodes (femoral triangle); sacrotuberous and sacrospinous ligaments, inferior gluteal nerve, gluteal
arteries (gluteal); intermuscular septa, vasto-adductor membrane, nerve to vastus medialis,
obturator artery (medial thigh); labrum, capsule, hip ligaments, deep femoral and medial circumflex
femoral arteries (hip); menisci, cruciate and collateral ligaments, patellar ligament, popliteal
fascia and nodes (knee); crural fascia and septa, fibular artery (leg); ankle ligaments, retinacula,
spring ligament, plantar aponeurosis (foot). The tests assert that none of these exists as geometry.

Spatial facts the lessons read off the 3D are pinned in tests (e.g. sciatic nerve behind the short
rotators and nearer the ischial tuberosity than the trochanter; obturator divisions either side of
adductor brevis; saphenous nerve crossing the femoral artery from lateral to medial; tibial nerve
most superficial in the popliteal fossa; deep flexors medial → lateral; tibialis posterior most
anterior and flexor hallucis longus most posterior behind the medial malleolus). Where the meshes
are approximate, the lessons teach from a schematic instead and say so: the anterior tibial vessels
relative to the extensor tendons, the order of all five structures behind the medial malleolus,
and the vein/artery depth at the knee joint line. In the 3D, obturator internus and inferior
gemellus sit at nearly the same height, so only the rest of the rotator order is asserted.

If the nerve supplement fails to load or WebGL is unavailable, steps that need the missing 3D show an
explicit unavailable state (Skip only, no completion); questions whose 3D view is only illustrative
stay answerable with a notice; schematic steps are unaffected.

## Review status

Published ahead of expert review (2026-12-01 decision, same as the Histology Lab). `validateModule()`
reports every module as **comprehensive** with no errors; rights, asset verification, accessibility
alternatives and essential coverage still gate publication (errors), while expert review is listed
in `unreviewed` for authors only. Nothing in the UI says "unreviewed"; the Preview pill
(`SHOW_PREVIEW_BADGES` in `ui/shared.tsx`) only appears on `draft` content, of which there is none.

Outstanding before the content can be called reviewed:

- **Medical review** of every fact, answer, explanation, hint and clinical case (anatomist and
  clinician). Each module's `review.notes` lists the points that deserve particular attention.
- **Sources**: textbook editions and page references are not recorded; every source is
  `unreviewed`.
- **Diagrams**: all 18 schematics are Jua drafts (not to scale).
- **Derived landmarks**: confirm the 13 landmark positions in `RIGHT_LANDMARKS`.

## Phones and tablets

Below `lg` the workspace uses the compact chrome from `ui/compact-chrome.tsx` (desktop unchanged):
a top bar with Save & exit, the stage as a menu (stage status, step count and a stage-coloured
progress line), the outline as a modal sheet, and a ⋯ menu holding the save status (with a dot on
the button when saving failed), Explore and Save & go to the pathway. The lesson is a non-modal
sheet with three heights (smallest, half, tall) dragged by its bar; its Explore button explains
why when exploring is not available for the step. Explore mode starts with the smallest sheet and
the mode dock above it. Icons name themselves on press-and-hold. On a phone held sideways the
lesson docks to the right as a full-height side panel (`data-sideways`, `--gw-side-r`) and the
outline opens on the left. On the narrowest phones "Return to lesson" shortens to "Lesson". When the lesson sheet is full and
something in it changes the model (a camera stop, a revealed layer, markers, the answer shown on
the model), the sheet lowers to half and keeps what was tapped in view; moving to another step
leaves it alone.

## QA

- `npm run test:anatomy-pathways` — 46 tests, run over all seven modules where they concern
  content: editorial validation, anchors and landmarks against the meshes (including landmark
  visibility), taught spatial facts, prefetch lists, scene configuration without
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
- 2026-12-01 (Lower Limb completion): every 3D view of the six new modules (≈ 300 camera stops,
  reveal layers and step scenes) was captured in the same harness through a dev-only hook
  (`window.__gw.go(stage, stepId)` / `view(i)`) and reviewed; framing and crowded labels were fixed
  from those captures, and the reveal-layer bug above was found and fixed (verified by clicking the
  real Reveal button). The 18 schematics were rendered to images and reviewed.
- 2026-12-02: a second full capture of all seven modules (345 views) also measured every pair of
  visible label pills in the DOM. After the overlaps seen by eye in the first pass had been fixed,
  it still found 10 (one in the pilot); they were fixed by the label separation in
  `compute-anchors.ts` plus a few content changes (shorter text, a landmark-placed label, fewer
  labels), and the changed views were captured again. Also from that pass: ankle front views that
  show the whole foot now frame the foot (the camera had been a few centimetres from the toes), the
  talus is shown alone from above, and the knee Test items on the fossa nerves frame closer with
  biceps translucent.
- Not measured: a physical low-end phone/GPU.
