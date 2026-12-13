-- Email verification and password reset.
--
-- New accounts must prove they own their email address before they can sign
-- in, and a forgotten password can be reset through a link sent to that
-- address.
--   * app_users.email_verified_at    when the address was proven. An account
--                                     without it can't hold a session.
--   * app_users.password_changed_at  the last password reset.
--   * auth_tokens                    single-use emailed links. Only a SHA-256
--                                     hash of each token is stored; the token
--                                     itself exists only in the email.
--   * auth_rate_limits               fixed-window counters for the public auth
--                                     endpoints (sign-in, sign-up, reset...).
--   * issue_auth_token, consume_email_verification, peek_password_reset,
--     consume_password_reset, auth_rate_limit_hit
--                                     the only way to reach those two tables.
--                                     Each runs in one transaction with row
--                                     locks, so a link can't be used twice.
--
-- Accounts that exist before this migration are treated as verified (product
-- decision, 2026-12-13): nobody is signed out or asked to verify.
--
-- Only the service role can call the functions, and not even the service role
-- can read token hashes or rate-limit rows directly.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Account columns. The backfill runs only when the column is first added,
--    so re-running this file can never mark a new, unproven account verified.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'app_users'
      AND column_name = 'email_verified_at'
  ) THEN
    ALTER TABLE public.app_users ADD COLUMN email_verified_at timestamptz;
    UPDATE public.app_users SET email_verified_at = now();
  END IF;
END;
$$;

ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;

