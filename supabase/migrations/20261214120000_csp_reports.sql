-- Content Security Policy violation reports (2026-12-14).
--
-- The site sends its full CSP in report-only mode first, and browsers post
-- whatever it would have blocked to /api/csp-report. Vercel keeps runtime logs
-- only briefly, so the endpoint also counts each distinct violation here, to be
-- reviewed in the Supabase dashboard before the policy is enforced.
--
--   * csp_reports        one row per distinct violation (directive, blocked
--                        resource, source file, code sample) with a hit count
--                        and the most recent page it happened on.
--   * csp_report_record  the only way in. At most 1000 rows; rows not seen for
--                        30 days are swept whenever a new violation arrives.
--
-- Anyone can post a report, so nothing about the visitor is kept: URLs arrive
-- already reduced to origin + path, and there is no IP, user or browser
-- column. Only the service role can call the function, and nobody can read the
-- table through the API (use the dashboard's Table Editor or SQL editor).

BEGIN;

CREATE TABLE IF NOT EXISTS public.csp_reports (
  key text PRIMARY KEY,
  directive text,
  blocked text,
  source text,
  sample text,
  line integer,
  example_page text,
  disposition text,
  hits integer NOT NULL DEFAULT 1,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS csp_reports_last_seen_idx ON public.csp_reports (last_seen);

ALTER TABLE public.csp_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.csp_reports FROM PUBLIC, anon, authenticated, service_role;

-- Count one violation. Returns false when it was dropped because the table is
-- full of other violations seen in the last 30 days.
CREATE OR REPLACE FUNCTION public.csp_report_record(
  p_directive text,
  p_blocked text,
  p_source text,
  p_sample text,
  p_line integer,
  p_page text,
  p_disposition text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_directive text := left(nullif(p_directive, ''), 120);
  v_blocked text := left(nullif(p_blocked, ''), 300);
  v_source text := left(nullif(p_source, ''), 300);
  v_sample text := left(nullif(p_sample, ''), 80);
  v_page text := left(nullif(p_page, ''), 300);
  v_disposition text := left(nullif(p_disposition, ''), 20);
  v_line integer := CASE WHEN p_line BETWEEN 0 AND 100000000 THEN p_line END;
  v_key text;
BEGIN
  v_key := md5(concat_ws(
    chr(31),
    coalesce(v_directive, ''),
    coalesce(v_blocked, ''),
    coalesce(v_source, ''),
    coalesce(v_sample, '')
  ));

  UPDATE public.csp_reports
     SET hits = hits + 1,
         last_seen = now(),
         example_page = coalesce(v_page, example_page),
         line = coalesce(v_line, line),
         disposition = coalesce(v_disposition, disposition)
   WHERE key = v_key;
  IF FOUND THEN
    RETURN true;
  END IF;

  DELETE FROM public.csp_reports WHERE last_seen < now() - interval '30 days';
  IF (SELECT count(*) FROM public.csp_reports) >= 1000 THEN
    RETURN false;
  END IF;

  INSERT INTO public.csp_reports AS r
    (key, directive, blocked, source, sample, line, example_page, disposition)
  VALUES
    (v_key, v_directive, v_blocked, v_source, v_sample, v_line, v_page, v_disposition)
  ON CONFLICT (key) DO UPDATE SET hits = r.hits + 1, last_seen = now();
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.csp_report_record(text, text, text, text, integer, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.csp_report_record(text, text, text, text, integer, text, text)
  TO service_role;

COMMIT;
