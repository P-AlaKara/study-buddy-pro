-- Gamification backend: verified completions, XP ledger, levels, study-day
-- streaks and badges.
--
-- Why: XP used to be awarded by triggers on tables the current features no
-- longer write (case_attempts, quiz_sessions, osce_attempts, ...). Worse, the
-- achievement check those triggers ran still read the dropped group_messages
-- table, so every flashcard_reviews write failed inside the trigger chain.
-- This migration retires that machinery and replaces it with:
--
--   gamification_xp_rules    reward values per activity type (central config)
--   gamification_levels      level thresholds on lifetime XP (central config)
--   learning_completions     one row per verified completion: the reference to
--                            the source activity record. Only written by the
--                            functions below, after they re-read that record.
--   xp_events (reused)       the XP ledger: at most one award per completion.
--   study_days               calendar days, in the student's timezone, with at
--                            least one completion. Streaks are derived from it.
--   students.xp / level / streak_days / longest_streak / streak_last_day
--                            aggregates kept in the same transaction as the
--                            ledger; a trigger rejects any other writer.
--   achievements / student_achievements (reused)
--                            badge definitions and unlocks (unique per student).
--
-- Reward rules (values in gamification_xp_rules):
--   * An "activity" is one case, OSCE station, exam, flashcard or lab module.
--   * An activity earns XP for at most one completion per study day. The first
--     completion ever earns first_xp; completions on later days earn repeat_xp.
--   * daily_cap limits the XP one activity type can earn per study day.
--   * Every verified completion counts as study activity for the streak, even
--     when it earns no XP (same-day replay, daily cap reached).
--   * What counts as a genuine completion is checked against the stored source
--     record in the gamification_verify_* functions.
--
-- Clock and calendar: times come from gamification_clock() (the database
-- clock) or from server-written source rows, never from the browser. A study
-- day is the completion time in students.timezone (an IANA name, UTC when unset).
--
-- Access: every table here is backend-only (RLS on, no anon/authenticated
-- grants). service_role can read them but cannot write the ledger, unlocks or
-- aggregates; only the SECURITY DEFINER entry points can, and only service_role
-- may execute those. The server passes the signed-in student's id from the
-- session; amounts are never accepted from callers.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Retire the legacy XP machinery
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS xp_event_progress ON public.xp_events;
DROP TRIGGER IF EXISTS case_attempt_xp ON public.case_attempts;
DROP TRIGGER IF EXISTS quiz_session_xp ON public.quiz_sessions;
DROP TRIGGER IF EXISTS osce_attempt_xp ON public.osce_attempts;
DROP TRIGGER IF EXISTS flashcard_review_xp ON public.flashcard_reviews;
DROP TRIGGER IF EXISTS challenge_participation_xp ON public.challenge_participants;
DROP FUNCTION IF EXISTS public.on_xp_event();
DROP FUNCTION IF EXISTS public.award_activity_xp();
DROP FUNCTION IF EXISTS public.refresh_student_progress(uuid);
DROP FUNCTION IF EXISTS public.check_student_achievements(uuid);
DROP FUNCTION IF EXISTS public.level_for_xp(integer);

