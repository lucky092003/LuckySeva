BEGIN;
DO $$
DECLARE
  pro uuid;
  snapshot public.professionals%ROWTYPE;
  failed_constraint text;
BEGIN
  INSERT INTO public.professionals(name, category_slug) VALUES ('KYC regression fixture', 'other')
    RETURNING id INTO pro;
  PERFORM public.review_provider_kyc(pro, 'approved', 'initial review');
  SELECT * INTO STRICT snapshot FROM public.professionals WHERE id = pro;
  ASSERT snapshot.kyc_status = 'approved';
  ASSERT EXISTS (SELECT FROM public.audit_logs WHERE action = 'provider_kyc' AND detail = 'approved KYC for KYC regression fixture');
  ALTER TABLE public.audit_logs ADD CONSTRAINT reject_test_kyc CHECK (action <> 'provider_kyc') NOT VALID;
  BEGIN
    PERFORM public.review_provider_kyc(pro, 'rejected', 'second review');
    RAISE EXCEPTION 'Expected audit failure';
  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS failed_constraint = CONSTRAINT_NAME;
    ASSERT failed_constraint = 'reject_test_kyc';
  END;
  ASSERT (SELECT kyc_status = snapshot.kyc_status AND kyc_review_note = snapshot.kyc_review_note
    AND kyc_reviewed_at = snapshot.kyc_reviewed_at FROM public.professionals WHERE id = pro);
END $$;
ROLLBACK;
