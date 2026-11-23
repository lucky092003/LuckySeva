-- Service-role-only credential storage. Preserve customized passwords during cutover.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
-- Both tables are accessed exclusively through the authenticated FastAPI backend.
REVOKE ALL ON public.admin_settings, public.audit_logs FROM PUBLIC, anon, authenticated;
CREATE SCHEMA IF NOT EXISTS luckyseva_private;
REVOKE ALL ON SCHEMA luckyseva_private FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS luckyseva_private.admin_credential (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  password_hash text NOT NULL
);
REVOKE ALL ON luckyseva_private.admin_credential FROM PUBLIC, anon, authenticated;

-- pgcrypto may be installed in public (vanilla Postgres) or extensions (Supabase).
DO $migrate$
BEGIN
  PERFORM set_config('search_path', 'pg_catalog,extensions,public', true);
  INSERT INTO luckyseva_private.admin_credential (password_hash)
    SELECT crypt(encode(sha256(convert_to(value, 'UTF8')), 'hex'), gen_salt('bf', 12))
    FROM public.admin_settings
    WHERE key = 'admin_password' AND value <> '' AND value <> 'admin123'
    ON CONFLICT (singleton) DO NOTHING;
  DELETE FROM public.admin_settings WHERE key = 'admin_password';
  UPDATE public.audit_logs SET detail = 'Admin password changed'
    WHERE action = 'setting_update' AND starts_with(detail, 'admin_password set to ');
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'public.admin_settings'::regclass
                 AND conname = 'admin_settings_no_password') THEN
    ALTER TABLE public.admin_settings ADD CONSTRAINT admin_settings_no_password CHECK (key <> 'admin_password');
  END IF;
END
$migrate$;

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

CREATE OR REPLACE FUNCTION public.verify_admin_password(p_password text)
RETURNS boolean LANGUAGE sql STABLE
SET search_path = pg_catalog, extensions, public AS $verify$
  SELECT EXISTS (
    SELECT FROM luckyseva_private.admin_credential
    WHERE p_password IS NOT NULL AND password_hash = crypt(encode(sha256(convert_to(p_password, 'UTF8')), 'hex'), password_hash)
  );
$verify$;

CREATE OR REPLACE FUNCTION public.rotate_admin_password(p_current text, p_new text)
RETURNS boolean LANGUAGE plpgsql
SET search_path = pg_catalog, extensions, public AS $rotate$
DECLARE
  changed integer;
BEGIN
  IF p_new IS NULL OR length(p_new) < 12 OR length(p_new) > 1024 THEN
    RETURN false;
  END IF;
  IF p_current IS NULL THEN
    -- Bootstrap is available only to a service-role operator on an empty installation.
    INSERT INTO luckyseva_private.admin_credential (password_hash)
    VALUES (crypt(encode(sha256(convert_to(p_new, 'UTF8')), 'hex'), gen_salt('bf', 12)))
    ON CONFLICT (singleton) DO NOTHING;
  ELSE
    UPDATE luckyseva_private.admin_credential
    SET password_hash = crypt(encode(sha256(convert_to(p_new, 'UTF8')), 'hex'), gen_salt('bf', 12))
    WHERE password_hash = crypt(encode(sha256(convert_to(p_current, 'UTF8')), 'hex'), password_hash);
  END IF;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed = 1 THEN
    INSERT INTO public.audit_logs(action, detail) VALUES ('password_change', 'Admin password changed');
  END IF;
  RETURN changed = 1;
END
$rotate$;

REVOKE ALL ON FUNCTION public.reserve_admin_login_attempt(), public.verify_admin_password(text), public.rotate_admin_password(text,text)
FROM PUBLIC, anon, authenticated;
DO $grant$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT USAGE ON SCHEMA luckyseva_private TO service_role;
    GRANT SELECT, INSERT, UPDATE ON luckyseva_private.admin_credential TO service_role;
    GRANT EXECUTE ON FUNCTION public.reserve_admin_login_attempt(), public.verify_admin_password(text), public.rotate_admin_password(text,text) TO service_role;
  END IF;
END
$grant$;