-- ---------------------------------------------------------------------------
-- 2. Emailed links.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.auth_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  purpose text NOT NULL
    CONSTRAINT auth_tokens_purpose_valid
      CHECK (purpose IN ('email_verification', 'password_reset')),
  token_hash text NOT NULL
    CONSTRAINT auth_tokens_hash_format CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  -- The address the link was sent to. A link stops working if the account's
  -- email no longer matches it.
  email text NOT NULL,
  -- Verification links only: hash of a cookie set in the browser that asked
  -- for the link. Opening the link in that same browser also signs it in.
  binding_hash text
    CONSTRAINT auth_tokens_binding_format
      CHECK (binding_hash IS NULL OR binding_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CONSTRAINT auth_tokens_expiry_after_creation CHECK (expires_at > created_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS auth_tokens_hash_key ON public.auth_tokens (token_hash);
CREATE INDEX IF NOT EXISTS auth_tokens_user_idx ON public.auth_tokens (user_id, purpose);

ALTER TABLE public.auth_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.auth_tokens FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Rate-limit counters. `bucket` is built by the server from the action,
--    the scope and an HMAC of the IP or email, so no raw address is stored.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.auth_rate_limits (
  bucket text NOT NULL CONSTRAINT auth_rate_limits_bucket_length
    CHECK (char_length(bucket) BETWEEN 1 AND 200),
  window_start timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, window_start)
);
CREATE INDEX IF NOT EXISTS auth_rate_limits_window_idx ON public.auth_rate_limits (window_start);

ALTER TABLE public.auth_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.auth_rate_limits FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. auth_rate_limit_hit: count one attempt and say whether it is allowed.
--    Fixed windows aligned to the epoch; old windows are swept now and then.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.auth_rate_limit_hit(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_window timestamptz;
  v_hits integer;
BEGIN
  IF p_bucket IS NULL OR p_limit IS NULL OR p_limit < 1
     OR p_window_seconds IS NULL OR p_window_seconds < 1 OR p_window_seconds > 604800 THEN
    RAISE EXCEPTION 'auth_rate_limit_invalid' USING ERRCODE = '22023';
  END IF;

  v_window := to_timestamp(
    floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds
  );

  INSERT INTO public.auth_rate_limits AS r (bucket, window_start, hits)
  VALUES (p_bucket, v_window, 1)
  ON CONFLICT (bucket, window_start) DO UPDATE SET hits = r.hits + 1
  RETURNING r.hits INTO v_hits;

  IF random() < 0.01 THEN
    DELETE FROM public.auth_rate_limits WHERE window_start < now() - interval '8 days';
  END IF;

  RETURN v_hits <= p_limit;
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. issue_auth_token: store a new link for an account and return the address
--    to send it to. Returns NULL when no email should go out: unknown or
--    disabled account, or a verification link for an address that is already
--    verified. A new link replaces any earlier unused link of the same kind.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.issue_auth_token(
  p_user_id uuid,
  p_purpose text,
  p_token_hash text,
  p_ttl_seconds integer,
  p_binding_hash text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user public.app_users%ROWTYPE;
BEGIN
  IF p_purpose IS NULL OR p_purpose NOT IN ('email_verification', 'password_reset') THEN
    RAISE EXCEPTION 'auth_token_invalid' USING ERRCODE = '22023';
  END IF;
  IF p_ttl_seconds IS NULL OR p_ttl_seconds < 60 OR p_ttl_seconds > 604800 THEN
    RAISE EXCEPTION 'auth_token_invalid' USING ERRCODE = '22023';
  END IF;
  IF p_purpose = 'password_reset' AND p_binding_hash IS NOT NULL THEN
    RAISE EXCEPTION 'auth_token_invalid' USING ERRCODE = '22023';
  END IF;

  -- Serialises link issuing per account.
  SELECT * INTO v_user FROM public.app_users u WHERE u.id = p_user_id FOR UPDATE;
  IF NOT FOUND OR v_user.status <> 'active' THEN
    RETURN NULL;
  END IF;
  IF p_purpose = 'email_verification' AND v_user.email_verified_at IS NOT NULL THEN
    RETURN NULL;
  END IF;

  -- One live link per kind, and no dead rows left behind.
  DELETE FROM public.auth_tokens t
  WHERE t.user_id = p_user_id
    AND (t.purpose = p_purpose OR t.consumed_at IS NOT NULL OR t.expires_at <= now());

  INSERT INTO public.auth_tokens (user_id, purpose, token_hash, email, binding_hash, expires_at)
  VALUES (
    p_user_id, p_purpose, p_token_hash, v_user.email, p_binding_hash,
    now() + make_interval(secs => p_ttl_seconds)
  );

  RETURN v_user.email;
END;
$$;

-- ---------------------------------------------------------------------------
-- 6. consume_email_verification: use a verification link. Returns the account
--    (and the browser binding hash) or NULL when the link is unknown, used,
--    expired, or no longer matches an active account's email.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.consume_email_verification(p_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.auth_tokens%ROWTYPE;
  v_user public.app_users%ROWTYPE;
BEGIN
  SELECT * INTO v_token FROM public.auth_tokens t
  WHERE t.token_hash = p_token_hash AND t.purpose = 'email_verification'
  FOR UPDATE;
  IF NOT FOUND OR v_token.consumed_at IS NOT NULL OR v_token.expires_at <= now() THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_user FROM public.app_users u WHERE u.id = v_token.user_id FOR UPDATE;
  IF NOT FOUND OR v_user.status <> 'active' OR lower(v_user.email) <> lower(v_token.email) THEN
    RETURN NULL;
  END IF;

  UPDATE public.auth_tokens t SET consumed_at = now() WHERE t.id = v_token.id;
  DELETE FROM public.auth_tokens t
  WHERE t.user_id = v_user.id AND t.purpose = 'email_verification' AND t.id <> v_token.id;
  UPDATE public.app_users u
  SET email_verified_at = coalesce(u.email_verified_at, now())
  WHERE u.id = v_user.id;

  RETURN jsonb_build_object(
    'user_id', v_user.id,
    'email', v_user.email,
    'role', v_user.role,
    'binding_hash', v_token.binding_hash
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 7. peek_password_reset: is this reset link still usable? Returns the email
--    it was sent to, or NULL. Changes nothing.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.peek_password_reset(p_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
BEGIN
  SELECT u.email INTO v_email
  FROM public.auth_tokens t
  JOIN public.app_users u ON u.id = t.user_id
  WHERE t.token_hash = p_token_hash
    AND t.purpose = 'password_reset'
    AND t.consumed_at IS NULL
    AND t.expires_at > now()
    AND u.status = 'active'
    AND lower(u.email) = lower(t.email);
  IF v_email IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object('email', v_email);
END;
$$;

-- ---------------------------------------------------------------------------
-- 8. consume_password_reset: use a reset link to set a new password.
--    In one transaction it:
--      * sets the new hash and records when the password changed;
--      * marks the email verified (the link proved the inbox), which also
--        undoes an account someone else pre-registered with this address;
--      * revokes every session of the account, everywhere;
--      * deletes every other unused link of the account.
--    Returns the account, or NULL when the link can't be used.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.consume_password_reset(
  p_token_hash text,
  p_password_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.auth_tokens%ROWTYPE;
  v_user public.app_users%ROWTYPE;
  v_revoked integer;
BEGIN
  IF p_password_hash IS NULL OR p_password_hash NOT LIKE '$argon2id$%' THEN
    RAISE EXCEPTION 'auth_password_hash_invalid' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_token FROM public.auth_tokens t
  WHERE t.token_hash = p_token_hash AND t.purpose = 'password_reset'
  FOR UPDATE;
  IF NOT FOUND OR v_token.consumed_at IS NOT NULL OR v_token.expires_at <= now() THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_user FROM public.app_users u WHERE u.id = v_token.user_id FOR UPDATE;
  IF NOT FOUND OR v_user.status <> 'active' OR lower(v_user.email) <> lower(v_token.email) THEN
    RETURN NULL;
  END IF;

  UPDATE public.auth_tokens t SET consumed_at = now() WHERE t.id = v_token.id;
  DELETE FROM public.auth_tokens t
  WHERE t.user_id = v_user.id AND t.id <> v_token.id AND t.consumed_at IS NULL;

  UPDATE public.app_users u
  SET password_hash = p_password_hash,
      password_changed_at = now(),
      email_verified_at = coalesce(u.email_verified_at, now())
  WHERE u.id = v_user.id;

  UPDATE public.auth_sessions s
  SET revoked_at = now()
  WHERE s.user_id = v_user.id AND s.revoked_at IS NULL;
  GET DIAGNOSTICS v_revoked = ROW_COUNT;

  RETURN jsonb_build_object(
    'user_id', v_user.id,
    'email', v_user.email,
    'role', v_user.role,
    'sessions_revoked', v_revoked
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 9. Privileges: service role only.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.auth_rate_limit_hit(text, integer, integer)',
    'public.issue_auth_token(uuid, text, text, integer, text)',
    'public.consume_email_verification(text)',
    'public.peek_password_reset(text)',
    'public.consume_password_reset(text, text)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
  END LOOP;
END;
$$;

COMMIT;
