ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS online_order_claim uuid,
  ADD COLUMN IF NOT EXISTS online_order_claimed_at timestamptz;

-- Serialize order assignment on the booking. Only publish an order ID if its
-- creator still owns the claim. An abandoned gateway order was never sent to
-- checkout and therefore cannot be paid through the app.
CREATE OR REPLACE FUNCTION public.ensure_razorpay_checkout_order(
  p_booking_id uuid, p_customer_phone text, p_claim uuid, p_method text,
  p_amount numeric, p_order_id text
) RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $order$
DECLARE
  job public.bookings%ROWTYPE;
  existing public.payments%ROWTYPE;
  existing_count integer;
BEGIN
  SELECT * INTO job FROM public.bookings
  WHERE id = p_booking_id AND customer_phone = p_customer_phone FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  IF job.status = 'cancelled' OR job.payment_status IS DISTINCT FROM 'pending'
     OR job.total_amount IS DISTINCT FROM p_amount THEN
    RETURN jsonb_build_object('state', 'unavailable');
  END IF;

  SELECT count(*) INTO existing_count FROM public.payments
  WHERE booking_id = job.id AND gateway = 'razorpay' AND gateway_order_id IS NOT NULL;
  IF existing_count > 1 THEN
    RETURN jsonb_build_object('state', 'needs_reconciliation');
  END IF;
  IF existing_count = 1 THEN
    SELECT * INTO existing FROM public.payments
    WHERE booking_id = job.id AND gateway = 'razorpay' AND gateway_order_id IS NOT NULL;
    IF existing.status NOT IN ('created', 'failed') OR existing.amount IS DISTINCT FROM p_amount THEN
      RETURN jsonb_build_object('state', 'unavailable');
    END IF;
    RETURN jsonb_build_object('state', 'ready', 'payment_id', existing.id,
                              'order_id', existing.gateway_order_id);
  END IF;

  IF p_order_id IS NULL THEN
    IF job.online_order_claimed_at > now() - interval '60 seconds' THEN
      RETURN jsonb_build_object('state', 'in_progress');
    END IF;
    UPDATE public.bookings
    SET online_order_claim = p_claim, online_order_claimed_at = now()
    WHERE id = job.id;
    RETURN jsonb_build_object('state', 'claimed');
  END IF;

  IF job.online_order_claim IS DISTINCT FROM p_claim THEN
    RETURN jsonb_build_object('state', 'in_progress');
  END IF;
  INSERT INTO public.payments (booking_id, customer_phone, provider, method, amount, status, gateway, gateway_order_id)
  VALUES (job.id, job.customer_phone, 'razorpay', p_method, p_amount, 'created', 'razorpay', p_order_id)
  RETURNING * INTO existing;
  RETURN jsonb_build_object('state', 'ready', 'payment_id', existing.id,
                            'order_id', existing.gateway_order_id);
END;
$order$;

REVOKE ALL ON FUNCTION public.ensure_razorpay_checkout_order(uuid, text, uuid, text, numeric, text)
  FROM PUBLIC, anon, authenticated;
DO $grant$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.ensure_razorpay_checkout_order(uuid, text, uuid, text, numeric, text)
      TO service_role;
  END IF;
END;
$grant$;

CREATE OR REPLACE FUNCTION public.select_booking_cash(p_booking_id uuid, p_customer_phone text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $cash$
DECLARE
  job public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO job FROM public.bookings WHERE id = p_booking_id
    AND customer_phone = p_customer_phone FOR UPDATE;
  IF NOT FOUND OR job.status IN ('cancelled','completed') THEN RETURN NULL; END IF;
  IF job.payment_status = 'cash' THEN RETURN to_jsonb(job); END IF;
  IF job.payment_status IS DISTINCT FROM 'pending'
     OR job.online_order_claimed_at > now() - interval '60 seconds'
     OR EXISTS (SELECT 1 FROM public.payments WHERE booking_id = job.id)
  THEN RETURN NULL; END IF;
  UPDATE public.bookings SET payment_method = 'cash', payment_status = 'cash',
    online_order_claim = NULL, online_order_claimed_at = NULL
    WHERE id = job.id RETURNING * INTO job;
  RETURN to_jsonb(job);
END;
$cash$;
REVOKE ALL ON FUNCTION public.select_booking_cash(uuid,text) FROM PUBLIC, anon, authenticated;
DO $grant$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.select_booking_cash(uuid,text) TO service_role;
  END IF;
END;
$grant$;