-- These SECURITY DEFINER functions were executable by anon through the
-- default PUBLIC grant. They stay (mastery and unlock notifications) but only
-- their triggers may run them.
REVOKE ALL ON FUNCTION public.recompute_mastery(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refresh_mastery_after_review() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_achievement_unlock() FROM PUBLIC, anon, authenticated;

-- Demo-era "readable by everyone" policies (inert without grants, but misleading).
DROP POLICY IF EXISTS "XP events are readable" ON public.xp_events;
DROP POLICY IF EXISTS "Achievements are readable" ON public.achievements;
DROP POLICY IF EXISTS "Earned achievements are readable" ON public.student_achievements;

-- ---------------------------------------------------------------------------
-- 2. Configuration
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gamification_xp_rules (
  activity_type text PRIMARY KEY
    CHECK (activity_type IN ('case', 'osce', 'exam', 'flashcard', 'lab')),
  first_xp integer NOT NULL CHECK (first_xp >= 0),
  repeat_xp integer NOT NULL CHECK (repeat_xp >= 0),
  daily_cap integer CHECK (daily_cap IS NULL OR daily_cap >= 0),
  description text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.gamification_xp_rules (activity_type, first_xp, repeat_xp, daily_cap, description) VALUES
  ('case', 100, 30, NULL, 'Clinical case taken to the debrief.'),
  ('osce', 80, 25, NULL, 'OSCE station attempt recorded and marked by the server, with at least one mark.'),
  ('exam', 60, 20, NULL, 'Exam Generator exam submitted with at least half of its questions answered.'),
  ('flashcard', 3, 3, 90, 'Flashcard reviewed (rated) once in a study day; 90 XP a day at most.'),
  ('lab', 30, 0, NULL, 'Published Anatomy Lab guided module with every required step complete.')
ON CONFLICT (activity_type) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.gamification_levels (
  level integer PRIMARY KEY CHECK (level >= 1),
  min_xp integer NOT NULL UNIQUE CHECK (min_xp >= 0),
  CONSTRAINT gamification_levels_first_is_zero CHECK (level <> 1 OR min_xp = 0)
);

INSERT INTO public.gamification_levels (level, min_xp) VALUES
  (1, 0), (2, 250), (3, 750), (4, 1500), (5, 3000)
ON CONFLICT (level) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Student state
-- ---------------------------------------------------------------------------
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS timezone text,
  ADD COLUMN IF NOT EXISTS streak_last_day date;

ALTER TABLE public.students
  DROP CONSTRAINT IF EXISTS students_timezone_length,
  ADD CONSTRAINT students_timezone_length
    CHECK (timezone IS NULL OR char_length(timezone) BETWEEN 1 AND 64),
  DROP CONSTRAINT IF EXISTS students_gamification_nonnegative,
  ADD CONSTRAINT students_gamification_nonnegative
    CHECK (xp >= 0 AND level >= 1 AND streak_days >= 0 AND longest_streak >= 0);

-- An exam attempt row is reused when the student retakes the exam; the run
-- number tells one submitted run from the next.
ALTER TABLE public.exam_attempts
  ADD COLUMN IF NOT EXISTS run_number integer NOT NULL DEFAULT 1;
ALTER TABLE public.exam_attempts
  DROP CONSTRAINT IF EXISTS exam_attempts_run_number_check,
  ADD CONSTRAINT exam_attempts_run_number_check CHECK (run_number >= 1);

-- ---------------------------------------------------------------------------
-- 4. Completions, ledger, study days
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.learning_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  activity_type text NOT NULL REFERENCES public.gamification_xp_rules(activity_type),
  -- The case id, station id, exam id, flashcard id or "pathway/module".
  activity_id text NOT NULL CHECK (char_length(activity_id) BETWEEN 1 AND 200),
  -- The source record, unique per student: "osce:<attempt id>",
  -- "exam:<attempt id>:<run>", "flashcard:<card id>:<study day>",
  -- "case:<case id>:<completion number>", "lab:<pathway>/<module>@<reset>".
  source_ref text NOT NULL CHECK (char_length(source_ref) BETWEEN 1 AND 300),
  completed_at timestamptz NOT NULL,
  study_day date NOT NULL,
  backfilled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learning_completions_one_per_source UNIQUE (student_id, source_ref)
);
CREATE INDEX IF NOT EXISTS learning_completions_activity_idx
  ON public.learning_completions (student_id, activity_type, activity_id, study_day);
CREATE INDEX IF NOT EXISTS learning_completions_day_idx
  ON public.learning_completions (student_id, study_day);

ALTER TABLE public.xp_events
  ADD COLUMN IF NOT EXISTS completion_id uuid REFERENCES public.learning_completions(id),
  ADD COLUMN IF NOT EXISTS activity_id text,
  ADD COLUMN IF NOT EXISTS study_day date,
  ADD COLUMN IF NOT EXISTS award_kind text;
ALTER TABLE public.xp_events
  DROP CONSTRAINT IF EXISTS xp_events_source_type_check,
  ADD CONSTRAINT xp_events_source_type_check CHECK (
    source_type IN ('case', 'osce', 'exam', 'flashcard', 'lab', 'quiz', 'challenge', 'streak', 'group')
  ),
  DROP CONSTRAINT IF EXISTS xp_events_award_kind_check,
  ADD CONSTRAINT xp_events_award_kind_check
    CHECK (award_kind IS NULL OR award_kind IN ('first', 'repeat')),
  DROP CONSTRAINT IF EXISTS xp_events_one_per_completion,
  ADD CONSTRAINT xp_events_one_per_completion UNIQUE (completion_id);
CREATE INDEX IF NOT EXISTS xp_events_daily_idx
  ON public.xp_events (student_id, source_type, study_day);

CREATE TABLE IF NOT EXISTS public.study_days (
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  study_day date NOT NULL,
  first_completed_at timestamptz NOT NULL,
  completions integer NOT NULL DEFAULT 1 CHECK (completions >= 1),
  PRIMARY KEY (student_id, study_day)
);

-- ---------------------------------------------------------------------------
-- 5. Badges
-- ---------------------------------------------------------------------------
ALTER TABLE public.achievements
  ADD COLUMN IF NOT EXISTS code text,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;
ALTER TABLE public.achievements
  DROP CONSTRAINT IF EXISTS achievements_code_unique,
  ADD CONSTRAINT achievements_code_unique UNIQUE (code);

-- Legacy badges read tables the app no longer writes, so nobody could earn
-- them. They are kept (with any unlocks) but no longer offered.
UPDATE public.achievements SET is_active = false WHERE code IS NULL;

-- criteria.type:
--   distinct_completions  {activity, count}: completions of `count` distinct activities
--   streak                {days}: longest study streak reached `days`
--   all_of                {activities}: at least one completion of each type
INSERT INTO public.achievements (id, code, name, description, icon, criteria, sort_order, is_active) VALUES
  ('b0000000-0000-4000-8000-000000000001', 'case_starter', 'Case Starter',
   'Complete your first clinical case.', '🩺',
   '{"type":"distinct_completions","activity":"case","count":1}', 10, true),
  ('b0000000-0000-4000-8000-000000000002', 'at_the_bedside', 'At the Bedside',
   'Complete your first OSCE station.', '🛏️',
   '{"type":"distinct_completions","activity":"osce","count":1}', 20, true),
  ('b0000000-0000-4000-8000-000000000003', 'clinical_apprentice', 'Clinical Apprentice',
   'Complete 5 different clinical cases.', '📋',
   '{"type":"distinct_completions","activity":"case","count":5}', 30, true),
  ('b0000000-0000-4000-8000-000000000004', 'station_ready', 'Station Ready',
   'Complete 5 different OSCE stations.', '⏱️',
   '{"type":"distinct_completions","activity":"osce","count":5}', 40, true),
  ('b0000000-0000-4000-8000-000000000005', 'recall_regular', 'Recall Regular',
   'Review 50 different flashcards.', '🧠',
   '{"type":"distinct_completions","activity":"flashcard","count":50}', 50, true),
  ('b0000000-0000-4000-8000-000000000006', 'three_day_run', 'Three-Day Run',
   'Study on 3 days in a row.', '🔥',
   '{"type":"streak","days":3}', 60, true),
  ('b0000000-0000-4000-8000-000000000007', 'seven_day_run', 'Seven-Day Run',
   'Study on 7 days in a row.', '⚡',
   '{"type":"streak","days":7}', 70, true),
  ('b0000000-0000-4000-8000-000000000008', 'all_rounder', 'All-Rounder',
   'Complete a case, an OSCE station and an exam, and review a flashcard.', '🌟',
   '{"type":"all_of","activities":["case","osce","exam","flashcard"]}', 80, true),
  ('b0000000-0000-4000-8000-000000000009', 'lab_explorer', 'Lab Explorer',
   'Complete 5 different Anatomy Lab modules.', '🔬',
   '{"type":"distinct_completions","activity":"lab","count":5}', 90, true)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  icon = EXCLUDED.icon,
  criteria = EXCLUDED.criteria,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active;

-- ---------------------------------------------------------------------------
-- 6. Guard: aggregates change only through the gamification functions
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_student_gamification()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_setting('jua.gamification_writer', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.xp <> 0 OR NEW.level <> 1 OR NEW.streak_days <> 0 OR NEW.longest_streak <> 0
       OR NEW.streak_last_day IS NOT NULL OR NEW.timezone IS NOT NULL THEN
      RAISE EXCEPTION 'XP, level, streak and timezone are managed by the gamification functions'
        USING ERRCODE = '42501';
    END IF;
  ELSIF (NEW.xp, NEW.level, NEW.streak_days, NEW.longest_streak, NEW.streak_last_day, NEW.timezone)
        IS DISTINCT FROM
        (OLD.xp, OLD.level, OLD.streak_days, OLD.longest_streak, OLD.streak_last_day, OLD.timezone) THEN
    RAISE EXCEPTION 'XP, level, streak and timezone are managed by the gamification functions'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_student_gamification() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS students_guard_gamification ON public.students;
CREATE TRIGGER students_guard_gamification
  BEFORE INSERT OR UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.guard_student_gamification();

-- ---------------------------------------------------------------------------
-- 7. Internal helpers (no EXECUTE grants: only the entry points call them)
-- ---------------------------------------------------------------------------

-- The one clock every award reads. Tests replace it to move between days.
CREATE OR REPLACE FUNCTION public.gamification_clock()
RETURNS timestamptz
LANGUAGE sql
STABLE
AS $$ SELECT now() $$;

CREATE OR REPLACE FUNCTION public.gamification_level_for_xp(p_xp integer)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(max(level), 1) FROM public.gamification_levels WHERE min_xp <= GREATEST(p_xp, 0)
$$;

-- Lock the student row: every award for one student runs one at a time, which
-- makes first/repeat decisions, daily caps and streak updates race-free.
CREATE OR REPLACE FUNCTION public.gamification_lock_student(p_student uuid)
RETURNS public.students
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student public.students;
BEGIN
  SELECT * INTO v_student FROM public.students WHERE id = p_student FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'student_not_found' USING ERRCODE = 'P0002';
  END IF;
  RETURN v_student;
END;
$$;

CREATE OR REPLACE FUNCTION public.gamification_study_day(p_timezone text, p_at timestamptz)
RETURNS date
LANGUAGE sql
STABLE
AS $$ SELECT (p_at AT TIME ZONE COALESCE(p_timezone, 'UTC'))::date $$;

-- Recompute the aggregates on students from the ledger and study days.
CREATE OR REPLACE FUNCTION public.gamification_refresh_student(p_student uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_xp integer;
  v_run integer := 0;
  v_run_end date;
  v_longest integer := 0;
BEGIN
  SELECT COALESCE(sum(xp_amount), 0)::integer INTO v_xp
  FROM public.xp_events WHERE student_id = p_student;

  -- Gaps and islands: consecutive days share (day - row_number).
  WITH ordered AS (
    SELECT study_day, study_day - (row_number() OVER (ORDER BY study_day))::integer AS island
    FROM public.study_days WHERE student_id = p_student
  ), runs AS (
    SELECT max(study_day) AS run_end, count(*)::integer AS run_length FROM ordered GROUP BY island
  )
  SELECT
    COALESCE((SELECT run_length FROM runs ORDER BY run_end DESC LIMIT 1), 0),
    (SELECT max(run_end) FROM runs),
    COALESCE((SELECT max(run_length) FROM runs), 0)
  INTO v_run, v_run_end, v_longest;

  PERFORM set_config('jua.gamification_writer', 'on', true);
  UPDATE public.students SET
    xp = v_xp,
    level = public.gamification_level_for_xp(v_xp),
    streak_days = v_run,
    streak_last_day = v_run_end,
    -- Never lower a longest streak already on record.
    longest_streak = GREATEST(longest_streak, v_longest)
  WHERE id = p_student;
  PERFORM set_config('jua.gamification_writer', 'off', true);
END;
$$;

-- Unlock every active badge whose rule the student now meets; returns the new ones.
CREATE OR REPLACE FUNCTION public.gamification_unlock_badges(p_student uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new jsonb;
BEGIN
  WITH eligible AS (
    SELECT a.id
    FROM public.achievements a
    WHERE a.is_active AND a.code IS NOT NULL AND CASE a.criteria->>'type'
      WHEN 'distinct_completions' THEN (
        SELECT count(DISTINCT c.activity_id) FROM public.learning_completions c
        WHERE c.student_id = p_student AND c.activity_type = a.criteria->>'activity'
      ) >= (a.criteria->>'count')::integer
      WHEN 'streak' THEN (
        SELECT longest_streak FROM public.students WHERE id = p_student
      ) >= (a.criteria->>'days')::integer
      WHEN 'all_of' THEN NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(a.criteria->'activities') AS required(activity_type)
        WHERE NOT EXISTS (
          SELECT 1 FROM public.learning_completions c
          WHERE c.student_id = p_student AND c.activity_type = required.activity_type
        )
      )
      ELSE false
    END
  ), inserted AS (
    INSERT INTO public.student_achievements (student_id, achievement_id, earned_at)
    SELECT p_student, eligible.id, public.gamification_clock() FROM eligible
    ON CONFLICT (student_id, achievement_id) DO NOTHING
    RETURNING achievement_id
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'code', a.code, 'name', a.name, 'description', a.description, 'icon', a.icon
    ) ORDER BY a.sort_order), '[]'::jsonb)
  INTO v_new
  FROM inserted JOIN public.achievements a ON a.id = inserted.achievement_id;
  RETURN v_new;
END;
$$;

CREATE OR REPLACE FUNCTION public.gamification_result(
  p_student uuid,
  p_completion uuid,
  p_duplicate boolean,
  p_previous_level integer,
  p_new_badges jsonb
) RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'recorded', true,
    'duplicate', p_duplicate,
    'completion_id', c.id,
    'activity', c.activity_type,
    'activity_id', c.activity_id,
    'study_day', c.study_day,
    'xp_awarded', COALESCE(x.xp_amount, 0),
    'award_kind', x.award_kind,
    'total_xp', s.xp,
    'level', s.level,
    'leveled_up', s.level > p_previous_level,
    'current_streak', s.streak_days,
    'longest_streak', s.longest_streak,
    'new_badges', p_new_badges
  )
  FROM public.learning_completions c
  JOIN public.students s ON s.id = c.student_id
  LEFT JOIN public.xp_events x ON x.completion_id = c.id
  WHERE c.id = p_completion AND c.student_id = p_student
