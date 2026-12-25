# Jua

<img src="public/og-image.png" alt="Jua logo: jualearn.com" width="480" />

**[jualearn.com](https://jualearn.com)**

Jua is an interactive study platform built primarily for medical and health-science students. It brings clinical reasoning, OSCE practice, quizzes, flashcards, USMLE coaching, and focused note reading into one learning space.

Rather than treating studying as a collection of disconnected tasks, Jua helps students move between learning a concept, recalling it, applying it to a patient, reflecting on feedback, and returning to the areas that need more work. Its flagship clinical case simulator is supported by a wider set of tools, including the AI-assisted **Exam Generator** that turns lecture notes into comprehensive exams.

## The problem Jua aims to solve

Students often have plenty of learning material but not enough opportunities to use it actively. Notes and recorded lectures encourage passive review, question banks can feel detached from real clinical decisions, and practising communication or examination skills without a partner is difficult. At the same time, study activity is commonly spread across several apps, making it harder to see progress or decide what to practise next.

Jua addresses five related problems:

- **Passive studying:** rereading and highlighting can create familiarity without reliable recall.
- **The theory-to-practice gap:** knowing a fact is different from recognising when it matters in a clinical encounter.
- **Limited feedback:** learners may finish a question or station without understanding the reasoning behind the result.
- **Fragmented workflows:** notes, flashcards, quizzes, cases, and exam coaching are often kept in separate tools.
- **Inconsistent motivation:** long study plans are easier to sustain when progress is visible and practice feels purposeful.

## How Jua helps

| Learning challenge                      | Jua's response                                                                                                              |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Notes are easy to read passively        | The Exam Generator turns uploaded notes into a comprehensive, source-grounded exam covering the whole topic.                |
| Clinical knowledge can feel abstract    | Branching case challenges ask students to gather evidence, manage time, commit to decisions, and review the consequences.   |
| OSCE practice is hard to organise alone | Structured stations simulate the door note, patient interaction, examiner questions, and scored debrief.                    |
| Students forget what they have reviewed | Quizzes, retry modes, bookmarks, and spaced-repetition flashcards bring important material back at useful moments.          |
| Weak areas are difficult to identify    | Practice history, explanations, debriefs, and topic performance make gaps more visible.                                     |
| USMLE prep is hard to navigate alone    | USMLE Prep connects students with coaches for structured classes, reviews, enrollment, direct messaging, and announcements. |

The product is designed around active recall, deliberate practice, immediate feedback, and repeated application. It is a learning aid—not a source of clinical advice or a substitute for institutional teaching, supervision, or validated clinical guidance.

## Features

### Personal study dashboard

- A central study space for reaching cases, OSCE stations, quizzes, flashcards, USMLE Prep, and the Exam Generator.
- Student progress, current goals, strengths, weak areas, XP, levels, and recent activity in one place.
- Suggested next actions that make it easier to continue a useful study session instead of deciding from scratch.

### Clinical case challenges

- Interactive, branching cases that progress from the initial presentation through investigation, commitment, and debrief.
- Evidence gathering, differential diagnoses, investigations, treatment decisions, and simulated clinical time.
- Patient deterioration and changing findings that make prioritisation meaningful.
- Optional hints and a mentor character for support without removing the need to reason.
- Scored outcomes, teaching points, missed evidence, and shareable result summaries.
- A deterministic case engine so the same decisions produce consistent, testable outcomes.

### OSCE practice

- Five station types: **History Taking**, **Communication & Counselling**, **Data Interpretation**, **Clinical Reasoning & Management**, and **Clinical Handover & Case Presentation** (SBAR or traditional case presentation).
- The real OSCE sequence: station setup, a door note with separate reading time, a timed task, an examiner viva with Dr. Ambrose within station time, and a rubric-based marksheet debrief.
- **Learn**, **Practice**, and **Exam** modes, and three interaction formats: **Guided** (works without AI), **Free-form** (typed, AI-marked against the rubric), and **Live voice** (a spoken one-on-one consultation for History Taking and Counselling).
- Marks come only from explicit, station-specific rubrics. AI-awarded marks quote the student's own words as evidence and flag uncertain judgements; safety concerns are reported separately from the score.
- Every attempt is recorded with its mode and interaction format, so assisted and unassisted scores are never compared like-for-like.

### Exam Generator

The Exam Generator turns a student's own lecture notes into a comprehensive, source-grounded examination.

- Authenticated students add one or more text-based PDFs or PowerPoint (`.pptx`) files (up to 200 MB each); the text is extracted in the browser — the files themselves are never uploaded — and combined into a single exam.
- A structured, multi-stage pipeline analyses every document, builds a coverage map of granular learning objectives, generates questions objective by objective, then audits coverage and fills gaps — prioritising comprehensive breadth over an arbitrary question count.
- Each exam mixes single-best-answer MCQs (with per-option explanations), short-answer recall prompts, and structured long-answer questions with model answers and marking rubrics, tagged by Bloom level where useful.
- Students choose which question types to include (MCQs, SAQs, LAQs) and how many of each. A type left on **General** (the default) is sized to the material, as above. An exact count is spread across topics and topped up if duplicates are dropped. Exact counts can total at most 300 questions, and any shortfall is reported on the exam.
- Questions are grounded only in the uploaded material, carry a source document and page/slide reference, and are checked for duplicates and near-duplicates before being saved.
- Students take the exam at their own pace: one question at a time, a question navigator, autosave, flag-for-review, skip-and-return, and resume from the last position — designed for long sessions of hundreds of questions. Display pagination never limits how many questions are generated or stored.
- Any exam question can be saved to a new or existing flashcard deck in a couple of clicks, reusing Jua's spaced-repetition flashcards.
- Exam mode keeps answers hidden until submission. The results summary is computed deterministically (no AI): score, correct, missed, saved cards, and per-topic performance to guide revision. The post-submit review reveals correct answers, explanations, and model answers, with optional on-demand AI grading and feedback for written answers.
- Generation is resumable: progress is saved after every batch, so a closed tab or interruption resumes where it left off, and partial or unassessable coverage is reported honestly rather than presented as complete.
- On phones and tablets the whole flow (upload, generation, exam ready, taking the exam, results) becomes a focused, app-like screen. The site header gives way to a compact app bar, the main action sits in a bottom bar, and the question navigator and "Add to flashcards" open as swipe-to-dismiss bottom sheets. Typed answers are saved the moment the student moves to another question, submits, leaves or switches apps.

Only text-based documents are supported; scanned or image-only files are clearly rejected (OCR is not included). The uploaded files and extracted text are **never stored permanently** — only the generated exam, its questions, coverage map, attempts, answers, and saved flashcards persist, so students can return to an exam without re-uploading their notes.

### Quizzes

- Quick, topic, adaptive, timed, previous-mistake, and bookmarked-question modes.
- Coverage across anatomy, physiology, biochemistry, pathology, and pharmacology.
- Explanations for every answer option so a question teaches as well as assesses.
- Topic accuracy, session history, saved questions, and targeted retry workflows.

### Flashcards

- Official, personal, and saved decks organised by subject.
- Create and edit personal decks of your own.
- Spaced-repetition reviews with due-card counts and review scheduling.
- Suggested cards built from saved review material and quiz practice.

### USMLE Prep

- Register as a student or as a USMLE coach when creating your account.
- Coaches publish a profile (bio, qualifications, areas of expertise, availability) and run classes.
- New coaches start pending: students only see coaches an admin has approved at `/manage/coaches` (the `COACH_ADMIN_EMAILS` allowlist), where coaches can also be suspended and reinstated. Every decision is kept in an audit trail.
- Students browse coaches, read reviews and ratings, and enroll in classes.
- Coaches manage classes and enrolled students from a dedicated dashboard.
- Private coach ↔ student direct messaging, plus class-wide announcements from coaches.

### Anatomy Lab — 3D Explorer

- A free-exploration anatomy workspace built on the BodyParts3D reference model (adult male, CC BY 4.0), with the peripheral and cranial nerves, spinal cord and sympathetic trunk added from Z-Anatomy (CC BY-SA 4.0) and registered onto it.
- Start from an interactive body map, a region tree (down to compartments, the femoral triangle and adductor canal), the body systems, or search by name, synonym (“kneecap”), region or identifier.
- Fade or hide layers, isolate structures and return to their context, and switch between assembled anatomy, a spatial explosion and a component inventory.
- A type-aware information panel (muscle, nerve, artery, vein, bone, joint, organ, region…) with clickable related anatomy that can be highlighted in 3D.
- Geometry downloads per region, so the landing page loads no 3D model at all. Nothing about exploration is recorded as learning progress.
- Details, content authoring and the renderer API: [`src/features/anatomy-lab/README.md`](src/features/anatomy-lab/README.md).

### Anatomy Lab — Guided Anatomy Pathways (preview)

- Region-by-region pathways with modules in four stages — Discover, Interact, Apply and Test Yourself — on the same 3D model. **Lower Limb Anatomy** is complete: seven modules (gluteal region and posterior thigh, femoral triangle and sheath, adductor canal and medial thigh, hip joint, popliteal fossa and knee, leg compartments, ankle and foot — 318 steps, 18 schematics); the other six pathways are listed as planned.
- Hands-on activities with deterministic checking: 3D identification (with numbered-marker alternatives), typed naming, numbered labelling, scene reconstruction, ordering, sorting, matching, orientation challenges, schematic diagrams for anatomy without 3D geometry, and clinical anatomy cases.
- Enter any module or stage, skip and come back, Explore freely and return to the exact lesson state. Test Yourself hides every name and hint until you submit; attempts are never stored.
- Progress (completed steps and resume point only) saves on the device and syncs to the account. The Lower Limb content is published ahead of medical review (see To-do).
- Details: [`src/features/anatomy-lab/pathways/README.md`](src/features/anatomy-lab/pathways/README.md).

### Progress and motivation

- Student profiles with goals, strengths, learning progress, level, and XP.
- Weekly, monthly, case, university, and year-based leaderboards.
- Friendly achievements and progress cues that reward consistent practice across the platform.

## A typical learning loop

1. Generate a comprehensive exam from your lecture notes in the Exam Generator.
2. Work through the exam at your own pace, saving tricky questions to flashcards as you go.
3. Review difficult concepts with scheduled flashcards.
4. Apply the knowledge in a clinical case or OSCE station.
5. Use the debrief and progress views to choose the next area to revisit.
6. Enroll with a USMLE coach and message them when you want structured guidance.

## Privacy and learning safety

- **Application-owned authentication:** accounts use email and password with Argon2id password hashing and an app-signed, httpOnly session cookie. Email verification and password reset are intentionally deferred and must be added before production.
- All database access flows through authenticated server functions using a service-role client; the browser has no direct table access.
- Documents never leave the student's device: the Exam Generator extracts text in the browser and sends only that text (capped at 4 MB, under Vercel's 4.5 MB request limit). The server keeps the text only transiently while generating and discards it when generation finishes, fails, or is cancelled. Only the generated exam is saved.
- Generated exams, questions, coverage maps, attempts, answers, and saved flashcards belong to the authenticated student and are protected by the same authorization rules as the rest of the app.
- Generated questions are validated against a strict schema, grounded in the uploaded material, and de-duplicated before persistence.
- Model output is schema-validated, retried once when malformed, and replaced with safe fallbacks when generation fails or times out.
- Students should verify medical content against their curriculum and authoritative clinical guidance.

