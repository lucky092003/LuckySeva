CREATE OR REPLACE FUNCTION public.reserve_provider_payout(
  p_professional_id uuid, p_amount numeric, p_online_methods text[]
)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  available numeric;
  reservation public.payouts%ROWTYPE;
BEGIN
  IF p_professional_id IS NULL OR p_amount IS NULL OR p_amount <= 0 OR p_online_methods IS NULL THEN
    RETURN NULL;
  END IF;

  -- Serialize reservations for this provider before reading the ledger.
  PERFORM 1 FROM public.professionals WHERE id = p_professional_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;

  SELECT greatest(0, round(coalesce((
    SELECT sum(coalesce(b.provider_earnings, b.total_amount)::numeric)
    FROM public.bookings b
    WHERE b.professional_id = p_professional_id AND b.status = 'completed'
      AND b.payment_status = 'paid' AND b.payment_method = ANY(p_online_methods)
  ), 0) - coalesce((
    SELECT sum(p.amount::numeric) FROM public.payouts p
    WHERE p.professional_id = p_professional_id
      AND p.status IN ('requested', 'approved', 'completed')
  ), 0), 2)) INTO available;

  IF p_amount > available THEN
    RETURN jsonb_build_object('available', available);
  END IF;

  INSERT INTO public.payouts (professional_id, amount, status)
    VALUES (p_professional_id, p_amount, 'requested') RETURNING * INTO reservation;
  RETURN jsonb_build_object('payout', to_jsonb(reservation));
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_provider_payout(uuid,numeric,text[]) FROM PUBLIC, anon, authenticated;
DO $grant$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.reserve_provider_payout(uuid,numeric,text[]) TO service_role;
  END IF;
END; $grant$;
