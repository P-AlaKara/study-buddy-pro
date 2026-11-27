-- Anatomy Lab: guided pathway progress.
--
-- One row per account and pathway, holding ONLY what is needed to resume and to show completion:
-- completed step/stage/module ids with timestamps, the resume location, the content version,
-- explicit resets and at most one minimal activity draft. No scores, answers, attempt histories,
-- time-on-task or exploration data are stored (see src/features/anatomy-lab/pathways/README.md).
--
-- Backend-only (service role) like the other app-owned tables: the server functions in
-- pathways/progress/progress.functions.ts scope every read and write to the signed-in account,
-- so there are no client policies.

CREATE TABLE IF NOT EXISTS public.anatomy_pathway_progress (
  user_id uuid NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  pathway_id text NOT NULL CHECK (pathway_id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  content_version text NOT NULL CHECK (char_length(content_version) BETWEEN 1 AND 20),
  progress jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, pathway_id),
  -- Progress is small by design; this guards against misuse.
  CONSTRAINT anatomy_pathway_progress_size CHECK (pg_column_size(progress) < 65536)
);

ALTER TABLE public.anatomy_pathway_progress ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.anatomy_pathway_progress TO service_role;
