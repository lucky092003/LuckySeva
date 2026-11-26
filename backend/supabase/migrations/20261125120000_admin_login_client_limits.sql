CREATE TABLE IF NOT EXISTS luckyseva_private.admin_login_attempts (
  client cidr PRIMARY KEY,
  attempt_window timestamptz NOT NULL,
  attempts integer NOT NULL
);

CREATE INDEX IF NOT EXISTS admin_login_attempts_window_idx
  ON luckyseva_private.admin_login_attempts (attempt_window);

REVOKE ALL ON luckyseva_private.admin_login_attempts FROM PUBLIC, anon, authenticated;

-- The per-network allowance survives requests and is shared by API workers.
-- Transaction locks cap concurrent password hashing without a global lockout window.
CREATE OR REPLACE FUNCTION public.verify_admin_login(p_client cidr, p_password text)
RETURNS text LANGUAGE plpgsql
SET search_path = pg_catalog AS $verify$
DECLARE
  current_timepoint timestamptz := statement_timestamp();
  allowed integer;
  slot_acquired boolean := false;
BEGIN
  IF p_client IS NULL OR p_password IS NULL OR length(p_password) NOT BETWEEN 1 AND 1024 THEN
    RETURN 'invalid';
  END IF;

  FOR slot IN 1..4 LOOP
    IF pg_try_advisory_xact_lock(169522593, slot) THEN
      slot_acquired := true;
      EXIT;
    END IF;
  END LOOP;
  IF NOT slot_acquired THEN RETURN 'busy'; END IF;

  -- Remove a bounded batch so idle networks do not accumulate indefinitely.
  DELETE FROM luckyseva_private.admin_login_attempts
  WHERE client IN (
    SELECT client FROM luckyseva_private.admin_login_attempts
    WHERE attempt_window < current_timepoint - interval '1 day'
    ORDER BY attempt_window LIMIT 32 FOR UPDATE SKIP LOCKED
  );

  INSERT INTO luckyseva_private.admin_login_attempts AS budget (client, attempt_window, attempts)
    VALUES (p_client, current_timepoint, 1)
    ON CONFLICT (client) DO UPDATE
    SET attempts = CASE WHEN budget.attempt_window <= current_timepoint - interval '1 minute'
                        THEN 1 ELSE budget.attempts + 1 END,
        attempt_window = CASE WHEN budget.attempt_window <= current_timepoint - interval '1 minute'
                              THEN current_timepoint ELSE budget.attempt_window END
    WHERE budget.attempts < 10 OR budget.attempt_window <= current_timepoint - interval '1 minute'
    RETURNING attempts INTO allowed;
  IF allowed IS NULL THEN RETURN 'limited'; END IF;

  IF public.verify_admin_password(p_password) THEN RETURN 'verified'; END IF;
  RETURN 'invalid';
END
$verify$;

CREATE OR REPLACE FUNCTION public.admin_login_client_limits_ready()
RETURNS boolean LANGUAGE sql STABLE
SET search_path = pg_catalog AS $ready$
  SELECT has_function_privilege(current_user, 'public.verify_admin_login(cidr,text)', 'EXECUTE')
    AND has_table_privilege(current_user, 'luckyseva_private.admin_login_attempts', 'SELECT')
    AND has_table_privilege(current_user, 'luckyseva_private.admin_login_attempts', 'INSERT')
    AND has_table_privilege(current_user, 'luckyseva_private.admin_login_attempts', 'UPDATE')
    AND has_table_privilege(current_user, 'luckyseva_private.admin_login_attempts', 'DELETE');
$ready$;

REVOKE ALL ON FUNCTION public.verify_admin_login(cidr,text), public.admin_login_client_limits_ready()
FROM PUBLIC, anon, authenticated;
DO $grant$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON luckyseva_private.admin_login_attempts TO service_role;
    GRANT EXECUTE ON FUNCTION public.verify_admin_login(cidr,text), public.admin_login_client_limits_ready()
      TO service_role;
  END IF;
END
$grant$;
