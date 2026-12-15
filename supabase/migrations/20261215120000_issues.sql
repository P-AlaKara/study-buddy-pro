-- Issue reports (2026-12-15).
--
-- The flag button next to feedback in the app header opens "Report an issue":
-- a category and a description, plus the page it was sent from. Feedback is
-- opinion; an issue is something to fix, so it carries a status.
--
--   * category   'bug' | 'account' | 'content' | 'other'
--   * status     'open' (default) | 'in_progress' | 'resolved' | 'closed'
--   * user_id    the signed-in account (app_users, so students and coaches
--                alike). Null when sent signed out, or once the account is
--                deleted: the report itself is kept.
--   * page_url   origin + path + query of the page (never the fragment,
--                where emailed links carry their token).
--
-- As with the rest of the schema since the app-owned auth migration, only the
-- service role can reach the table: the server inserts reports, and the team
-- reads and triages them in the Supabase dashboard.

BEGIN;

CREATE TABLE IF NOT EXISTS public.issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.app_users(id) ON DELETE SET NULL,
  category text NOT NULL
    CONSTRAINT issues_category_valid CHECK (category IN ('bug', 'account', 'content', 'other')),
  description text NOT NULL
    CONSTRAINT issues_description_valid
      CHECK (description ~ '\S' AND char_length(description) <= 4000),
  page_url text
    CONSTRAINT issues_page_url_length CHECK (page_url IS NULL OR char_length(page_url) <= 1000),
  status text NOT NULL DEFAULT 'open'
    CONSTRAINT issues_status_valid
      CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Triage reads newest-first within a status; the user index serves the
-- ON DELETE SET NULL when an account is removed.
CREATE INDEX IF NOT EXISTS issues_status_created_idx ON public.issues (status, created_at DESC);
CREATE INDEX IF NOT EXISTS issues_user_idx ON public.issues (user_id) WHERE user_id IS NOT NULL;

DROP TRIGGER IF EXISTS issues_updated_at ON public.issues;
CREATE TRIGGER issues_updated_at BEFORE UPDATE ON public.issues
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.issues FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.issues TO service_role;

COMMIT;