## Technology

- **Application:** React 19, TypeScript, TanStack Start, TanStack Router, and Vite
- **Interface:** Tailwind CSS, Radix UI primitives, Lucide icons, and Recharts
- **Data and authentication:** application-owned accounts (Argon2id hashing + app-signed session cookies) on Supabase PostgreSQL and Storage, with all access through server functions
- **Document extraction:** PDF.js (PDF) and fflate (PPTX), in the browser
- **AI assistance:** OpenAI for the Exam Generator; Gemini (or OpenAI) for OSCE text marking; OpenAI Realtime for OSCE live voice. All with structured, Zod-validated output
- **Validation and testing:** Zod, TypeScript-based validators, and deterministic engine tests
- **Deployment:** Vercel, via TanStack Start's Nitro `vercel` preset (Build Output API)

## Development

### Requirements

- Node.js `>=22.12.0 <23.0.0`
- npm or Bun
- A Supabase project for data (PostgreSQL) and PDF storage
- An OpenAI API key for the Exam Generator (required to generate exams); a Gemini API key for OSCE AI features

### Local setup

```sh
git clone <this-repository-url>
cd study-buddy-pro
cp .env.example .env
npm install
npm run dev
```

Set the Supabase values in `.env` before starting the app. Never expose `SUPABASE_SECRET_KEY` in client-side code or commit real credentials. `OPENAI_API_KEY` (and the optional `OPENAI_MODEL*` overrides) power the Exam Generator; `GEMINI_API_KEY` and `GEMINI_MODEL` remain server-side settings for OSCE AI features; OSCE live voice uses `OPENAI_API_KEY` (see `src/features/osce/README.md` for the optional OSCE model overrides). All model keys stay server-side. `CONTENT_CREATOR_EMAILS` (comma-separated sign-in emails) opens the case studio at `/manage/cases` to those accounts only; leave it empty to keep the studio closed. `COACH_ADMIN_EMAILS` works the same way for coach approval at `/manage/coaches`: a new USMLE coach stays hidden from students until one of those accounts approves them, and can be suspended or reinstated there.

