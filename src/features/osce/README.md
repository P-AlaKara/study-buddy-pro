# OSCE

Five digital OSCE station types sharing one student journey:

| Type                                  | Kind         | Engine           | Formats                         |
| ------------------------------------- | ------------ | ---------------- | ------------------------------- |
| History Taking                        | conversation | `engine.ts`      | Guided · Free-form · Live voice |
| Communication & Counselling           | conversation | `engine.ts`      | Guided · Free-form · Live voice |
| Data Interpretation                   | task         | `task-engine.ts` | Guided · Free-form              |
| Clinical Reasoning & Management       | task         | `task-engine.ts` | Guided · Free-form              |
| Clinical Handover & Case Presentation | task         | `task-engine.ts` | Guided · Free-form              |

Journey: hub (`/osce`) → scenario library (`/osce/library/$stationType`) → station
(`/osce/$stationId`: setup → voice readiness check for voice → door note → task → examiner viva →
debrief). An in-progress attempt is kept in `sessionStorage` (`run-storage.ts`) so a reload resumes it.

- **Quit Station** (header, door → viva): confirmed in a dialog, then the runner clears the stored
  run, ends any voice connection (client + `endOsceVoiceCall`) and returns to `/osce`. Nothing is
  recorded for a quit attempt; completed attempts are untouched.
- **Retry station** (debrief): remounts the runner with a new attempt ID, same mode and format, from
  the door note; hints reset. The previous result stays saved.
- **Student-facing copy** describes formats (Guided, Free-form, Voice), not the technology behind
  them; `student-error.ts` replaces internal error text that mentions it. The voice privacy notice
  on the readiness check is deliberately kept.

## Hints (`hints.ts`)

Practice mode: up to three hints per attempt (Learn: three free coach tips; Exam: none), via one
`HintButton` in the station header with a small popover (on phones, in the Tips sheet). A hint is only
recorded when one is given.

- Conversation: `conversationHint` suggests the next useful card — a pending patient question, an
  open cue, then the model consultation order — skipping anything done or already hinted (the card
  is stored on the nudge). Only the card's wording is shown, never checklist coaching lines (some
  carry the reasoning under test). Free-form asks the server (`requestOsceAiNudge`), which uses the
  grounded hint as focus and fallback; Voice sends the transcript so far (`requestOsceVoiceHint`).
- Task stations: `taskHint` gives the authored hint for the current section, or the next section
  the student hasn't finished; capped by `MAX_TASK_HINTS`.
- Scoring is unchanged: each Practice hint costs its station's authored nudge tier / `hintCost`.

## Onboarding tour (`tour/`)

A first-run tour that follows the student through the real pages. `OsceTourProvider` sits in the
`/osce` layout; each screen calls `useOsceTourPage(...)` and marks controls with `data-osce-tour`
anchors (keep them when moving controls; a step without a visible anchor shows centred). Steps are
in `tour-steps.ts` and adapt to station kind, format and mode. "Wait" steps leave only the
highlighted control clickable and advance when the page changes; "interactive" steps keep Next.

- Starts by itself once per account (localStorage `jua-osce-tour:<userId>`) on the hub, library
  or setup; progress lives in sessionStorage. Replay: **Take a tour** (hub, library, setup, debrief)
  or **Tour** in station headers.
- Every runner clock checks `useOsceTourClockPaused()`, so reading, task, voice and viva time stop
  while the tour is open on a timed page. Starting the tour by hand during an Exam-mode station
  shows a notice instead (opening it would pause the clock).

## Phones and tablets (compact layout)

Below `lg` (64rem) the OSCE screens use a native-app layout; desktop JSX is unchanged. The hub and
library are server-rendered, so they switch with CSS (`lg:hidden` / `max-lg:hidden`). The station
stages are client-only and branch in JS with `useCompactLayout()` (`src/hooks/use-compact-layout.ts`,
called after every other hook). Styles live in the "OSCE on phones and tablets" block of `styles.css`.

- **Live stations** (consultation room, task room, voice room, viva) render inside `LiveStation`
  (`compact-chrome.tsx`), a fixed full-viewport shell. The top row holds the Quit pill and the station
  timer; it replaces the Door → Station → Viva stepper. Beneath it, `StationTools` tiles each open a
  `BottomSheet` (`src/components/bottom-sheet.tsx`):
  - Conversation: Checklist · Notes · History · Tips.
  - Task: Checklist · Notes · Materials · Tips.
  - Voice: Task · Notes · History · Tips.

  The patient card stays pinned while the prompt cards scroll under it. Guided categories sit in one
  horizontal chip row. The bottom bar puts Finish task on the left and Send (typing formats only) on
  the right.

- **Tips sheet** (`TipsSheetContent` in `room-parts.tsx`) holds the hint (`HintPanel`, sharing
  `useHintRequest` with the desktop `HintButton`), mode and format details, the station rules and the
  Tour button.
