-- Coach approval.
--
-- A coach who signs up is no longer listed to students straight away. Their
-- profile starts 'pending' and an admin approves or suspends it from
-- /manage/coaches. The admins are the COACH_ADMIN_EMAILS allowlist, which the
-- server checks; the database only records which account acted.
--   * coaches.status          'pending' | 'approved' | 'suspended'. Students
--                             see, enroll with, review and message approved
--                             coaches only.
--   * coach_status_events     append-only audit trail: every decision, who
--                             made it, when, and an optional internal note.
--   * set_coach_status(...)   the only way to change a status. It checks the
--                             transition, updates the row and records the
--                             event in one transaction.
--   * coach_admin_overview()  every coach with the counts an admin needs.
--
-- Coaches that exist before this migration were already listed, so they are
-- approved here rather than hidden; each gets an audit event saying so.
--
-- As with the other USMLE tables, only the service role can reach any of this.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Status column. Existing rows take 'approved'; new rows default to
--    'pending'.
-- ---------------------------------------------------------------------------
ALTER TABLE public.coaches
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'approved'
    CONSTRAINT coaches_status_valid CHECK (status IN ('pending', 'approved', 'suspended'));
ALTER TABLE public.coaches ALTER COLUMN status SET DEFAULT 'pending';

CREATE INDEX IF NOT EXISTS coaches_status_idx ON public.coaches (status, created_at);

-- ---------------------------------------------------------------------------
-- 2. Audit trail. The actor's email is copied so the record still reads
--    correctly after the admin account is deleted.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coach_status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id uuid NOT NULL REFERENCES public.coaches(id) ON DELETE CASCADE,
  from_status text CHECK (from_status IN ('pending', 'approved', 'suspended')),
  to_status text NOT NULL CHECK (to_status IN ('pending', 'approved', 'suspended')),
  actor_user_id uuid REFERENCES public.app_users(id) ON DELETE SET NULL,
  actor_email text,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS coach_status_events_coach_idx
  ON public.coach_status_events (coach_id, created_at DESC);

ALTER TABLE public.coach_status_events ENABLE ROW LEVEL SECURITY;
-- Append-only for the server: it reads the trail, and only set_coach_status
-- (SECURITY DEFINER) writes it.
REVOKE ALL ON public.coach_status_events FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.coach_status_events TO service_role;

INSERT INTO public.coach_status_events (coach_id, from_status, to_status, note)
SELECT c.id, NULL, 'approved',
       'Approved automatically: this coach was listed before approval was required.'
FROM public.coaches c
WHERE c.status = 'approved'
  AND NOT EXISTS (SELECT 1 FROM public.coach_status_events e WHERE e.coach_id = c.id);

