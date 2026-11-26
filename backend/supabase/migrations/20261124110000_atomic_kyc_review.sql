CREATE OR REPLACE FUNCTION public.review_provider_kyc(p_professional_id uuid, p_decision text, p_note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  reviewed public.professionals%ROWTYPE;
BEGIN
  IF p_professional_id IS NULL THEN RETURN 'false'::jsonb; END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid KYC decision';
  END IF;
  UPDATE public.professionals
     SET kyc_status = p_decision, kyc_review_note = p_note, kyc_reviewed_at = now()
   WHERE id = p_professional_id RETURNING * INTO reviewed;
  IF NOT FOUND THEN RETURN 'false'::jsonb; END IF;
  INSERT INTO public.audit_logs(action, detail)
    VALUES ('provider_kyc', p_decision || ' KYC for ' || reviewed.name);
  RETURN to_jsonb(reviewed);
END;
$$;

REVOKE ALL ON FUNCTION public.review_provider_kyc(uuid,text,text) FROM PUBLIC, anon, authenticated;
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.review_provider_kyc(uuid,text,text) TO service_role;
  END IF;
END $$;
