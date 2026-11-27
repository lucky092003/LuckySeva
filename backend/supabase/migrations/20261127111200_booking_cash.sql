CREATE OR REPLACE FUNCTION public.collect_booking_cash(p_booking_id uuid, p_professional_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $cash$
DECLARE
  job public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO job FROM public.bookings
  WHERE id = p_booking_id AND professional_id = p_professional_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  IF job.status <> 'completed' OR job.payment_method <> 'cash' THEN
    RETURN jsonb_build_object('cash_unavailable', true);
  END IF;
  IF job.payment_status = 'paid' THEN
    RETURN to_jsonb(job);
  END IF;
  IF job.payment_status IS DISTINCT FROM 'cash' THEN
    RETURN jsonb_build_object('cash_unavailable', true);
  END IF;

  INSERT INTO public.payments (booking_id, customer_phone, provider, method, amount, status, gateway, captured_at)
  VALUES (job.id, job.customer_phone, 'cash', 'cash', job.total_amount, 'paid', 'cash', now());

  UPDATE public.bookings SET payment_status = 'paid', settled_amount = total_amount
  WHERE id = job.id RETURNING * INTO job;

  INSERT INTO public.notifications (customer_phone, type, title, message, booking_id)
  VALUES (job.customer_phone, 'payment', 'Cash payment recorded',
          'Your professional recorded the cash payment for this booking.', job.id);

  RETURN to_jsonb(job);
END;
$cash$;


REVOKE ALL ON FUNCTION public.collect_booking_cash(uuid, uuid) FROM PUBLIC, anon, authenticated;
DO $grant$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.collect_booking_cash(uuid, uuid) TO service_role;
  END IF;
END;
$grant$;