The Exam Generator (shown as **Exam Generator** in the navigation) is always enabled. If you ever need to take it offline, set `EXAM_GENERATOR_ENABLED` to `false` in `src/features/exam-generator/feature-flag.ts` and rebuild. It is deliberately a code constant rather than an environment variable so a stale value in a deployment environment can never hide or expose it unexpectedly.

Apply the migrations in `supabase/migrations` to the configured Supabase project before testing data-backed features. The Exam Generator migration replaces the former Study with Annie tables and persists only generated exams, never uploaded documents. It also revokes access to the old `annie-notes` storage bucket; that now-unused bucket should be emptied and removed from the Supabase dashboard (hosted Supabase does not allow deleting storage objects from SQL).

Case Challenge cases live in Supabase (`public.clinical_cases`, images in the public `case-images` bucket) and are written and published in the case studio. Migration `20261120120000_clinical_case_bank.sql` creates both and seeds the four original cases. After applying it, run `bun scripts/upload-case-images.ts` (preview) and then `bun scripts/upload-case-images.ts --apply` to move their images from `public/cases/` into storage. Migration `20261223120000_case_workbenches.sql` files those cases under the shared assessment catalogue; apply it before deploying the code that uses it.

### Useful commands

```sh
npm run dev             # Start the local development server
npm run build           # Create a production build
npm run start           # Run the built server
npm run lint            # Run ESLint
npm test                # Run case, OSCE, Exam Generator, auth, and Anatomy Lab tests
npm run validate:cases  # Validate clinical case definitions
npm run validate:osce   # Validate OSCE station definitions
npm run test:exams      # Test Exam Generator pipeline, extraction, grading, and flashcards
npm run test:anatomy    # Test the Anatomy Lab catalogue, search, content records, and workspace state
npm run test:anatomy-pathways  # Test guided pathway content, activity engine, anchors, and progress
```

