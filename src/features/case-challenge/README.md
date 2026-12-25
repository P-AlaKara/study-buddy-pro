# Case challenge engine

`engine.ts` is a pure, immutable state machine. It has no React, browser, Supabase, or clock dependencies, so the same case definition can drive the desktop/mobile UI and deterministic tests.

The state flow is:

```text
hook → investigate ⇄ commit → debrief
           │                    ▲
           └── deterioration ───┘
```

Use `createInitialState` and `beginCase`, then apply actions or differential changes. Action time is clinical case time rather than wall-clock time. When an action crosses a deadline, the engine inserts deterioration events at the authored minute; a long action is interrupted if the patient crashes before it completes.

The differential API records add, remove, rank, confidence, and evidence-tag changes with a timestamp and snapshot. `requestNextHint` follows authored tiers and point costs. `openCommit` freezes investigation actions until commitment is cancelled or submitted.

`commitCase` resolves diagnosis and treatment selections into `diagnosed`, `missed`, or `patient_lost`. `createDebrief` (`debrief.ts`) returns found and missed findings, a verdict on every test, what delays and treatments did to the vitals, harmful-action explanations, the replay timeline, teaching points, and the score breakdown.

## Assessment workbenches

Students assess the patient in three workbenches (History, Examinations, Investigations) that offer the same choices in every case, so the options never hint at the diagnosis. Three layers meet in `workbench.ts`:

1. **Catalogue** (`catalogue/`): history topics, examination components by system, and the investigation bank, each with its label, subtext, time and cost. Ids are dotted (`hx.travel`, `ex.respiratory.auscultation`, `ix.d_dimer`) and saved in encounters, so **never rename or reuse one**.
2. **Specialty layout** (`catalogue/specialties.ts`, `workbench-layout.ts`): the order of topics and systems, plus additions such as obstetric history. Investigations are only reordered: all of them can always be ordered.
3. **Case data**: a `CaseAction` names the entry it is filed under in `entry`. Choosing an entry completes every action filed there; the action is still the unit of evidence, scoring and safety gates. An action with no `entry` is offered under "Other".

`performItems(state, case, ids)` carries out choices. A set of tests runs bedside tests first, then all bloods in one wait, then each scan or procedure. If the patient deteriorates partway, the tests not yet started go on hold (`TESTS_HELD_TITLE`) and stay ticked.

What a choice shows is resolved in this order (`results/resolve.ts`); it is deterministic, so the same moment always gives the same result:

1. The case's own result, including its variants.
2. A value the case states elsewhere (its potassium appears in every panel that includes potassium).
3. Clinical rules: ranges by age and sex (`analytes.ts`), the case's `clinicalProfile` conditions (`conditions.ts`), and the live vitals (`physiology.ts`).
4. The catalogue's normal report.

History has no rules: a blank topic, or a field the case did not fill in, reads "Not documented". Findings carry a status (`present`, `absent`, `undocumented`, `not_applicable`) so silence is never mistaken for a negative.

A test is **low yield** (`results/relevance.ts`), and costs `scoring.perUnnecessaryTest`, when it is not a routine baseline, not written into the case, and not sensible for the patient's conditions or any listed differential.

Nothing on screen may reveal whether the case wrote an entry: labels, times and costs come from the catalogue, both kinds look the same, and `npm run test:workbench` checks this. The same goes for diagnoses: `diagnosisChoices` lists them alphabetically, and the commit window opens with none selected. A treatment's name and `riskNote` are read before it is chosen, so they give its own risks and never say whether it is right. Its response and safety warning say only what happens to the patient, unless it ends the case. The debrief explains the rest. `encounter-log.ts` turns completed actions into one entry per choice for the interaction history, patient chart and response card.

## State-dependent results

An action's response reflects the patient at the moment it completes, not the minute-0 script:

- `variants` on a `CaseAction` are tried in order; the first whose `when` holds (`afterActions`, `notAfterActions`, `afterDeterioration`, live `vitals` ranges) is merged over the base `result`, and may replace `vitalsEffect`. Conditions see the patient after any deterioration during the action, before its own effect.
- Result text and lab values can use live tokens — `{hr}`, `{bp}`, `{sbp}`, `{dbp}`, `{rr}`, `{spo2}`, `{temp}` (with offsets such as `{sbp-34}`) and `{rhythm}` — filled in with the vitals after the action's effect.
- The engine stores the resolved result on `CompletedAction.result`; UI code reads it through `resultForAction(state, action)`, never `action.result` directly.