$$;

CREATE OR REPLACE FUNCTION public.gamification_not_recorded(p_activity text, p_reason text)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'recorded', false, 'duplicate', false, 'activity', p_activity, 'reason', p_reason,
    'xp_awarded', 0, 'new_badges', '[]'::jsonb
  )
$$;

-- The award core. The caller has locked the student and verified the source.
-- Idempotent: a source_ref already recorded returns the original outcome.
CREATE OR REPLACE FUNCTION public.gamification_record_completion(
  p_student uuid,
  p_activity text,
  p_activity_id text,
  p_source_ref text,
  p_completed_at timestamptz
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student public.students;
  v_rule public.gamification_xp_rules;
  v_existing uuid;
  v_completion uuid;
  v_day date;
  v_prior_today boolean;
  v_prior_ever boolean;
  v_used integer;
  v_amount integer := 0;
  v_kind text;
  v_badges jsonb;
BEGIN
  v_student := public.gamification_lock_student(p_student);

  SELECT id INTO v_existing FROM public.learning_completions
  WHERE student_id = p_student AND source_ref = p_source_ref;
  IF FOUND THEN
    RETURN public.gamification_result(p_student, v_existing, true, v_student.level, '[]'::jsonb);
  END IF;

  SELECT * INTO v_rule FROM public.gamification_xp_rules WHERE activity_type = p_activity;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'unknown_activity_type: %', p_activity USING ERRCODE = '22023';
  END IF;
  IF p_completed_at > public.gamification_clock() + interval '5 minutes' THEN
    RAISE EXCEPTION 'completion_in_future' USING ERRCODE = '22023';
  END IF;

  v_day := public.gamification_study_day(v_student.timezone, p_completed_at);

  SELECT
    COALESCE(bool_or(study_day = v_day), false),
    count(*) > 0
  INTO v_prior_today, v_prior_ever
  FROM public.learning_completions
  WHERE student_id = p_student AND activity_type = p_activity AND activity_id = p_activity_id;

  INSERT INTO public.learning_completions
    (student_id, activity_type, activity_id, source_ref, completed_at, study_day)
  VALUES (p_student, p_activity, p_activity_id, p_source_ref, p_completed_at, v_day)
  RETURNING id INTO v_completion;

  IF NOT v_prior_today THEN
    v_kind := CASE WHEN v_prior_ever THEN 'repeat' ELSE 'first' END;
    v_amount := CASE WHEN v_prior_ever THEN v_rule.repeat_xp ELSE v_rule.first_xp END;
    IF v_rule.daily_cap IS NOT NULL THEN
      SELECT COALESCE(sum(xp_amount), 0)::integer INTO v_used FROM public.xp_events
      WHERE student_id = p_student AND source_type = p_activity AND study_day = v_day;
      v_amount := LEAST(v_amount, GREATEST(v_rule.daily_cap - v_used, 0));
    END IF;
  END IF;

  IF v_amount > 0 THEN
    INSERT INTO public.xp_events
      (student_id, source_type, source_id, completion_id, activity_id, study_day, award_kind, xp_amount, created_at)
    VALUES
      (p_student, p_activity, v_completion, v_completion, p_activity_id, v_day, v_kind, v_amount, p_completed_at);
  END IF;

  INSERT INTO public.study_days (student_id, study_day, first_completed_at, completions)
  VALUES (p_student, v_day, p_completed_at, 1)
  ON CONFLICT (student_id, study_day) DO UPDATE SET
    completions = public.study_days.completions + 1,
    first_completed_at = LEAST(public.study_days.first_completed_at, EXCLUDED.first_completed_at);

  PERFORM public.gamification_refresh_student(p_student);
  v_badges := public.gamification_unlock_badges(p_student);
  RETURN public.gamification_result(p_student, v_completion, false, v_student.level, v_badges);
END;
$$;

-- ---------------------------------------------------------------------------
-- 8. Source verification: what counts as a genuine completion
--    Each returns no row when the source does not qualify.
-- ---------------------------------------------------------------------------

-- OSCE: an attempt the server recorded (and marked by replay or from its AI
-- session) for this student, with at least one mark awarded.
CREATE OR REPLACE FUNCTION public.gamification_verify_osce(p_student uuid, p_attempt uuid)
RETURNS TABLE (activity_id text, source_ref text, completed_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.station_id, 'osce:' || a.id::text, a.completed_at
  FROM public.osce_station_attempts a
  JOIN public.students s ON s.user_id = a.user_id
  WHERE a.id = p_attempt AND s.id = p_student AND a.marks_awarded > 0
$$;

-- Exam: the student's own attempt, submitted, with at least half of the
-- exam's questions answered (an empty submission is not a completed exam).
CREATE OR REPLACE FUNCTION public.gamification_verify_exam(p_student uuid, p_attempt uuid)
RETURNS TABLE (activity_id text, source_ref text, completed_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.exam_id::text, 'exam:' || a.id::text || ':' || a.run_number::text, a.submitted_at
  FROM public.exam_attempts a
  WHERE a.id = p_attempt
    AND a.student_id = p_student
    AND a.status = 'submitted'
    AND a.submitted_at IS NOT NULL
    AND (
      SELECT count(*) FROM public.exam_answers x
      WHERE x.attempt_id = a.id
        AND (x.selected_option IS NOT NULL OR btrim(COALESCE(x.response_text, '')) <> '')
    ) * 2 >= GREATEST((SELECT count(*) FROM public.exam_questions q WHERE q.exam_id = a.exam_id), 1)
$$;

-- Flashcard: the student's stored review of a card in a deck they can study
-- (official, their own, or saved). One completion per card per study day.
CREATE OR REPLACE FUNCTION public.gamification_verify_flashcard(p_student uuid, p_flashcard uuid)
RETURNS TABLE (activity_id text, source_ref text, completed_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.flashcard_id::text,
    'flashcard:' || r.flashcard_id::text || ':'
      || public.gamification_study_day(s.timezone, r.last_reviewed_at)::text,
    r.last_reviewed_at
  FROM public.flashcard_reviews r
  JOIN public.students s ON s.id = r.student_id
  JOIN public.flashcards f ON f.id = r.flashcard_id
  JOIN public.flashcard_decks d ON d.id = f.deck_id
  WHERE r.student_id = p_student
    AND r.flashcard_id = p_flashcard
    AND r.last_reviewed_at IS NOT NULL
    AND r.last_rating IS NOT NULL
    AND (
      d.is_official
      OR d.owner_student_id = p_student
      OR EXISTS (SELECT 1 FROM public.saved_decks sd WHERE sd.student_id = p_student AND sd.deck_id = d.id)
    )
$$;

-- Lab: a module the stored Anatomy Lab progress marks complete (after any
-- reset). The server checks the module is published and every required step
-- is done before calling; the completion time is the database clock.
CREATE OR REPLACE FUNCTION public.gamification_verify_lab(p_student uuid, p_pathway text, p_module text)
RETURNS TABLE (activity_id text, source_ref text, completed_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_pathway || '/' || p_module,
    'lab:' || p_pathway || '/' || p_module || '@' || COALESCE(m.value->>'resetAt', 'initial'),
    public.gamification_clock()
  FROM public.anatomy_pathway_progress p
  JOIN public.students s ON s.user_id = p.user_id
  CROSS JOIN LATERAL (SELECT p.progress->'modules'->p_module AS value) m
  WHERE s.id = p_student
    AND p.pathway_id = p_pathway
    AND m.value IS NOT NULL
    AND COALESCE(m.value->>'completedAt', '') <> ''
    AND (m.value->>'resetAt' IS NULL OR m.value->>'completedAt' > m.value->>'resetAt')
$$;

-- ---------------------------------------------------------------------------
-- 9. Entry points (service_role only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.gamification_award_osce_attempt(p_student uuid, p_attempt uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v record;
BEGIN
  PERFORM public.gamification_lock_student(p_student);
  SELECT * INTO v FROM public.gamification_verify_osce(p_student, p_attempt);
  IF NOT FOUND THEN
    RETURN public.gamification_not_recorded('osce', 'not_qualifying');
  END IF;
  RETURN public.gamification_record_completion(p_student, 'osce', v.activity_id, v.source_ref, v.completed_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.gamification_award_exam_attempt(p_student uuid, p_attempt uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v record;
BEGIN
  PERFORM public.gamification_lock_student(p_student);
  SELECT * INTO v FROM public.gamification_verify_exam(p_student, p_attempt);
  IF NOT FOUND THEN
    RETURN public.gamification_not_recorded('exam', 'not_qualifying');
  END IF;
  RETURN public.gamification_record_completion(p_student, 'exam', v.activity_id, v.source_ref, v.completed_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.gamification_award_flashcard_review(p_student uuid, p_flashcard uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v record;
BEGIN
  PERFORM public.gamification_lock_student(p_student);
  SELECT * INTO v FROM public.gamification_verify_flashcard(p_student, p_flashcard);
  IF NOT FOUND THEN
    RETURN public.gamification_not_recorded('flashcard', 'not_qualifying');
  END IF;
  RETURN public.gamification_record_completion(p_student, 'flashcard', v.activity_id, v.source_ref, v.completed_at);
END;
$$;

-- Records every listed module that qualifies; returns the combined outcome.
CREATE OR REPLACE FUNCTION public.gamification_award_lab_modules(
  p_student uuid,
  p_pathway text,
  p_modules text[]
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v record;
  v_module text;
  v_result jsonb;
  v_total integer := 0;
  v_badges jsonb := '[]'::jsonb;
  v_leveled boolean := false;
  v_last jsonb := NULL;
  v_new boolean := false;
BEGIN
  IF p_pathway !~ '^[a-z0-9][a-z0-9-]{0,79}$' THEN
    RAISE EXCEPTION 'invalid_pathway' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(array_length(p_modules, 1), 0) > 50 THEN
    RAISE EXCEPTION 'too_many_modules' USING ERRCODE = '22023';
  END IF;
  PERFORM public.gamification_lock_student(p_student);
  FOREACH v_module IN ARRAY COALESCE(p_modules, ARRAY[]::text[]) LOOP
    CONTINUE WHEN v_module !~ '^[a-z0-9][a-z0-9-]{0,79}$';
    SELECT * INTO v FROM public.gamification_verify_lab(p_student, p_pathway, v_module);
    CONTINUE WHEN NOT FOUND;
    v_result := public.gamification_record_completion(
      p_student, 'lab', v.activity_id, v.source_ref, v.completed_at
    );
    IF (v_result->>'duplicate')::boolean THEN
      -- Already credited by an earlier save: reported only if nothing is new.
      v_last := COALESCE(v_last, v_result);
      CONTINUE;
    END IF;
    v_new := true;
    v_last := v_result;
    v_total := v_total + (v_result->>'xp_awarded')::integer;
    v_badges := v_badges || (v_result->'new_badges');
    v_leveled := v_leveled OR (v_result->>'leveled_up')::boolean;
  END LOOP;
  IF v_last IS NULL THEN
    RETURN public.gamification_not_recorded('lab', 'not_qualifying');
  END IF;
  IF NOT v_new THEN
    RETURN v_last;
  END IF;
  -- Totals for this save: XP, badges and level-ups of the new completions only.
  RETURN v_last || jsonb_build_object(
    'xp_awarded', v_total, 'new_badges', v_badges, 'leveled_up', v_leveled
  );
END;
$$;

-- Saves a case encounter and, when this save takes it into the debrief,
-- records the completion in the same transaction. The server has already
-- checked the debrief against the published case (p_completion_verified).
CREATE OR REPLACE FUNCTION public.save_case_encounter(
  p_student uuid,
  p_case uuid,
  p_game jsonb,
  p_notes text,
  p_completion_verified boolean
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_phase text := p_game->>'phase';
  v_previous text;
  v_completions integer;
  v_entered_debrief boolean;
  v_award jsonb := NULL;
  v_now timestamptz := public.gamification_clock();
BEGIN
  IF v_phase IS NULL OR v_phase NOT IN ('hook', 'investigate', 'commit', 'debrief') THEN
    RAISE EXCEPTION 'invalid_phase' USING ERRCODE = '22023';
  END IF;
  PERFORM public.gamification_lock_student(p_student);

  SELECT phase, completions INTO v_previous, v_completions
  FROM public.case_encounters
  WHERE student_id = p_student AND case_id = p_case
  FOR UPDATE;

  v_entered_debrief := v_phase = 'debrief' AND v_previous IS DISTINCT FROM 'debrief';
  v_completions := COALESCE(v_completions, 0) + CASE WHEN v_entered_debrief THEN 1 ELSE 0 END;

  INSERT INTO public.case_encounters
    (student_id, case_id, phase, game, notes, completions, updated_at)
  VALUES (p_student, p_case, v_phase, p_game, p_notes, v_completions, v_now)
  ON CONFLICT (student_id, case_id) DO UPDATE SET
    phase = EXCLUDED.phase,
    game = EXCLUDED.game,
    notes = EXCLUDED.notes,
    completions = EXCLUDED.completions,
    updated_at = EXCLUDED.updated_at;

  IF v_entered_debrief AND p_completion_verified AND p_game->>'status' = 'complete' THEN
    v_award := public.gamification_record_completion(
      p_student, 'case', p_case::text,
      'case:' || p_case::text || ':' || v_completions::text, v_now
    );
  END IF;

  RETURN jsonb_build_object('completions', v_completions, 'award', v_award);
END;
$$;

-- Persist the student's timezone. Only fills an unset value unless
-- p_overwrite; days already recorded keep their dates.
CREATE OR REPLACE FUNCTION public.gamification_set_timezone(
  p_student uuid,
  p_timezone text,
  p_overwrite boolean DEFAULT false
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student public.students;
BEGIN
  IF p_timezone IS NULL
     OR char_length(p_timezone) > 64
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = p_timezone) THEN
    RAISE EXCEPTION 'invalid_timezone' USING ERRCODE = '22023';
  END IF;
  v_student := public.gamification_lock_student(p_student);
  IF v_student.timezone IS NOT NULL AND NOT p_overwrite THEN
    RETURN v_student.timezone;
  END IF;
  PERFORM set_config('jua.gamification_writer', 'on', true);
  UPDATE public.students SET timezone = p_timezone WHERE id = p_student;
  PERFORM set_config('jua.gamification_writer', 'off', true);
  RETURN p_timezone;
END;
$$;

-- XP, level (derived from XP), effective streak and level bounds right now.
-- The stored streak is the run ending on streak_last_day; it is only current
-- while that day is today or yesterday in the student's calendar.
CREATE OR REPLACE FUNCTION public.gamification_summary(p_student uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH s AS (
    SELECT st.*, public.gamification_level_for_xp(st.xp) AS derived_level,
      public.gamification_study_day(st.timezone, public.gamification_clock()) AS today
    FROM public.students st WHERE st.id = p_student
  )
  SELECT jsonb_build_object(
    'xp', s.xp,
    'level', s.derived_level,
    'level_min_xp', (SELECT min_xp FROM public.gamification_levels WHERE level = s.derived_level),
    'next_level_min_xp', (SELECT min(min_xp) FROM public.gamification_levels WHERE level > s.derived_level),
    'max_level', (SELECT max(level) FROM public.gamification_levels),
    'current_streak', CASE WHEN s.streak_last_day >= s.today - 1 THEN s.streak_days ELSE 0 END,
    'longest_streak', s.longest_streak,
    'last_study_day', s.streak_last_day,
    'studied_today', COALESCE(s.streak_last_day = s.today, false),
    'today', s.today,
    'timezone', COALESCE(s.timezone, 'UTC'),
    'timezone_set', s.timezone IS NOT NULL
  )
  FROM s
$$;

-- Study days in the current Monday–Sunday week of the student's calendar.
CREATE OR REPLACE FUNCTION public.gamification_week(p_student uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH t AS (
    SELECT public.gamification_study_day(st.timezone, public.gamification_clock()) AS today
    FROM public.students st WHERE st.id = p_student
  ), w AS (
    SELECT today, today - (extract(isodow FROM today)::integer - 1) AS week_start FROM t
  )
  SELECT jsonb_build_object(
    'today', w.today,
    'week_start', w.week_start,
    'days', COALESCE((
      SELECT jsonb_agg(d.study_day ORDER BY d.study_day) FROM public.study_days d
      WHERE d.student_id = p_student AND d.study_day BETWEEN w.week_start AND w.week_start + 6
    ), '[]'::jsonb)
  )
  FROM w
$$;

-- Recompute every student's aggregates from the ledger (after changing
-- gamification_levels, for instance). Safe to run at any time.
CREATE OR REPLACE FUNCTION public.gamification_rebuild_all()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_count integer := 0;
BEGIN
  FOR v_id IN SELECT id FROM public.students ORDER BY id LOOP
    PERFORM public.gamification_lock_student(v_id);
    PERFORM public.gamification_refresh_student(v_id);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- 10. One-time backfill (idempotent: every completion is keyed by its source)
--
-- Credits completions that are provable from stored, server-written records,
-- at their recorded times, oldest first:
--   * OSCE attempts with marks (osce_station_attempts.completed_at)
--   * submitted exam attempts (submitted_at; the current run only, earlier
--     runs were overwritten on retake)
--   * flashcard reviews (last_reviewed_at; earlier reviews of a card were not
--     kept, so only the latest counts)
--   * case encounters currently at a completed debrief (updated_at: the save
--     that reached the debrief; earlier completions of a retried case are
--     undated and are not credited)
-- Not backfilled: Anatomy Lab modules, whose completion times come from the
-- browser clock; they are credited the next time that pathway is saved.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.gamification_backfill()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
  v_result jsonb;
  v_recorded integer := 0;
  v_xp integer := 0;
BEGIN
  FOR r IN
    SELECT * FROM (
      SELECT s.id AS student_id, 'osce'::text AS kind, a.id AS source_id, a.completed_at AS at
      FROM public.osce_station_attempts a JOIN public.students s ON s.user_id = a.user_id
      UNION ALL
      SELECT ea.student_id, 'exam', ea.id, ea.submitted_at
      FROM public.exam_attempts ea WHERE ea.status = 'submitted' AND ea.submitted_at IS NOT NULL
      UNION ALL
      SELECT fr.student_id, 'flashcard', fr.flashcard_id, fr.last_reviewed_at
      FROM public.flashcard_reviews fr WHERE fr.last_reviewed_at IS NOT NULL
      UNION ALL
      SELECT ce.student_id, 'case', ce.case_id, ce.updated_at
      FROM public.case_encounters ce
      WHERE ce.completions > 0
        AND ce.phase = 'debrief'
        AND ce.game->>'status' = 'complete'
        AND ce.game->>'outcome' IS NOT NULL
        AND jsonb_array_length(COALESCE(ce.game->'completedActions', '[]'::jsonb)) > 0
    ) candidates
    ORDER BY at, student_id, kind, source_id
  LOOP
    v_result := CASE r.kind
      WHEN 'osce' THEN public.gamification_award_osce_attempt(r.student_id, r.source_id)
      WHEN 'exam' THEN public.gamification_award_exam_attempt(r.student_id, r.source_id)
      WHEN 'flashcard' THEN public.gamification_award_flashcard_review(r.student_id, r.source_id)
      ELSE (
        SELECT public.gamification_record_completion(
          r.student_id, 'case', r.source_id::text,
          'case:' || r.source_id::text || ':' || ce.completions::text, r.at)
        FROM public.case_encounters ce
        WHERE ce.student_id = r.student_id AND ce.case_id = r.source_id
      )
    END;
    IF (v_result->>'recorded')::boolean AND NOT (v_result->>'duplicate')::boolean THEN
      UPDATE public.learning_completions SET backfilled = true
      WHERE id = (v_result->>'completion_id')::uuid;
      v_recorded := v_recorded + 1;
      v_xp := v_xp + (v_result->>'xp_awarded')::integer;
    END IF;
  END LOOP;
  PERFORM public.gamification_rebuild_all();
  RETURN jsonb_build_object('completions', v_recorded, 'xp', v_xp);
END;
$$;

-- ---------------------------------------------------------------------------
-- 11. Privileges
-- ---------------------------------------------------------------------------
ALTER TABLE public.gamification_xp_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gamification_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_achievements ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.gamification_xp_rules, public.gamification_levels, public.learning_completions,
  public.study_days, public.xp_events, public.achievements, public.student_achievements
  FROM PUBLIC, anon, authenticated;
-- The server reads these; only the functions above write them.
REVOKE ALL ON public.gamification_xp_rules, public.gamification_levels, public.learning_completions,
  public.study_days, public.xp_events, public.achievements, public.student_achievements
  FROM service_role;
GRANT SELECT ON public.gamification_xp_rules, public.gamification_levels, public.learning_completions,
  public.study_days, public.xp_events, public.achievements, public.student_achievements
  TO service_role;

DO $$
DECLARE
  fn text;
BEGIN
  -- Internal: callable only by other functions (as their owner).
  FOREACH fn IN ARRAY ARRAY[
    'public.gamification_clock()',
    'public.gamification_level_for_xp(integer)',
    'public.gamification_lock_student(uuid)',
    'public.gamification_study_day(text, timestamptz)',
    'public.gamification_refresh_student(uuid)',
    'public.gamification_unlock_badges(uuid)',
    'public.gamification_result(uuid, uuid, boolean, integer, jsonb)',
    'public.gamification_not_recorded(text, text)',
    'public.gamification_record_completion(uuid, text, text, text, timestamptz)',
    'public.gamification_verify_osce(uuid, uuid)',
    'public.gamification_verify_exam(uuid, uuid)',
    'public.gamification_verify_flashcard(uuid, uuid)',
    'public.gamification_verify_lab(uuid, text, text)',
    'public.gamification_rebuild_all()',
    'public.gamification_backfill()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, service_role', fn);
  END LOOP;
  -- Entry points for the server (service role).
  FOREACH fn IN ARRAY ARRAY[
    'public.gamification_award_osce_attempt(uuid, uuid)',
    'public.gamification_award_exam_attempt(uuid, uuid)',
    'public.gamification_award_flashcard_review(uuid, uuid)',
    'public.gamification_award_lab_modules(uuid, text, text[])',
    'public.save_case_encounter(uuid, uuid, jsonb, text, boolean)',
    'public.gamification_set_timezone(uuid, text, boolean)',
    'public.gamification_summary(uuid)',
    'public.gamification_week(uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- 12. Credit existing activity, then make every aggregate match the ledger.
-- ---------------------------------------------------------------------------
SELECT public.gamification_backfill();

COMMIT;