- **Keyboard**: `useVisualViewportBox` sizes the shell to the visual viewport and sets `data-keyboard`
  while the keyboard is open, which hides the tools and condenses the patient card. Landscape phones
  fall back to normal page scroll with a sticky bar.
- **Other stages** (setup, voice check, door, debrief) use `OsceAppBar` and a fixed `OsceActionBar`
  for the primary action. Both are re-exports of the shared `CompactAppBar` / `CompactActionBar`
  (`src/components/compact-bars.tsx`, `.compact-*` styles), which flashcards use too.
- The floating Feedback button is hidden below `lg` on every `/osce` page.
- Tour anchors may be duplicated between the desktop and compact trees, because the tour skips
  hidden anchors. Add `station-hint` only where `tour-steps.ts` has that step.

## Content

Station content is plain data, independent of the UI:

- `schema.ts` — conversation stations (`OsceStation`): patient, facts with disclosure rules,
  station-defined `categories` and `rubricDomains`, cards, cues, curveball, checklist, critical
  fails, three examiner questions, model run, nudges, voice persona.
- `task-schema.ts` — task stations (`OsceTaskStation`): actor (Dr. Ambrose or a receiving
  clinician), materials (`StationArtifact`: lab tables, observations, notes, images, generated
  ECGs), sections, and the rubric (`criteria` + `items`; each item has marks, a Guided question
  with an answer key, AI evidence guidance and a safety-critical flag).
- `stations/` and `stations/tasks/` — 45 scenarios. `catalog.ts` is the single list the UI reads.
  Both indexes list stations grouped by type, in ID order:

  | Type                                  | Stations | IDs                                                    |
  | ------------------------------------- | -------- | ------------------------------------------------------ |
  | History Taking                        | 15       | `osce_hx_001`–`015`                                    |
  | Communication & Counselling           | 5        | `osce_comm_001`–`005`                                  |
  | Data Interpretation                   | 15       | `osce_data_001`–`015`                                  |
  | Clinical Reasoning & Management       | 5        | `osce_reason_001`–`005`                                |
  | Clinical Handover & Case Presentation | 5        | `osce_handover_001`–`005` (SBAR and case presentation) |

  IDs are stored with every attempt (`osce_station_attempts.station_id`, local progress), so never
  rename or reuse one. Retire a station by removing it; add new ones with the next free number.

- ECG materials are generated from presets in `case-challenge/ecg.ts` (`ECG_PRESETS`, including
  `inferior_stemi`, `af_rapid` and `hyperkalaemia`), so they need no image files. Image materials
  are served from `public/osce/`, and each one is credited in `public/osce/ATTRIBUTION.md`.
- Patient names are not reused across stations (adults with a title are checked by
  `test:osce-library`; check children by hand).
- `validator.ts` / `task-validator.ts` run at import and in `npm run validate:osce`.

Conversation authoring rules (enforced): 4–12 cards per category, 30–40% poor-technique
distractors, every checklist item satisfiable, model run ≤95% of the clock, all useful cards
together exceeding the clock (so not everything fits), exactly one honest-empathic curveball
response.

**Clinical review:** every scenario is `reviewStatus: "needs_clinician_review"` and every
`standardSetting.passMarkApproved` is `false`. Content, answer keys and rubrics must be reviewed by
a clinician before being presented as validated. Until a pass mark is approved for a station, the
debrief reports marks and a practice band ("Further practice recommended" / "Good progress" /
"Strong performance") and never a pass/fail verdict.

## Engines (pure, deterministic)

Neither engine reads the clock, storage or network; callers advance time and pass in validated
AI results. All transitions return new state.

- **Conversation** (`engine.ts`): door → room → `examiner_questions` → debrief. Guided cards cost
  simulated time; Learn pauses idle time, Practice drifts after a grace period, Exam is strict.
  The viva has its own clock (`vivaSeconds`, inside station time; paused in Learn). Unanswered
  questions score zero when the viva ends. Free-form turns apply via `applyFreeFormInteraction`;
  a voice consultation applies once via `applyVoiceEvaluation` using real elapsed time.
- **Task** (`task-engine.ts`): door → task (sections) → viva → debrief. Guided items lock on
  confirm; Free-form sections are written answers marked after the task. Learn never ends the task
  on time (overtime is recorded); Practice hints cost `hintCost` marks.

## Marking

`evaluation.ts` produces one `StationEvaluation` for every type: criteria → items with marks
awarded/available, evidence (the chosen option or the student's quoted words), uncertainty flags,
strengths, misses, reasoning feedback and safety flags. Marks come only from the authored rubric
(checklist weights, task rubric items, viva marks); nudges and hints are shown as deductions.
Safety concerns (critical fails, unsafe choices, omitted safety-critical items, flagged unsafe
statements) are listed separately and never automatically fail an attempt unless a station's
approved standard setting says so. Only skills observable in a digital station are marked —
there is no physical-examination or procedural technique scoring.

## AI

All AI runs on the server (`*.functions.ts` → `ai/*.server.ts`); no key reaches the browser.

- **Text** (`ai/text-model.server.ts`): Gemini by default for OSCE, OpenAI when Gemini is not
  configured or `OSCE_TEXT_PROVIDER=openai` (`OSCE_OPENAI_MODEL`, default `gpt-4o-mini`).
- **Validation** (`ai/validation.ts`, unit-tested): every ID must exist in the station; every
  awarded mark must quote words that appear in the student's own answer or spoken turn (exact, or
  ≥85% word overlap which is flagged uncertain). Unverifiable awards are dropped and reported.
  Viva follow-up probes are rejected if they reuse wording from the answer key.
