-- Both writers acquire the same booking-row lock before publishing the selected method.
CREATE OR REPLACE FUNCTION public.select_booking_cash(p_booking_id uuid, p_customer_phone text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE b public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO b FROM public.bookings WHERE id=p_booking_id AND customer_phone=p_customer_phone FOR UPDATE;
  IF NOT FOUND OR b.status IN ('cancelled','completed') THEN RETURN NULL; END IF;
  IF b.payment_status='cash' THEN RETURN to_jsonb(b); END IF;
  IF b.payment_status IS DISTINCT FROM 'pending' OR EXISTS (
    SELECT 1 FROM public.payments WHERE booking_id=b.id
  ) THEN RETURN NULL; END IF;
  UPDATE public.bookings SET payment_method='cash',payment_status='cash' WHERE id=b.id RETURNING * INTO b;
  RETURN to_jsonb(b);
END;
$$;
REVOKE ALL ON FUNCTION public.select_booking_cash(uuid,text) FROM PUBLIC, anon, authenticated;
DO $grant$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
    GRANT EXECUTE ON FUNCTION public.select_booking_cash(uuid,text) TO service_role;
  END IF;
END; $grant$;

CREATE OR REPLACE FUNCTION public.guard_checkout_order_insert()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.gateway='razorpay' AND NEW.gateway_order_id IS NOT NULL AND NEW.status='created' THEN
    PERFORM 1 FROM public.bookings WHERE id=NEW.booking_id AND status <> 'cancelled'
      AND payment_status='pending' FOR UPDATE;
    IF NOT FOUND THEN RETURN NULL; END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_checkout_order_insert ON public.payments;
CREATE TRIGGER guard_checkout_order_insert BEFORE INSERT ON public.payments
FOR EACH ROW EXECUTE FUNCTION public.guard_checkout_order_insert();