## Design system

Jua uses a friendly **claymorphism** visual language: soft, puffy, three-dimensional surfaces with large rounded corners, pill-shaped buttons, gentle shadows, and subtle highlights. The interface avoids hard borders, sharp corners, glass effects, and heavy shadows.

- **Palette:** bubblegum pink, lavender, sky blue, mint/pistachio, peach, coral, lemon yellow, and soft cream. Page backgrounds remain quiet while cards and actions carry stronger colour.
- **Feature colours:** cases use purple/lavender; OSCE uses pink/coral; quizzes use blue/aqua; flashcards use yellow/peach; USMLE Prep uses green/mint; progress uses a mixed gradient.
- **Buttons:** strong candy colours for primary actions and pale category colours for secondary actions, with pill shapes and a subtle press interaction.
- **Cards:** generous spacing, rounded surfaces, gentle elevation, and an immediately clickable appearance.
- **Typography:** rounded, soft-geometric headings paired with highly readable body text and generous line spacing for longer clinical content.
- **Icons:** simple, rounded medical and learning symbols such as hearts, brains, lungs, stethoscopes, flames, and trophies.
- **Motion:** short press, lift, and transition effects; no persistent animation during reading-heavy experiences.

## Project structure

```text
src/
├── components/                 # Shared UI and application shell
├── features/
│   ├── anatomy-lab/            # 3D anatomy explorer: renderer, catalogue, content, and UI
│   ├── auth/                   # Application-owned accounts and session handling
│   ├── case-challenge/         # Case content, engine, validation, and UI
│   ├── osce/                   # OSCE stations, engine, debrief, and UI
│   ├── exam-generator/         # Upload, extraction, generation pipeline, player, and review
│   └── usmle/                  # Coach profiles, classes, enrollments, and messaging
├── integrations/supabase/      # Supabase client and generated types
├── lib/                        # Quiz, flashcard, and shared domain helpers
└── routes/                     # File-based application routes

scripts/                        # Validation and deterministic test scripts
supabase/migrations/            # Database schema, policies, storage, and seeds
```

