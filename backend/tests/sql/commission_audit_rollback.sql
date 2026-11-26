BEGIN;
DO $$
DECLARE failed_constraint text;
BEGIN
  PERFORM public.set_admin_commission('2.5');
  ASSERT (SELECT value = '2.5' FROM public.admin_settings WHERE key = 'admin_commission_pct');
  ASSERT EXISTS (SELECT FROM public.audit_logs WHERE action = 'setting_update' AND detail = 'admin_commission_pct set to 2.5');
  ALTER TABLE public.audit_logs ADD CONSTRAINT reject_test_commission CHECK (action <> 'setting_update') NOT VALID;
  BEGIN
    PERFORM public.set_admin_commission('25');
    RAISE EXCEPTION 'Expected audit failure';
  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS failed_constraint = CONSTRAINT_NAME;
    ASSERT failed_constraint = 'reject_test_commission';
  END;
  ASSERT (SELECT value = '2.5' FROM public.admin_settings WHERE key = 'admin_commission_pct');
END $$;
ROLLBACK;
