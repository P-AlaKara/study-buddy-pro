-- OSCE: five station types, live voice, rubric-based attempt records.
--
-- * osce_ai_sessions now also hold Free-form task-station sessions and
--   live-voice consultations (station_kind / interaction_format), plus the
--   active realtime call ID so stale calls can be hung up.
-- * osce_ai_results stores validated AI marking (task evaluations, viva grades,
--   voice evaluations) so attempt marks are recomputed server-side.
-- * osce_station_attempts is the durable, per-account attempt history for
--   every interaction format (including Guided), recorded with the format so
--   assisted and unassisted scores are never conflated. It is deliberately a
--   new table: the legacy public.osce_attempts (student_id → students,
--   station_id → osce_stations, Sept 2026) still feeds the XP, mastery and
--   achievement functions and is left untouched.
-- All tables are backend-only (service role); there are no client policies.

ALTER TABLE public.osce_ai_sessions
  ADD COLUMN IF NOT EXISTS station_kind text NOT NULL DEFAULT 'conversation',
  ADD COLUMN IF NOT EXISTS interaction_format text NOT NULL DEFAULT 'free_form',
  ADD COLUMN IF NOT EXISTS voice_call_id text,
  ADD COLUMN IF NOT EXISTS voice_started_at timestamptz;

ALTER TABLE public.osce_ai_sessions
  DROP CONSTRAINT IF EXISTS osce_ai_sessions_station_kind_check,
  ADD CONSTRAINT osce_ai_sessions_station_kind_check
    CHECK (station_kind IN ('conversation', 'task')),
  DROP CONSTRAINT IF EXISTS osce_ai_sessions_interaction_format_check,
  ADD CONSTRAINT osce_ai_sessions_interaction_format_check
    CHECK (interaction_format IN ('free_form', 'voice'));

CREATE INDEX IF NOT EXISTS osce_ai_sessions_owner_voice_idx
  ON public.osce_ai_sessions(user_id) WHERE voice_call_id IS NOT NULL;

ALTER TABLE public.osce_ai_usage
  DROP CONSTRAINT IF EXISTS osce_ai_usage_call_kind_check;
ALTER TABLE public.osce_ai_usage
  ADD CONSTRAINT osce_ai_usage_call_kind_check
  CHECK (call_kind IN ('interaction', 'nudge', 'feedback', 'voice', 'evaluation', 'viva'));

CREATE INDEX IF NOT EXISTS osce_ai_usage_owner_kind_recent_idx
  ON public.osce_ai_usage(user_id, call_kind, created_at DESC);

-- Counts every provider call under an advisory lock. Live voice has its own
-- hourly and daily caps because each call can stream audio for minutes.
CREATE OR REPLACE FUNCTION public.reserve_osce_ai_call(
  p_session_id uuid,
  p_user_id uuid,
  p_call_kind text
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  session_count integer;
  hourly_count integer;
  voice_hourly integer;
  voice_daily integer;
BEGIN
  IF p_call_kind NOT IN ('interaction', 'nudge', 'feedback', 'voice', 'evaluation', 'viva') THEN
    RAISE EXCEPTION 'invalid_call_kind';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  SELECT llm_call_count INTO session_count
  FROM public.osce_ai_sessions
  WHERE id = p_session_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'session_not_found'; END IF;
  IF session_count >= 50 THEN RAISE EXCEPTION 'session_call_limit'; END IF;

  SELECT count(*)::integer INTO hourly_count
  FROM public.osce_ai_usage
  WHERE user_id = p_user_id
    AND created_at >= now() - interval '1 hour';

  IF hourly_count >= 120 THEN RAISE EXCEPTION 'hourly_call_limit'; END IF;

  IF p_call_kind = 'voice' THEN
    SELECT
      count(*) FILTER (WHERE created_at >= now() - interval '1 hour')::integer,
      count(*)::integer
    INTO voice_hourly, voice_daily
    FROM public.osce_ai_usage
    WHERE user_id = p_user_id
      AND call_kind = 'voice'
      AND created_at >= now() - interval '1 day';

    IF voice_hourly >= 8 THEN RAISE EXCEPTION 'voice_hourly_limit'; END IF;
    IF voice_daily >= 24 THEN RAISE EXCEPTION 'voice_daily_limit'; END IF;
  END IF;

  INSERT INTO public.osce_ai_usage(user_id, session_id, call_kind)
  VALUES (p_user_id, p_session_id, p_call_kind);

  UPDATE public.osce_ai_sessions
  SET llm_call_count = llm_call_count + 1
  WHERE id = p_session_id AND user_id = p_user_id
  RETURNING llm_call_count INTO session_count;

  RETURN session_count;
END;
$$;

CREATE TABLE IF NOT EXISTS public.osce_ai_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.osce_ai_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('task_evaluation', 'viva_grade', 'voice_evaluation')),
  ref text NOT NULL CHECK (char_length(ref) BETWEEN 1 AND 120),
  input jsonb NOT NULL DEFAULT '{}'::jsonb,
  output jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, kind, ref)
);