## To-do

- **Anatomy Lab — clinical relevance.** The information panel has a Clinical relevance section that currently reads “Not available at the moment”. Author reviewed clinical anatomy notes (nerve injury consequences, examination landmarks, common injury patterns, referred symptoms, relevant variants) as `clinicalNotes` on the content records in `src/features/anatomy-lab/content/records.ts`. The validator only accepts clinical notes on records marked `reviewed` or `published`.
- **Anatomy Lab — review the draft content.** The nineteen content records (`src/features/anatomy-lab/content/records.ts` and `nerve-records.ts`) are internal drafts; the app does not show their status. Have an anatomist review them, add citations to `content/sources.ts`, and then mark them `reviewed`.
- **Anatomy Lab pathways — apply the migration.** Run `supabase db push` (or apply `supabase/migrations/20261127120000_anatomy_pathway_progress.sql`) so pathway progress syncs to accounts. Until then progress is kept on the device and the workspace shows “Not saved to your account”.
- **Anatomy Lab pathways — review the published Lower Limb pathway.** All seven modules (`src/features/anatomy-lab/pathways/content/*.ts`), their 18 schematics and 14 clinical cases are AI-assisted and **published ahead of review** on purpose (review no longer gates publication, as in the Histology Lab). Have an anatomist and a clinician review facts, answers, hints and cases (each module's `review.notes` lists what to check first), confirm the 13 derived bony landmarks, record textbook editions and pages in `pathways/content/sources.ts`, then set each module's `review.medical: "approved"`.
- **Anatomy Lab pathways — signed-out learners.** Progress supports anonymous learners (device storage, merged on sign-in), but the app-wide sign-in gate in `src/routes/__root.tsx` currently blocks signed-out access to the lab. Decide whether the Anatomy Lab should be public.
- **Anatomy Lab pathways — next modules.** Gluteal region, adductor canal, hip joint, popliteal fossa and knee, leg compartments, ankle and foot are listed as planned.
- **Histology Lab — review the published content.** The epithelial pilot (six topics, 17 specimens, 71 annotations, six guides, four comparisons, 41 activities in `src/features/anatomy-lab/histology/content/`) is **published but has not been reviewed**. It was AI-assisted and went live ahead of review on purpose, so it still needs a histologist to check every annotation's geometry and every text, answer, hint and explanation (the feature README lists what to check first), record textbook editions and pages in `histology/content/sources.ts`, and set `reviewStatus: "reviewed"`. Review no longer gates publication; a proper review pipeline is planned.
- **Histology Lab — media register sign-off.** Licences for the 17 micrographs were checked on each source page (BCC/Flickr CC0, Wikimedia Commons CC BY / BY-SA) and recorded in `histology/content/assets.ts`; a legal check of the register is recommended before a commercial launch.
- **Histology Lab — next topics.** Pseudostratified needs a sharper licensed specimen (nuclear levels and cilia), transitional a distended-bladder image; then connective tissue, cartilage, bone, blood, muscle and nervous tissue (listed as planned).
- **Anatomy Lab — missing nerves.** The phrenic, recurrent laryngeal and inferior gluteal nerves and the cervical plexus branches are not in Z-Anatomy, so they have no 3D model yet.

## Product principles

- Make students think and decide, not just consume content.
- Explain outcomes clearly enough that mistakes become useful.
- Keep personality warm and motivating without weakening academic accuracy.
- Ground AI interactions in the learner's source material and degrade gracefully when AI is unavailable.
- Save the generated exam, not the uploaded notes, and keep controls visible, predictable, and accessible.
- Support focused individual study first, then add collaboration where it improves learning.
