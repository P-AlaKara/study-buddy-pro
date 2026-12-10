# Anatomy Lab — Histology Lab

A virtual-microscopy lab for normal histology. The micrograph is the centre of every screen:
students observe, investigate, identify, compare, explain and recall tissue morphology on real,
individually licensed specimens with annotations.

> **Status: published — expert review still needed.** The epithelial pilot (2026-11-28) and the
> tissue expansion (2026-11-29: connective tissue, cartilage, bone, blood, muscle, nervous tissue
> and three organs — see [Expansion](#expansion-2026-11-29)) are live for students, but every
> annotation, explanation, hint and answer was drafted with AI assistance and has **not** had
> histologist review. It was published ahead of review on purpose; a proper review pipeline
> will come later. Review status stays recorded on every record (`reviewStatus: "draft"`) and is
> kept out of the student interface. Asset rights were checked against each source page (see
> [Media rights](#media-rights)) and the rights gate still applies.

## Implementation plan (written before the build; kept as the design record)

### 1. Audit findings → what is reused

| Existing piece                                                                      | Reuse                                                                                                                                                         |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pathways/engine/` (types, validate, lifecycle)                                     | **Extended, not duplicated.** Same attempt reducer (check / hint / retry / reveal / skip), same deterministic validation and `normaliseAnswer`.               |
| `match_pairs`, `multi_choice`, `single_choice`, `label_anchors`, `categorize_items` | Used as-is or as the validation core of the histology templates.                                                                                              |
| `identify_image_region` (diagram regions)                                           | Extended with a **micrograph** form: a point in normalised image space, validated by polygon/point hit testing with authored tolerances and multiple regions. |
| `anatomy-lab.css` (`al-*`) + `pathways.css` (`gw-*`)                                | Dark workspace tokens, clay panels, buttons, bottom sheet, activity widgets, callouts and tray.                                                               |
| `PublicationPill` / `SHOW_PREVIEW_BADGES`                                           | Shared publication pill (shows nothing for published content).                                                                                                |
| Clay tokens (`clay-card`, pastel tokens, Nunito)                                    | Landing and topic pages.                                                                                                                                      |
| tsc → node test pattern                                                             | `npm run test:histology`.                                                                                                                                     |

Not present, so built here: a 2D image viewer, micrograph annotations, specimen/asset/rights
records, comparison, practice sessions. There is no Practice Centre, so only a reusable contract is
provided (§21). Pathway progress is untouched: histology never imports the progress store.

### 2. Architecture

```text
histology/
├── schema.ts            Topic, Feature, Asset (rights), Specimen, Annotation, Guide, Comparison,
│                        HistologyActivity (+ Practice Centre metadata)
├── geometry.ts          Pure: point-in-polygon, tolerances, polygon validity, crop transforms
├── viewport.ts          Pure: fit / zoom-at-point / pan / clamp / screen↔image conversion
├── validate.ts          Content + publication validator (ids, refs, geometry, versions, rights,
│                        review, leakage) — run by tests, never shown to students
├── search.ts            Local index over topics, specimens, features, aliases, stains, sources
├── practice.ts          Session builder (filters, no silent duplicates, disclosure)
├── policy.ts            What may be shown (names, labels, info, attribution) in each mode
├── content/             Data: taxonomy, topics, features, assets, specimens, annotations,
│                        guides, comparisons, activities; derivatives.gen.ts (generated)
├── viewer/              MicroscopeViewer (still-image adapter), minimap, overlay, handle API
└── ui/                  Landing, topic page, workspace (explore / guide / activities / compare),
                         practice, activity views
```

**Viewer adapter.** `MicroscopeViewer` exposes an imperative handle — `reset`, `fit`, `setZoom`,
`focusRegion`, `highlight` / `clearHighlights`, `setAnnotationsVisible` — and events `onStatus`
(loading / ready / error), `onPointSelect` (normalised image coordinates), `onAnnotationSelect`,
`onViewportChange`. Pointer and touch positions are converted to image space inside the viewer,
so validation never sees DOM coordinates or zoom. Drags, pinches and wheel zooms never count as
selections (movement threshold + multi-pointer rule). The still-image adapter loads a preview first
and swaps to the full-resolution derivative only when the displayed scale exceeds the preview's
pixels; the handle is the seam for a future tiled adapter (OpenSeadragon/DZI) — not needed for
still images at ≤ 3.3k px, so no dependency is added now.

**Coordinates.** Annotations are stored in normalised `[0,1]` coordinates of the asset's canonical
frame (the version-pinned crop of the original). Every derivative is a uniform scaling of that
frame, so coordinates hold at every size; crops are transformed explicitly (`geometry.ts`), and an
annotation's `imageVersion` must equal its asset's version or validation fails.

**Activities.** Histology templates are added to the shared engine union:
`identify_image_region` (micrograph form), `identify_tissue`, `compare_tissues`,
`classify_tissue`, `label_micrograph`, `spot_the_error`; plus `match_pairs` / `multi_choice`
reused. All run through the same `attemptReducer`; histology sessions keep attempts in React
state only and never emit pathway completion.

### 3. Content model

- **Topic** (tissue template: classification, organisation, morphology, layers, nuclei, ECM,
  characteristic features, locations, function, commonly confused tissues + clues).
- **Feature** (canonical microscopic structure: nucleus, lumen, basement membrane, goblet cell…).
- **Asset** (one source image: source page, creator, licence, rights status, verification date,
  modifications, version, crop) — rights gate is hard: only `verified` + commercially compatible
  assets can be referenced by usable specimens.
- **Specimen** (canonical record of one micrograph: topics via relationship tags, organ, species,
  stain, preparation, orientation, source-stated magnification, calibration (none in the pilot),
  visible features, limitations, `preparationId` so photos of one slide are not counted as
  independent specimens).
- **Annotation** (point / polygon / box geometry, label anchor, feature ref, specimen-specific
  description, author, provenance, review status, image version).

### 4. Image sourcing and licensing

Investigated: BCC Bioscience Image Library (CC0, per-photo licence verified on Flickr — primary
source), Wikimedia Commons (per-file licence via the API; CC0 / PD / CC BY / CC BY-SA only), AAA
Virtual Microscopy Database (discovery only — no redistribution right), University of Michigan
Histology (not ingested — reference terms do not grant commercial redistribution). Non-commercial
(NC) and no-derivatives (ND) licences are excluded automatically.

### 5. Pilot coverage

Simple squamous, simple cuboidal, simple columnar, pseudostratified, stratified squamous and
transitional epithelium, each with ≥ 1 annotated reference specimen, independent alternative
specimens where licensed material exists, guided discovery, region and tissue identification,
comparisons and practice. Every other topic in the taxonomy is listed as planned.

### 6. Performance, accessibility, phases, testing

- Static content, versioned immutable derivatives (thumb ≈ 480 px, preview ≈ 1600 px, full =
  native), lazy full-resolution loading, one SVG overlay with few elements, rAF-batched viewport.
- Keyboard pan/zoom, annotation list as buttons, neutral numbered regions as an alternative to
  precise pointing, select-term-then-target labelling, colour-independent feedback, reduced
  motion.
- Phases: engine + maths → content schema + validator → assets/derivatives → annotations →
  viewer → workspace → comparison → practice → pages/search/routes → tests and browser QA.
- Tests: `npm run test:histology` (unit + content), regression of all existing suites, tsc,
  eslint, build; browser journeys in a scratchpad harness (no browser test runner exists).

---

## As built

### Routes

| Route                                       | Screen                                                                     |
| ------------------------------------------- | -------------------------------------------------------------------------- |
| `/labs/anatomy/histology`                   | Landing: search + filters, topic cards, planned taxonomy, all specimens    |
| `/labs/anatomy/histology/topics/$topicId`   | Topic overview: objectives, morphology, confusions, specimens, actions     |
| `/labs/anatomy/histology/lab?…`             | Microscope workspace (lazy, full viewport): Explore · Compare · Activities |
| `/labs/anatomy/histology/practice?topics=…` | Independent practice (lazy): set-up → one item at a time → recap           |

Workspace search params: `specimen`, `topic`, `mode` (`explore`/`activities`/`compare`),
`activity`, `cmp` + `cmode` (`free`/`guided`/`independent`), `a`, `b`. Specimen and asset ids
are neutral (`hs-001`, `bcc-…`, `wc-<sha1>`), so URLs and image paths never name a tissue.
Practice never puts item ids in the URL. The Anatomy Lab home links to the lab. All routes sit
behind `VITE_ENABLE_ANATOMY_LAB` and the existing app-wide sign-in gate (no new auth).

### Engine changes (shared with pathways)

In `pathways/engine/` — extended, not duplicated:

- `MicroscopyActivityDef` (+ `EngineActivity` = pathway activities ∪ micrograph activities). The
  pathway content union `ActivityDef` is unchanged, so pathway code never handles histology types.
- Templates: `identify_image_region` (micrograph form: `{kind:"point"}` responses validated by
  `ValidationContext.hitRegion`, or a numbered `{kind:"region"}` alternative), `identify_tissue`,
  `compare_tissues`, `classify_tissue`, `label_micrograph`, `spot_the_error`; `single_choice`,
  `multi_choice` and `match_pairs` reused as-is.
- Wrong-answer regions are checked in authored order (most specific first; the validator rejects
  a nested region listed after its container).
- Lifecycle: `retry` may `clear` the response (histology's Try again resets inputs, never the
  viewport); `canReveal` is now also true while revising after an attempt (pathways benefit too —
  Show solution no longer disappears when a student edits a wrong answer). All 45 pathway tests pass.

### Viewer adapter (`viewer/microscope-viewer.tsx`)

Handle: `reset`, `fit`, `zoomBy`, `setZoom` (digital zoom), `focusRegion(ids | box)`,
`highlight` / `clearHighlights`, `setAnnotationsVisible`, `getViewport` / `setViewport`. Events:
`onStatus` (loading/ready/error), `onPointSelect` (normalised point), `onAnnotationSelect`,
`onViewportChange` (viewport, digital zoom, visible box). Input: drag/one-finger pan, wheel and
pinch zoom about the pointer, double-click zoom, keyboard (arrows, +/−, 0, Enter at a crosshair in
point mode). A selection is a short press that moved < 6 px with one pointer — gestures never
select. Preview first; the full derivative is decoded off-screen and swapped in only when the
screen needs more pixels (≥ 1.3× stretch). Region outlines live in image space inside the
transformed stage (non-scaling strokes, dark under-stroke instead of filters), so panning only
moves a composited layer; markers, tags and the answer pin are screen-space. Minimap when zoomed.
A tiled (DZI/OpenSeadragon) adapter can implement the same handle; not needed at ≤ 3.3k px.

### Leak prevention (`policy.ts`, tested)

While an answer-sensitive item is unresolved: no annotation overlay, no reference panel, no
specimen switcher; names hidden when they would reveal an identification (a locate task keeps the
specimen name); image credit shows creator + licence while the source title and link (which name
the tissue) follow the answer; numbered regions are neutral ("Region 3"). Practice and independent
comparison conceal names until each item is answered or its solution is shown. Credits for the
whole catalogue are hidden while answering.

### Persistence

None. Topic visits, specimen views, annotation clicks, attempts, practice sessions and recaps live
in React state and vanish with the page. The histology code never imports the pathway progress
store, server functions, Supabase, `localStorage`, `sessionStorage` or IndexedDB (a test greps for
them). The URL only carries navigation (specimen/topic/mode).

## Image hosting

Since 2026-11-30 the micrographs are **not in the repository**. Each asset's four WebP derivatives
live in the public Supabase Storage bucket `histology` (migration
`20261130120000_histology_media_bucket.sql`), under versioned keys
`<asset-id>/v<version>/{icon,thumb,preview,full}.webp`, uploaded with a one-year cache lifetime. A
changed image needs a new asset version, which gives it new keys, so a cached copy is never stale.
Browsers load them with plain `<img>` tags from the storage CDN (no canvas, so no CORS setup).

| Piece                                    | Role                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------- |
| `scripts/histology/assets.json`          | Originals: URL, SHA-1, size, crop, version (input)                              |
| `scripts/histology/build_derivatives.py` | Builds derivatives into the git-ignored `.histology-media/`                     |
| `scripts/histology/derivatives.json`     | Generated manifest: sizes, object keys and public URLs (source of truth)        |
| `content/derivatives.gen.ts`             | Generated from the manifest; `HISTOLOGY_MEDIA_BASE` + per-file `path` and `url` |
| `scripts/histology/upload-media.ts`      | Uploads missing objects (`--apply`), checks every public URL (`--verify`)       |

The public base URL is baked in at build time from `SUPABASE_URL`, so the deployed app needs no
extra environment variable. Moving to another project: `python3
scripts/histology/build_derivatives.py --gen-only --media-base <url>` and re-upload. The tests
check that every derivative URL points at its versioned object and that `public/histology` does
not come back; the file sizes are checked against `.histology-media/` when that folder exists.

The images committed before the move (ffbec42, de7a72a) remain in git history.

## Media rights

Checked 2026-11-28 on each image's own source page. Only CC0, public domain, CC BY and CC BY-SA
images are used; NC/ND licences are excluded by the gate (`licences.ts`). The register with exact
source URLs, creators, SHA-1s, licences and modifications is `content/assets.ts`; the pipeline
input is `scripts/histology/assets.json`.

| Source                                                          | Images | Licence      | How verified                                                    |
| --------------------------------------------------------------- | -----: | ------------ | --------------------------------------------------------------- |
| BCC Bioscience Image Library (Flickr 146824358@N03)             |     45 | CC0 1.0      | Per-photo Flickr licence field (licence id 9) + collection page |
| Wikimedia Commons — Mikael Häggström (6 normal-tissue images)   |      6 | CC0 1.0      | Commons file page licence via MediaWiki API                     |
| Wikimedia Commons — Ed Uthman (renal corpuscle, PAS)            |      1 | CC BY-SA 2.0 | Commons file page licence via MediaWiki API                     |
| Wikimedia Commons — Echinaceapallida (3 epithelia)              |      3 | CC BY-SA 4.0 | Commons file page licence via MediaWiki API                     |
| Wikimedia Commons — Lorenzo Apolloni (oesophagus)               |      1 | CC BY 4.0    | Commons file page licence via MediaWiki API                     |
| Wikimedia Commons — Assassin3577 (airway)                       |      1 | CC BY-SA 3.0 | Commons file page licence via MediaWiki API                     |
| Wikimedia Commons — M. Gebauer (ileum, cropped)                 |      1 | CC BY-SA 4.0 | Commons file page licence via MediaWiki API                     |
| Wikimedia Commons — “Pathologist without beard” (renal medulla) |      1 | CC BY 4.0    | Commons file page licence via MediaWiki API                     |

Media added on 2026-11-29 live in `content/assets-expansion.ts`. Crops: the ileum (signature in
the corner, CC BY-SA so the adaptation is shared alike) and the Häggström skin photo (dark mark on
the top edge).

Investigated but **not ingested**: AAA Virtual Microscopy Database (discovery only; access is not
a redistribution right) and University of Michigan Histology (terms do not grant commercial
redistribution). Commons candidates **rejected** on quality or accuracy: “Cubic epithelium”,
“Human Simple Squamous Epithelium Tissue”, “Transitional epithelium.jpg” (Netha Hussain),
“Oesophagus09” (phone photos through the eyepiece: vignetting, blur, a pointer); “Juxtaglomerular
cells” (eyepiece pointer over the tissue); Ward's/Turtox bladder distended/collapsed (pointer and
moiré banding); “Trachea and esophagus seen from a histological section” (shows lung, not the
title's tissues); Stanka “Niere (1)” (annotation asterisk burned into the pixels); BCC thyroid
(follicle lining only marginally resolvable at 100×). One BCC photo (26915092637) was skipped
because its Flickr page could not be read to verify the licence.

The CC BY / BY-SA images are attributed in the workspace (specimen panel, Credits) as creator,
title, licence and source link; cropped CC BY-SA images (eyepiece surround removed) are shared
under the same licence. Jua's annotations and text are separate works layered on top.

## Pilot coverage

| Topic               | Reference specimen (annotations)    | Independent preparations | Notes                                                                                                   |
| ------------------- | ----------------------------------- | -----------------------: | ------------------------------------------------------------------------------------------------------- |
| Simple squamous     | Renal corpuscle, PAS (5)            |                        3 | Two whole mounts (frog, human) show surface view only                                                   |
| Simple cuboidal     | Kidney tubules (6)                  |                        3 | Also tagged on the renal corpuscle (tubule)                                                             |
| Simple columnar     | Intestinal fold, trichrome-type (8) |                        2 | Oblique cut at the fold tip is taught as a trap                                                         |
| Pseudostratified    | Trachea 200× (5)                    |                        2 | **Limit:** no licensed image resolves nuclear levels or single cilia crisply; no activity asks for them |
| Stratified squamous | Non-keratinised, H&E (6)            |                        2 | Organ of the BCC slide not stated by the source                                                         |
| Transitional        | Bladder fold, H&E (5)               |                        2 | **Limit:** relaxed state only; no suitable distended-bladder image                                      |

17 specimens (11 BCC + 6 Commons), 71 annotations, 6 guides (26 cards), 4 comparison pairs,
41 activities (all 8 required templates). Same-slide photos at other magnifications are listed but
never counted as independent. No specimen has a verified calibration: the viewer reports digital
zoom only and never draws a scale bar; source-stated magnifications are labelled as such.

How annotations were made: hand-placed on gridded crops of each v1 frame, then verified by
rendering the geometry back onto the image (`scratchpad` tools, not shipped), with tolerances only
on thin bands and points. Nothing was auto-detected. Every annotation is unreviewed (`reviewStatus: "draft"`).

## Review status (published without expert review)

All topics and activities are `published`; nothing has been reviewed yet, and **this content should
still be reviewed** even though students can use it. Review does not gate publication:
`validateContent()` checks correctness and media rights only (0 errors), and lists what is
unreviewed for information (`unreviewed`, printed by `npm run test:histology`). Until a review
pipeline exists, a reviewer should:

- Check every annotation (geometry and description), specimen description, topic text, guide card,
  comparison prompt, activity answer, hint and explanation, then set `reviewStatus: "reviewed"`.
  Check first: the stain and organ notes on BCC slides (not stated by the source), the frog whole
  mount's pigment cells (deliberately unlabelled), the pseudostratified 200× annotations,
  umbrella-cell band extents, and the trichrome oesophagus muscle (type not identified).
- Record textbook editions and pages in `content/sources.ts`.
- Have the media register confirmed legally (licences were checked by retrieving each source
  page's licence field, not by a lawyer).

## Phones and tablets

Below `lg` (`useIsMobile` in `ui/workspace.tsx` now follows the app-wide compact breakpoint) the
microscope, Compare and Practice use `ui/compact.tsx` (desktop unchanged): a top bar (back, the
specimen as a title that opens the specimen list, ⋯ menu with specimens, reset, full screen,
credits and exit), the mode row under it, a tool strip floating above a draggable sheet
(peek, half, full), and Information / Structures tabs in Explore. Compare shows A, B or both
(stacked; side by side when sideways), and the pane tools wrap under the specimen picker when a
pane is too narrow for both. On a phone held sideways (`hlSideways`) the sheet docks to the right
as a full-height panel; `--hl-side-r` is the room it leaves, and the tool strip, zoom readout,
minimap and pane switch centre or align within the rest. Picking a structure from a list (or a
guided discovery card) while the sheet is full lowers it to half, and closes the specimen drawer,
so the zoom to it can be seen. The landing page moves stain, preparation and the two
checkboxes into a Filters sheet and shows topic and specimen cards as rows on phones; topic,
pathway and module pages draw their own app bar (back + title) like other focused pages.

## QA

- `npm run test:histology` — 32 tests (storage-hosted media, no reused source image, a practice item for every topic, plus): content validation on the real catalogue; validator
  rejections (duplicates, broken refs, crossing polygons, version mismatches, NC/pending rights,
  missing attribution, missing answers/feedback, unresolvable or
  invisible targets, invalid comparisons, prompt/hint leaks); geometry (point-in-polygon, concave
  shapes, isotropic tolerances, crops and reframing, alignment across derivatives); viewport maths;
  every template's validation; every locate task's accepted and distractor regions; lifecycle
  (no reveal on first error, retry clears inputs, solution after an attempt, gestures are not
  attempts); rights gate; leak policy; search; practice sessions and recap; local derivative files'
  real WebP dimensions; and a static no-persistence check.
- Browser journeys (headless Chrome against a scratchpad Vite harness with the real feature code
  and images; no browser runner exists in the repo, so they are not part of `npm test`):
  catalogue → topic → specimen → annotation; zoom/pan → identify region → feedback → retry →
  keyboard crosshair → correct; comparison with independent and synchronised zoom and an
  independent comparison; practice concealment, shortfall disclosure, recap and retry-missed;
  search → specimen → explore; mobile 390×844 with touch tap, pinch and an activity; failed image
  (error card, retry), specimen without annotations, unknown comparison and topic; labelling by
  select-then-place and menus; spot-the-error on the image; guide cards; classify gallery; guided
  comparison highlights; storage empty after practice.
- 2026-11-29 expansion, same harness: landing page with all live groups, topic page (compact bone),
  microscope on new annotated specimens (skin, cardiac), a locate activity (neutrophil) with names
  hidden, and the grouped practice set-up at 390 px. The histology content chunk is now ≈ 83 KB gz.
- Measured baselines (production build, local server, cache disabled, headless Chrome with
  software rendering — real GPUs will be faster): catalogue ready 1.6 s (JS 125 KB gz, CSS 46 KB,
  thumbnails ≈ 260 KB lazy); first specimen view 0.36–0.6 s (preview 280 KB + list icons 81 KB);
  full resolution swapped in ≈ 0.8–1 s after zooming; pan p95 frame 50 ms desktop / 16.7 ms at
  390 px with 4× CPU throttle, no long tasks; JS heap flat (≈ 3 MB) over 34 specimen switches;
  slow network (150 ms, 200 KB/s): first view 2.4 s, full image 5.5 s (preview stays usable).
  Not measured: a physical low-end phone.

## Expansion (2026-11-29)

Sourced from an external shortlist of ~79 Commons links (most entries arrived without URLs, so
each was traced to its Commons file; BCC files were then fetched from Flickr and re-verified
there). Everything is AI-drafted and unreviewed, like the pilot.

| Group             | New topics (reference specimen · annotations)                                                                                                                                           |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Connective tissue | Loose areolar (spread, 4) · adipose (3) · reticular (silver, 3) · dense regular (tendon, 3) · dense irregular (elastic-stained dermis, 4)                                               |
| Cartilage         | Hyaline (5) · elastic (4) · fibrocartilage (3)                                                                                                                                          |
| Bone              | Compact bone (ground section, 4)                                                                                                                                                        |
| Blood             | Peripheral blood smear (Wright's, 5)                                                                                                                                                    |
| Muscle            | Skeletal (teased, 4) · cardiac (5) · smooth (3)                                                                                                                                         |
| Nervous tissue    | Motor neuron (spinal cord smear, 4) · peripheral nerve (5) · Pacinian corpuscle (5)                                                                                                     |
| Organs            | Thin skin (6) · prostate (3) · colon with lymphoid aggregate (4)                                                                                                                        |
| Epithelium        | New alternatives only: renal medulla and ovarian surface (cuboidal), ileum and endometrium (columnar), a second BCC slide for pseudostratified (400×, cilia not resolved — not claimed) |

Totals now: 25 topics, 59 specimens (45 BCC + 14 Commons), 148 annotations, 6 guides,
6 comparisons (new: skeletal vs cardiac, hyaline vs elastic), 90 activities. Nine topics have only
one independent preparation (validator warning, printed by the tests).

**Duplicates not ingested.** The shortlist's BCC epithelial entries ("simple cuboidal specimen 1–3",
etc.) are other photos of the six BCC slides already used by the pilot, so they would add no
independent preparation; only one new BCC slide (the cartilage slide's epithelium) was added. The
"respiratory: pseudostratified" and "cardiovascular: cardiac muscle" entries are cross-listings of
the same files.

**Rejected from the shortlist** (licence fine, content not): “Normal adult kidney” and “Normal
pediatric kidney” (ultrasound images, not histology); “Spleen sample” (photo of a fish being
sampled at sea); “Normal HandE.JPG” (217 × 159 px); “Epidermis histology 2014” (labels burned into
an eyepiece photo); “2415 Histology of StomachN” (labelled OpenStax drawing); “Microscopic
Histological Sample of the Human Colon” (vignetted eyepiece shot, 641 px); “Histological section of
the large intestine (colon)” (out of focus); “Histology of liver tissue from a gallbladder
resection” (liver surface by the gallbladder bed, no lobular landmarks — not a normal reference);
“Cytology of benign follicular epithelial cells” (Pap-stained cytology with stated nuclear
pleomorphism); “Immunohistochemistry of CD10 in normal tonsil” (IHC, outside normal routine
histology). From BCC itself, “Intercalated Discs in Cardiac Muscle” was rejected because the discs
are not discernible.

**Not claimed where the image doesn't show it:** intercalated discs, nodes of Ranvier, cilia on the
new pseudostratified field, the striated border on the ileum, single isogenous groups, platelets.
Organs the source does not name are recorded as "not stated" with the appearance-based reading in
the limitations.

## Authoring a specimen, topic or activity

1. Verify the image's licence on its own page; reject NC/ND and anything unverifiable.
2. Add it to `scripts/histology/assets.json` (neutral id, URL, SHA-1, size, optional crop), run
   `python3 scripts/histology/build_derivatives.py --only <new ids>` (add `--originals DIR` with
   files named `<asset-id>.<ext>` to avoid re-downloading; Commons rate-limits hard), upload with
   `bun scripts/histology/upload-media.ts --apply`, then check with `--verify`. Add its rights
   record to `content/assets.ts` / `assets-expansion.ts`. See [Image hosting](#image-hosting).
3. Add a `SpecimenDef` (topic tags, basis of every fact, visible features, limitations) and
   annotations on that asset version; bump the asset version (and re-author) if the frame changes.
4. Add guides, comparisons and activities; locate tasks must annotate every instance of their
   target or say which one they mean.
5. `npm run test:histology` — fix every error. New content can be published straight away; leave
   `reviewStatus: "draft"` until a reviewer has checked it.