DROP TRIGGER IF EXISTS osce_ai_results_updated_at ON public.osce_ai_results;
CREATE TRIGGER osce_ai_results_updated_at
  BEFORE UPDATE ON public.osce_ai_results
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.osce_station_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  client_attempt_id uuid NOT NULL,
  station_id text NOT NULL,
  station_type text NOT NULL CHECK (
    station_type IN ('history_taking', 'communication', 'data_interpretation', 'clinical_reasoning', 'handover')
  ),
  session_mode text NOT NULL CHECK (session_mode IN ('learn', 'practice', 'exam')),
  interaction_format text NOT NULL CHECK (interaction_format IN ('guided', 'free_form', 'voice')),
  formats_used text[] NOT NULL DEFAULT '{}',
  assisted boolean NOT NULL,
  ai_session_id uuid REFERENCES public.osce_ai_sessions(id) ON DELETE SET NULL,
  marks_awarded numeric(6, 1) NOT NULL,
  marks_available numeric(6, 1) NOT NULL CHECK (marks_available > 0),
  percent smallint NOT NULL CHECK (percent BETWEEN 0 AND 100),
  safety_flag_count smallint NOT NULL DEFAULT 0,
  uncertain_count smallint NOT NULL DEFAULT 0,
  evaluation jsonb NOT NULL,
  verification text NOT NULL CHECK (verification IN ('server_session', 'server_recomputed')),
  started_at timestamptz,
  completed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_attempt_id)
);

CREATE INDEX IF NOT EXISTS osce_station_attempts_owner_idx
  ON public.osce_station_attempts(user_id, station_id, completed_at DESC);

ALTER TABLE public.osce_ai_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.osce_station_attempts ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.osce_ai_results, public.osce_station_attempts TO service_role;

-- Transcript retention. Raw consultation text (typed turns, voice transcripts
-- and the inputs sent for marking) is removed after the retention window while
-- marks and rubric evaluations are kept. Schedule with pg_cron, e.g.
--   SELECT cron.schedule('osce-transcript-retention', '17 3 * * *',
--     $$SELECT public.purge_osce_transcripts(interval '180 days')$$);
CREATE OR REPLACE FUNCTION public.purge_osce_transcripts(p_older_than interval DEFAULT interval '180 days')
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  purged integer := 0;
  cutoff timestamptz := now() - p_older_than;
BEGIN
  UPDATE public.osce_ai_interactions
  SET student_text = '', patient_response = '', evaluation_reason = NULL
  WHERE created_at < cutoff AND (student_text <> '' OR patient_response <> '');
  GET DIAGNOSTICS purged = ROW_COUNT;

  UPDATE public.osce_ai_results
  SET input = '{}'::jsonb,
      output = CASE WHEN kind = 'voice_evaluation' THEN output - 'transcript' ELSE output END
  WHERE created_at < cutoff;

  UPDATE public.osce_ai_sessions
  SET engine_state = jsonb_set(
    engine_state,
    '{interactions}',
    COALESCE((
      SELECT jsonb_agg(item - 'studentText' - 'patientResponse')
      FROM jsonb_array_elements(engine_state -> 'interactions') AS item
    ), '[]'::jsonb)
  )
  WHERE updated_at < cutoff AND jsonb_typeof(engine_state -> 'interactions') = 'array';

  RETURN purged;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_osce_transcripts(interval) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_osce_transcripts(interval) TO service_role;