-- ---------------------------------------------------------------------------
-- 3. Guard: a coach is created pending, and the status changes only through
--    set_coach_status (same pattern as students_guard_gamification).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_coach_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_setting('jua.coach_status_writer', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' THEN
      RAISE EXCEPTION 'A new coach starts pending; use set_coach_status to approve it'
        USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Coach status is managed by set_coach_status'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_coach_status() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS coaches_guard_status ON public.coaches;
CREATE TRIGGER coaches_guard_status
  BEFORE INSERT OR UPDATE ON public.coaches
  FOR EACH ROW EXECUTE FUNCTION public.guard_coach_status();

-- ---------------------------------------------------------------------------
-- 4. set_coach_status: approve or suspend a coach.
--
--    p_expected_status is the status the admin was looking at. If another
--    admin changed it in the meantime the call fails with
--    'coach_status_conflict' instead of overwriting their decision. Allowed
--    moves: any status to 'approved' or 'suspended', as long as it changes.
--    An admin may not decide on their own coach profile.
--
--    Errors (matched by message in the server): coach_not_found,
--    coach_status_invalid, coach_status_conflict, coach_status_self.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_coach_status(
  p_coach_id uuid,
  p_expected_status text,
  p_status text,
  p_actor_user_id uuid,
  p_note text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_coach public.coaches%ROWTYPE;
  v_actor_email text;
  v_event public.coach_status_events%ROWTYPE;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('approved', 'suspended') OR p_actor_user_id IS NULL THEN
    RAISE EXCEPTION 'coach_status_invalid' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_coach FROM public.coaches WHERE id = p_coach_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'coach_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF v_coach.user_id = p_actor_user_id THEN
    RAISE EXCEPTION 'coach_status_self' USING ERRCODE = '42501';
  END IF;
  IF v_coach.status IS DISTINCT FROM p_expected_status THEN
    RAISE EXCEPTION 'coach_status_conflict' USING ERRCODE = '40001', DETAIL = v_coach.status;
  END IF;
  IF v_coach.status = p_status THEN
    RAISE EXCEPTION 'coach_status_invalid' USING ERRCODE = '22023';
  END IF;

  SELECT email INTO v_actor_email FROM public.app_users WHERE id = p_actor_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'coach_status_invalid' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('jua.coach_status_writer', 'on', true);
  UPDATE public.coaches SET status = p_status WHERE id = p_coach_id;
  PERFORM set_config('jua.coach_status_writer', 'off', true);

  INSERT INTO public.coach_status_events
    (coach_id, from_status, to_status, actor_user_id, actor_email, note)
  VALUES
    (p_coach_id, v_coach.status, p_status, p_actor_user_id, v_actor_email,
     left(btrim(COALESCE(p_note, '')), 500))
  RETURNING * INTO v_event;

  RETURN jsonb_build_object(
    'status', v_event.to_status,
    'status_changed_at', v_event.created_at,
    'status_changed_by', v_event.actor_email,
    'status_note', v_event.note
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. coach_admin_overview: every coach, with activity counts and the latest
--    decision, for the admin list.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.coach_admin_overview()
RETURNS TABLE (
  id uuid,
  name text,
  email text,
  headline text,
  bio text,
  qualifications text,
  expertise text[],
  availability text,
  status text,
  created_at timestamptz,
  status_changed_at timestamptz,
  status_changed_by text,
  status_note text,
  classes integer,
  open_classes integer,
  students integer,
  reviews integer,
  rating numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id, c.name, c.email, c.headline, c.bio, c.qualifications, c.expertise, c.availability,
    c.status,
    c.created_at,
    COALESCE(ev.created_at, c.created_at),
    ev.actor_email,
    COALESCE(ev.note, ''),
    COALESCE(cls.total, 0),
    COALESCE(cls.open_total, 0),
    COALESCE(enr.students, 0),
    COALESCE(rev.total, 0),
    COALESCE(rev.rating, 0)
  FROM public.coaches c
  LEFT JOIN LATERAL (
    SELECT e.created_at, e.actor_email, e.note
    FROM public.coach_status_events e
    WHERE e.coach_id = c.id
    ORDER BY e.created_at DESC, e.id DESC
    LIMIT 1
  ) ev ON true
  LEFT JOIN LATERAL (
    SELECT count(*)::int AS total, (count(*) FILTER (WHERE k.is_open))::int AS open_total
    FROM public.coach_classes k
    WHERE k.coach_id = c.id
  ) cls ON true
  LEFT JOIN LATERAL (
    SELECT count(DISTINCT ce.student_id)::int AS students
    FROM public.coach_classes k
    JOIN public.class_enrollments ce ON ce.class_id = k.id
    WHERE k.coach_id = c.id
  ) enr ON true
  LEFT JOIN LATERAL (
    SELECT count(*)::int AS total, round(avg(r.rating)::numeric, 1) AS rating
    FROM public.coach_reviews r
    WHERE r.coach_id = c.id
  ) rev ON true
  ORDER BY c.created_at DESC, c.id
$$;

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.set_coach_status(uuid, text, text, uuid, text)',
    'public.coach_admin_overview()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
  END LOOP;
END;
$$;

COMMIT;
