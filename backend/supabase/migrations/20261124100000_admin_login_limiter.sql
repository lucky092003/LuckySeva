-- All API workers share the attempt budget for the single administrator.
ALTER TABLE luckyseva_private.admin_credential
  ADD COLUMN IF NOT EXISTS attempt_window timestamptz,
  ADD COLUMN IF NOT EXISTS login_attempts integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.reserve_admin_login_attempt()
RETURNS boolean LANGUAGE plpgsql
SET search_path = pg_catalog AS $reserve$
BEGIN
  UPDATE luckyseva_private.admin_credential
  SET login_attempts = CASE
        WHEN attempt_window IS NULL OR attempt_window <= statement_timestamp() - interval '1 minute'
          THEN 1 ELSE login_attempts + 1 END,
      attempt_window = CASE
        WHEN attempt_window IS NULL OR attempt_window <= statement_timestamp() - interval '1 minute'
          THEN statement_timestamp() ELSE attempt_window END
  WHERE singleton AND (login_attempts < 10 OR attempt_window <= statement_timestamp() - interval '1 minute');
  RETURN FOUND;
END
$reserve$;

-- Render calls this without consuming an attempt, including before bootstrap.
CREATE OR REPLACE FUNCTION public.admin_login_limiter_v1_ready()
RETURNS boolean LANGUAGE sql STABLE
SET search_path = pg_catalog AS $ready$
  SELECT has_function_privilege(current_user, 'public.reserve_admin_login_attempt()', 'EXECUTE')
    AND has_column_privilege(current_user, 'luckyseva_private.admin_credential', 'singleton', 'SELECT')
    AND has_column_privilege(current_user, 'luckyseva_private.admin_credential', 'attempt_window', 'SELECT')
    AND has_column_privilege(current_user, 'luckyseva_private.admin_credential', 'attempt_window', 'UPDATE')
    AND has_column_privilege(current_user, 'luckyseva_private.admin_credential', 'login_attempts', 'SELECT')
    AND has_column_privilege(current_user, 'luckyseva_private.admin_credential', 'login_attempts', 'UPDATE');
$ready$;

REVOKE ALL ON FUNCTION public.reserve_admin_login_attempt(), public.admin_login_limiter_v1_ready()
FROM PUBLIC, anon, authenticated;
DO $grant$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.reserve_admin_login_attempt(), public.admin_login_limiter_v1_ready() TO service_role;
  END IF;
END
$grant$;
