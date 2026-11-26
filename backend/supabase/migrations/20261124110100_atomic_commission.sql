CREATE OR REPLACE FUNCTION public.set_admin_commission(p_value text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  saved public.admin_settings%ROWTYPE;
BEGIN
  IF p_value IS NULL THEN RETURN 'false'::jsonb; END IF;
  IF p_value::numeric NOT BETWEEN 0 AND 50 THEN
    RAISE EXCEPTION 'Commission must be between 0 and 50';
  END IF;
  INSERT INTO public.admin_settings(key, value) VALUES ('admin_commission_pct', p_value)
    ON CONFLICT (key) DO UPDATE SET value = excluded.value RETURNING * INTO saved;
  INSERT INTO public.audit_logs(action, detail) VALUES ('setting_update', 'admin_commission_pct set to ' || saved.value);
  RETURN to_jsonb(saved);
END;
$$;

REVOKE ALL ON FUNCTION public.set_admin_commission(text) FROM PUBLIC, anon, authenticated;
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.set_admin_commission(text) TO service_role;
  END IF;
END $$;