ECGs are generated, not shipped as files: an `ecg` result carries `ecg: { preset }` and `ecg.ts` draws a print-style 12-lead (3×4 + lead II rhythm strip, 25 mm/s, 10 mm/mV, 4:3 to fill the viewer) at the heart rate recorded when the ECG was taken. Presets cover normal sinus, early PE, PE with right-ventricular strain, LVH with strain, and LVH with a pericardial effusion (low voltage + alternans). Use `ecgAnnotation([...leads], radius, label)` for the debrief answer ring. `components/result-media.ts` turns any result into the viewer's image source and attribution.

Radiology images live in `public/cases/<slug>/` with a matching `assets.manifest.json`. They are open-licensed (CC0 / public domain / CC BY-SA) and teaching overlays such as arrows or numbered labels are removed, so the "mark finding" exercise is not given away; the attribution text records that change.

Run `npm test` after changing the schema, validator, cases, or engine. Tests cover action application, deterioration, interrupted actions, safe-treatment gates, differential history, hints, scoring, win/loss/penalised paths for every shipped case, and validation failures.

Cases live in Supabase (`public.clinical_cases`) and are created, reviewed and published in the case studio (`src/features/case-studio/`, served at `/manage/cases` behind the `CONTENT_CREATOR_EMAILS` allowlist); see its README. Students read published cases through `cases.functions.ts` (library, player, featured case). Case images are uploaded to the `case-images` storage bucket; an asset's `url` points there, and older assets without one load from `public/cases/<slug>/`. The four files in `cases/` (pulmonary embolism, type A aortic dissection, diabetic ketoacidosis, ruptured ectopic pregnancy) are now seed data and test fixtures only (`SEED_CASES`); the app does not import them. Treatments may carry an optional `group` (a heading such as "Medications") used only by the studio.

When you change a seed case, the live copy does not change with it: publish it from the studio or write a migration, as `20261225120000_neutral_treatment_notes.sql` does (tested by `npm run test:case-bank`).

## Encounter UI

`components/case-challenge-screen.tsx` owns the encounter. While a case is being played it renders a fixed, full-viewport layer (`.case-immersive`): a pre-rendered hospital ward (`ward-backdrop.tsx`) fills the whole screen and every clinical control floats above it as ordinary DOM, HUD-style. The debrief renders normally inside the app shell.

From `lg` the floating layer is a three-column grid with two full-width rows above it:

- **Top bar** (`encounter-top-bar.tsx`): back, logo, case chip + title, simulated clock, efficiency, hints, signed-in initials.
- **Left**: `case-panel.tsx`, vertically centred beside the bed — setting, title, patient identity, chief complaint, presenting tags, the bedside vitals monitor (`vitals-monitor.tsx`: HR, BP, RR, SpO₂ and Temp tiles with live traces; see "Stability alerts" below), then the three clinical-tool launchers.
- **Centre**: the patient, with status chips ("Patient unstable", speaking) at the top.
- **Right**: the complete `interaction-history.tsx` timeline filling the column (independently scrollable with a thin lavender scrollbar; its enlarge toggle widens the column).
- **Bottom centre**: `clinical-dock.tsx` — the handover before the case starts, then a compact dock of four category buttons (History / Examinations / Investigations / Management). Tapping one raises its tray: a workbench from `components/workbench/`, or the treatment cards (one scrolling row, "Show all" for a grid). Tapping it again puts the ward back. The open system, search text and ticked tests (`WorkbenchView`) survive switching. In code the categories are still `ask | examine | test | treat`.
- **Bottom corners**: Dr. Ambrose (hints) on the left, **Commit diagnosis** on the right.

Surfaces are lavender-tinted, semi-transparent clay slabs (`.case-float-panel`, `.case-float-pill`, `.case-hud-*`) with modest blur so the ward reads through without hurting legibility.

Below `lg` (phones and tablets) the layer is a column laid out like a native app; the desktop layout above is untouched by it (`useCompactEncounter()` in `components/use-stage-framing.ts` decides which HUD renders):

