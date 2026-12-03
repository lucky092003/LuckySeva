BEGIN;
DO $test$
DECLARE
  partner uuid;
  result jsonb;
BEGIN
  INSERT INTO public.professionals (name, category_slug)
    VALUES ('QA payout partner', 'plumber') RETURNING id INTO partner;
  INSERT INTO public.bookings (customer_name, customer_phone, customer_address, service_name,
    professional_id, professional_name, scheduled_date, scheduled_time, status, total_amount,
    provider_earnings, payment_method, payment_status)
  VALUES ('QA customer', '9000000100', 'QA address', 'QA service', partner,
    'QA payout partner', current_date + 1, '10:00 AM', 'completed', 800, 600, 'upi', 'paid');

  result := public.reserve_provider_payout(partner, 400, ARRAY['upi']);
  IF result->'payout'->>'status' IS DISTINCT FROM 'requested' THEN
    RAISE EXCEPTION 'Eligible balance was not reserved';
  END IF;

  result := public.reserve_provider_payout(partner, 250, ARRAY['upi']);
  IF (result->>'available')::numeric IS DISTINCT FROM 200 OR
     (SELECT count(*) FROM public.payouts WHERE professional_id = partner) <> 1 THEN
    RAISE EXCEPTION 'An existing reservation did not reduce available funds';
  END IF;
END;
$test$;
ROLLBACK;
