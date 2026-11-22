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

## Content

Station content is plain data, independent of the UI:

- `schema.ts` — conversation stations (`OsceStation`): patient, facts with disclosure rules,
  station-defined `categories` and `rubricDomains`, cards, cues, curveball, checklist, critical
  fails, three examiner questions, model run, nudges, voice persona.
- `task-schema.ts` — task stations (`OsceTaskStation`): actor (Dr. Ambrose or a receiving
  clinician), materials (`StationArtifact`: lab tables, observations, notes, images, generated
  ECGs), sections, and the rubric (`criteria` + `items`; each item has marks, a Guided question
  with an answer key, AI evidence guidance and a safety-critical flag).
- `stations/` and `stations/tasks/` — 12 scenarios. `catalog.ts` is the single list the UI reads.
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
  `OSCE_FREE_FORM_ENABLED`, `OSCE_VOICE_ENABLED`. Guided never touches this path.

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
- Privacy: audio is not stored by Medley. Transcripts and marking inputs are stored with the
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
verification, AI validation, prompts).