- **Top bar**: back, the simulated clock alone in the centre (no case chip or title; those are in the case tools drawer, and the title stays as a visually hidden `h1`), and a **⋯** menu (`encounter-menu.tsx`) holding simulated time, efficiency, hints used and the tour.
- **Stage** (the space left over, the patient centred in it): a row with the case-tools button (badge = unread findings) and the history button (dot = a deterioration you haven't seen); the status chips and Dr. Ambrose's stabilisation prompt; the **latest-response card** (`LatestResponse` in `mobile-hud.tsx`: the newest result, "Added to chart", a link to the full history; it replaces the desktop finding toast); Hint and Commit in the bottom corners. On short stages the card and the prompt trim in steps (container queries on `.case-ui-center`) so nothing runs under the corner buttons.
- **Vitals strip**: the same monitor (`VitalsMonitor layout="strip"`): five narrow tiles with their traces, flags shortened to HI / LO.
- **Dock**: the same four categories. One opens in a bottom sheet in flow above the dock (the vitals rise with it); drag or tap its handle to expand or collapse it. Choosing an action closes the sheet so the response card shows the reply (keyboard focus returns to the category button). Searching for a test expands the sheet. Landscape phones lay the dock out in one row and hide the vitals while the sheet is open.
- **Drawers** (`HudDrawer`): case tools slide in from the left (tools list + patient details; a tool opens inside the drawer with a back button), interaction history from the right, opening at the latest entry. Both sit between the top bar and the dock, close on the scrim, ×, Escape or a swipe toward their edge, and keep their own scroll.
- **Tips** (`hud-tooltip.tsx`): every icon-only control has an `aria-label` and a tooltip, on hover or a long press on touch (the long press never also activates the control). Tips are compact-only (`HudTipsEnabled`).

`useStageFraming` sizes and positions the ward image so the patient (`stageFocus` in `patient-media.ts`) sits in the middle of the stage and stays put when the sheet opens; it also publishes `--hud-top-edge` / `--hud-dock-edge` for the drawers. Everything respects the safe-area insets. The app's own header and tab bar are hidden while the encounter is up.

There are exactly three clinical tools — patient chart, clinical notes, differentials — declared once in `WORKSPACE_TOOLS` / `workspaceToolMeta` (`components/case-constants.ts`) and consumed by both the case panel launchers and `clinical-workspace.tsx`. The workspace deliberately has **no tab strip**: it renders the single tool that was requested, with a back button to the patient, so opening "Clinical notes" never also presents the chart and differentials.

## Stability alerts

Students lose patients by investigating while the patient deteriorates. The encounter therefore shows how stable the patient is and, when they are critical, prompts the student to reprioritise. It never pauses the clock, changes the case or acts for the student.

`stability.ts` (pure, like the engine) grades the patient as `stable`, `concerning` or `critical` in three layers, each of which can only raise the level:

1. Each vital against fixed bands (`vitalStatus`): amber when abnormal, red when dangerous.
2. An aggregate early-warning score using the NEWS2 bands for HR, systolic BP, RR, SpO₂ and temperature (no consciousness or oxygen terms). 7 or more is critical even with no single red reading; the vitals scoring 3 then turn red. The PE patient arrives critical this way.
3. The case's own deterioration rules. A rule that has fired and whose `action` has not been done means the patient is still getting worse. If it has a `lossAtMinute`, the patient is critical whatever the numbers say, and the abnormal vitals it pushes turn red. This is why 214/118 reads as an emergency in the dissection case. Rules still pending are ignored, so the alert never reveals what the case expects before the patient shows it.

`assessStabilityAlert` replays the encounter's completed actions through the engine to follow the current critical stretch (an "episode"): when it began, whether the patient has got worse since (a rule fired, another vital turned red, a red vital moved clearly further, or the score rose by 2), and whether a treatment was started while critical. `stabilityGuidance` turns that into one of four prompts: unstable, deteriorating further, still unstable despite treatment, or worse despite treatment. None of them names a diagnosis or a treatment; a test checks this against every seed case.

In the encounter (`components/use-stability-alert.ts`):

- The vitals monitor gets a "Needs attention" (amber, triangle) or "Patient unstable" (coral, octagon) row and ring. Abnormal tiles carry a HIGH / LOW flag, outlined when abnormal and filled when dangerous, so the level never depends on colour alone. A "Patient unstable" chip sits over the patient.
- When the patient first becomes unstable (including on arrival, once the student takes over) or gets worse, a cue runs for about four seconds: the ring and chip ripple and the status row lights three times. Under reduced motion it is a still, solid highlight instead.
- `stability-prompt.tsx`: Dr. Ambrose's prompt under the vitals (on the stage, under the status chip, below `lg`), with **View treatments**, which opens the Management tray and focuses it without choosing anything. It is free and is not a hint (hints still live only behind the Ambrose button). The student can hide it; it returns only when the situation changes (worse, treated but still unstable, or a new episode). The commit dialog and returning from it do not replay anything.
- Changes are announced once: assertively when the patient becomes unstable or worsens, politely when they improve.

## First-run tour

`components/case-tour.tsx` is a spotlight walkthrough narrated by Dr. Ambrose. It opens automatically the first time any case is opened in a browser (`localStorage` key `jua-case-tour`, set on finish or skip; see `case-tour-storage.ts`) and can be replayed from the **Tour** button (the top bar from `lg`, the **⋯** menu below it).

- The copy lives in `components/case-tour-steps.ts`, in the order a student meets each part of the screen. Each step names `data-tour` anchors in order of preference; the first one on screen is ringed (desktop and phone place things differently), and with no match the card is centred.
- When you move or rename a HUD control, keep its `data-tour` attribute. The anchors are `patient`, `vitals`, `handover`, `clock`, `dock`, `tray`, `tray-card`, `history`, `tools`, `tool-differential`, `hint`, `score`, `hints-used`, `commit` and `tour-button`, plus the compact HUD's `tools-button`, `history-button` and `more-menu`. Steps about something that lives in a drawer open it through `TourControls.openTools` / `closeTools` (a no-op on desktop). Hidden elements (`visibility: hidden`, e.g. a closed drawer) are never ringed.
- The tour blocks clicks on the HUD. It changes state only through `TourControls`: the handover step takes over the case (this costs no time), and the action step opens the History tray as an example, then closes it again.

## Ward backdrop

The ward is a static image, not a live scene (the earlier Three.js / React Three Fiber ward was removed; `three` remains a dependency only for the anatomy lab).

- `components/patient-media.ts` — `wardImageForCase(case)`: an explicit `patient.model` wins, otherwise `patient.sex` picks the female or male ward render in `public/patients/` (see its `ATTRIBUTION.md`). Each entry carries a `srcset`, intrinsic size, a focal point (the patient's face, plus a phone-only horizontal nudge) for the desktop `object-position`, and a `stageFocus` (the point centred in the phone / tablet stage). Tune framing there.
- `components/ward-backdrop.tsx` — `WardBackdrop` renders the image at `object-fit: cover` with the focal point as `object-position` (or, below `lg`, at the size and offset `useStageFraming` computes), fades it in once decoded, and stacks two inert light layers over it. `PatientStatusChips` renders the distress / speaking chips over the patient.
- `styles.css` (`.case-ward*`, `.case-float-*`, `.case-hud-*`) — the depth treatment: ambient light + window glow + a faint lavender→blue grade, a vignette that stays clear over the patient, and frosted, layered-shadow HUD surfaces. Keep effects cheap: gradients, `backdrop-filter` on panels only, no filters on the image and no continuous animation.

Hints have one home: the floating Dr. Ambrose button (all breakpoints) opens `HintPanel`. Do not re-add a second hint surface inside the workspace.

## Character components

`components/patient-avatar.tsx` renders the authored patient as an accessible inline SVG. Skin tone, hair, outfit, age cues, sex, expression and live respiratory rate all affect the portrait; breathing cadence is derived from the current RR. `components/dr-ambrose.tsx` provides the shared mentor in avatar and logo variants with six expressions. His identity lives in `config.ts` so hints, onboarding, loading states and debriefs use one source of truth.

Character animation is CSS-only and decorative. The global reduced-motion rule collapses it to a single frame while preserving every clinical state in text and SVG labels.

## Debrief and sharing

`components/case-debrief.tsx` turns the immutable end state into the outcome banner, chronological decision replay, assessment review (key findings found and missed, with where each one was), investigation choices, what your decisions changed, harmful-action review, score breakdown, mock comparison and annotated artifact review. It also produces a plain-text result and a downloadable SVG result card entirely in the browser; no attempt or patient data is uploaded by the sharing flow.
