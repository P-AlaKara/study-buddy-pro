-- Case Challenge: per-student encounter progress.
--
-- One row per student and case holding the encounter as the browser saves it
-- (engine GameState + clinical notes), so a case resumes on any device and the
-- home page can list cases that are genuinely in progress. Until now the
-- encounter lived only in the browser's localStorage.
--
--   phase        hook | investigate | commit | debrief (copied from the game so
--                "in progress" can be filtered without reading the JSON)
--   completions  times the student reached the debrief; restarting a case
--                overwrites the game but keeps this count
--
-- Backend-only (service role) like the other app-owned tables: the server
-- functions in src/features/case-challenge/case-encounters.functions.ts scope
-- every read and write to the signed-in student, so there are no client policies.

CREATE TABLE IF NOT EXISTS public.case_encounters (
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  case_id uuid NOT NULL REFERENCES public.clinical_cases(id) ON DELETE CASCADE,
  phase text NOT NULL CHECK (phase IN ('hook', 'investigate', 'commit', 'debrief')),
  game jsonb NOT NULL,
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 20000),
  completions integer NOT NULL DEFAULT 0 CHECK (completions >= 0),
  started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, case_id),
  -- A full encounter (timeline included) is tens of kilobytes; this guards against misuse.
  CONSTRAINT case_encounters_game_size CHECK (pg_column_size(game) < 524288)
);

CREATE INDEX IF NOT EXISTS case_encounters_recent_idx
  ON public.case_encounters (student_id, updated_at DESC);

ALTER TABLE public.case_encounters ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.case_encounters TO service_role;