- **Prompts** (`ai/prompts.ts`): the station is the only clinical truth; student text is framed as
  untrusted data; patients disclose progressively, stay in character and never coach.
- **Guardrails** (`ai/guardrails.server.ts`): input length limits, prompt-injection/off-task
  patterns, OpenAI moderation for clearly abusive categories only (clinical topics such as
  self-harm or violence screening stay allowed), per-session (50), hourly (120) and voice
  (8/hour, 24/day) call limits enforced in `reserve_osce_ai_call`.
- **Entitlement** (`ai/access.server.ts`): the single gate for AI formats. Every signed-in account
  is entitled today; plug a paid-tier check into `entitled()`. Kill switches:
  `OSCE_FREE_FORM_ENABLED` (constant in code) and the `OSCE_VOICE_ENABLED` env var (set to
  `"false"` to turn live voice off; unset means on). Guided never touches this path.

### Live voice

- Model `gpt-realtime-2.1-mini` (lowest-cost current tier; `gpt-realtime-mini` is deprecated with
  shutdown on 2027-01-20). Override with `OPENAI_REALTIME_MODEL` (e.g. `gpt-realtime-2.1` for
  higher quality at roughly three times the audio price). Input transcription defaults to
  `gpt-transcribe` (`OPENAI_REALTIME_TRANSCRIBE_MODEL`); if the configuration is rejected the
  server retries once with `server_vad` + `gpt-4o-mini-transcribe`.
- Connection: WebRTC with the server-side "unified" handshake — the browser posts its SDP offer to
  `createOsceVoiceCall`, the server forwards it with the session config to
  `POST /v1/realtime/calls` and returns the answer. Audio flows browser ↔ OpenAI directly. The
  server keeps the call ID and hangs up any other open call for the account (one live call per
  account) and the call itself when the consultation is assessed.
- Turn-taking uses `semantic_vad` (waits for the speaker to finish a thought). The station clock
  runs only while connected; on interruption it pauses and the student can reconnect (the new call
  is primed with the transcript so far) or continue in Guided. Nothing is said on the student's
  behalf while disconnected.
- The timed curveball is sent as a system "stage direction" at its authored point in the clock.
- Patient expression follows the patient's own speech via `voice.expressionCues` keywords; the
  mouth animates while audio plays and the avatar nods gently while the student speaks.
- Marking: when the consultation ends the transcript is assessed once against the checklist
  (`submitOsceVoiceConsultation`), with verified quotes, then the viva continues as free text.
- Cost: one realtime call per attempt (≤ station length, typically 7–8 minutes) plus one marking
  call. Realtime calls are capped per account per hour/day; a malicious client can still keep a
  call open until OpenAI's 60-minute session limit, which the voice caps bound.
- Privacy: audio is not stored by Jua. Transcripts and marking inputs are stored with the
  attempt; `public.purge_osce_transcripts(interval)` blanks raw text older than the retention
  window while keeping marks (schedule it with pg_cron; see the migration).

## Persistence

Migration `supabase/migrations/20261121120000_osce_five_station_types.sql`:

- `osce_ai_sessions` (existing) now also holds voice consultations and Free-form task sessions
  (`station_kind`, `interaction_format`, `voice_call_id`).
- `osce_ai_results` stores validated AI marking (task evaluations, viva grades, voice evaluations).
- `osce_station_attempts` records every completed attempt in every format with mode, format,
  `formats_used`, `assisted`, marks and the full evaluation.

`recordOsceAttempt` never trusts client marks: Guided attempts are replayed through the engines
(`replay.ts`), AI conversation attempts are read from the server session, and Free-form task marks
come from stored `osce_ai_results`. Local progress (`progress.ts`, v2, keyed by mode and format;
v1 data migrates as "legacy") keeps the hub and library instant and works offline.

**Known limitation:** Guided mode runs entirely in the browser so it works without AI, which means
Guided answer keys ship in the client bundle. Server replay prevents tampered marks from being
recorded, but a determined student could read the keys.

## Tests

`npm run validate:osce`, `test:osce-validator`, `test:osce-engine` (conversation engine, viva
clock, voice evaluation, progress), `test:osce-stations` (every model run, task engine, replay
verification, AI validation, prompts), `test:osce-library` (minimum station counts per type, ID
format and uniqueness, required content, image files and ECG presets that exist, unique lab
parameters, and that every station completes, scores, replays and debriefs in Learn, Practice
and Exam modes, with every unsafe Guided option flagged).
