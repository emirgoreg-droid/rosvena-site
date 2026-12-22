BEGIN;

CREATE SCHEMA IF NOT EXISTS rosvena_private;

REVOKE ALL ON SCHEMA rosvena_private
FROM PUBLIC, anon, authenticated;

CREATE TABLE rosvena_private.auth_rate_limits (
  action TEXT NOT NULL
    CHECK (
      action IN (
        'login',
        'register',
        'resend',
        'recovery'
      )
    ),

  subject_hash TEXT NOT NULL
    CHECK (subject_hash ~ '^[a-f0-9]{64}$'),

  window_start TIMESTAMPTZ NOT NULL,

  attempts INTEGER NOT NULL DEFAULT 1
    CHECK (attempts > 0),

  expires_at TIMESTAMPTZ NOT NULL,

  PRIMARY KEY (
    action,
    subject_hash,
    window_start
  ),

  CHECK (expires_at > window_start)
);

ALTER TABLE rosvena_private.auth_rate_limits
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
rosvena_private.auth_rate_limits
FROM PUBLIC, anon, authenticated, service_role;

CREATE INDEX auth_rate_limits_expiry_idx
ON rosvena_private.auth_rate_limits (expires_at);


CREATE FUNCTION public.consume_auth_rate_limit(
  p_action TEXT,
  p_subject_hash TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_window_seconds INTEGER;
  v_subject_limit INTEGER;
  v_global_limit INTEGER;
  v_now TIMESTAMPTZ;
  v_window_start TIMESTAMPTZ;
  v_expires_at TIMESTAMPTZ;
  v_global_attempts INTEGER;
  v_subject_attempts INTEGER;
  v_global_hash CONSTANT TEXT := repeat('0', 64);
BEGIN
  IF p_subject_hash IS NULL
    OR p_subject_hash !~ '^[a-f0-9]{64}$'
    OR p_subject_hash = v_global_hash
  THEN
    RETURN FALSE;
  END IF;

  CASE p_action
    WHEN 'login' THEN
      v_window_seconds := 300;
      v_subject_limit := 10;
      v_global_limit := 150;

    WHEN 'register' THEN
      v_window_seconds := 900;
      v_subject_limit := 5;
      v_global_limit := 30;

    WHEN 'resend' THEN
      v_window_seconds := 900;
      v_subject_limit := 3;
      v_global_limit := 20;

    WHEN 'recovery' THEN
      v_window_seconds := 900;
      v_subject_limit := 3;
      v_global_limit := 20;

    ELSE
      RETURN FALSE;
  END CASE;

  v_now := clock_timestamp();

  v_window_start := to_timestamp(
    floor(
      extract(epoch FROM v_now) / v_window_seconds
    ) * v_window_seconds
  );

  v_expires_at := v_window_start
    + make_interval(secs => v_window_seconds);

  INSERT INTO rosvena_private.auth_rate_limits AS limits (
    action,
    subject_hash,
    window_start,
    attempts,
    expires_at
  )
  VALUES (
    p_action,
    p_subject_hash,
    v_window_start,
    1,
    v_expires_at
  )
  ON CONFLICT (action, subject_hash, window_start)
  DO UPDATE SET attempts = limits.attempts + 1
  WHERE limits.attempts < v_subject_limit
  RETURNING attempts INTO v_subject_attempts;

  IF v_subject_attempts IS NULL THEN
    RETURN FALSE;
  END IF;

  INSERT INTO rosvena_private.auth_rate_limits AS limits (
    action,
    subject_hash,
    window_start,
    attempts,
    expires_at
  )
  VALUES (
    p_action,
    v_global_hash,
    v_window_start,
    1,
    v_expires_at
  )
  ON CONFLICT (action, subject_hash, window_start)
  DO UPDATE SET attempts = limits.attempts + 1
  WHERE limits.attempts < v_global_limit
  RETURNING attempts INTO v_global_attempts;

  RETURN v_global_attempts IS NOT NULL;
END;
$function$;

REVOKE ALL ON FUNCTION
public.consume_auth_rate_limit(TEXT, TEXT)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.consume_auth_rate_limit(TEXT, TEXT)
TO service_role;


CREATE FUNCTION public.cleanup_auth_rate_limits()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_deleted INTEGER;
BEGIN
  WITH expired AS (
    SELECT action, subject_hash, window_start
    FROM rosvena_private.auth_rate_limits
    WHERE expires_at <= clock_timestamp()
    ORDER BY expires_at
    LIMIT 5000
    FOR UPDATE SKIP LOCKED
  )
  DELETE FROM rosvena_private.auth_rate_limits AS limits
  USING expired
  WHERE limits.action = expired.action
    AND limits.subject_hash = expired.subject_hash
    AND limits.window_start = expired.window_start;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  RETURN v_deleted;
END;
$function$;

REVOKE ALL ON FUNCTION
public.cleanup_auth_rate_limits()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.cleanup_auth_rate_limits()
TO service_role;

COMMIT;
