BEGIN;
DO $test$
DECLARE
  booking uuid;
  first_claim uuid := gen_random_uuid();
  retry_claim uuid := gen_random_uuid();
  result jsonb;
BEGIN
  INSERT INTO public.bookings (customer_name, customer_phone, customer_address, service_name,
    professional_name, scheduled_date, scheduled_time, status, total_amount, payment_method, payment_status)
  VALUES ('QA customer', '9000000100', 'QA address', 'QA service',
    'Auto-assign', current_date + 1, '10:00 AM', 'confirmed', 698, 'upi', 'pending')
  RETURNING id INTO booking;

  result := public.ensure_razorpay_checkout_order(booking, '9000000100', first_claim, 'upi', 698, NULL);
  IF result->>'state' IS DISTINCT FROM 'claimed' THEN
    RAISE EXCEPTION 'first attempt did not claim checkout';
  END IF;

  result := public.ensure_razorpay_checkout_order(booking, '9000000100', retry_claim, 'upi', 698, NULL);
  IF result->>'state' IS DISTINCT FROM 'in_progress' THEN
    RAISE EXCEPTION 'overlapping retry acquired the same booking';
  END IF;

  UPDATE public.bookings SET online_order_claimed_at = now() - interval '2 minutes' WHERE id = booking;
  result := public.ensure_razorpay_checkout_order(booking, '9000000100', retry_claim, 'upi', 698, NULL);
  IF result->>'state' IS DISTINCT FROM 'claimed' THEN
    RAISE EXCEPTION 'abandoned claim could not be retried';
  END IF;

  result := public.ensure_razorpay_checkout_order(booking, '9000000100', first_claim, 'upi', 698, 'order_old');
  IF result->>'state' IS DISTINCT FROM 'in_progress' THEN
    RAISE EXCEPTION 'superseded claim published an order';
  END IF;

  result := public.ensure_razorpay_checkout_order(booking, '9000000100', retry_claim, 'upi', 698, 'order_current');
  IF result->>'order_id' IS DISTINCT FROM 'order_current' THEN
    RAISE EXCEPTION 'current claim did not publish the order';
  END IF;

  result := public.ensure_razorpay_checkout_order(booking, '9000000100', first_claim, 'card', 698, NULL);
  IF result->>'order_id' IS DISTINCT FROM 'order_current' THEN
    RAISE EXCEPTION 'sequential retry did not reuse the current order';
  END IF;

  IF (SELECT count(*) FROM public.payments WHERE booking_id = booking) <> 1 THEN
    RAISE EXCEPTION 'more than one order was persisted';
  END IF;
  IF public.select_booking_cash(booking, '9000000100') IS NOT NULL THEN
    RAISE EXCEPTION 'published order allowed cash';
  END IF;
  DELETE FROM public.payments WHERE booking_id = booking;
  UPDATE public.bookings SET online_order_claimed_at = now() WHERE id = booking;
  IF public.select_booking_cash(booking, '9000000100') IS NOT NULL THEN
    RAISE EXCEPTION 'live checkout claim allowed cash';
  END IF;
  UPDATE public.bookings SET online_order_claimed_at = now() - interval '2 minutes' WHERE id = booking;
  result := public.select_booking_cash(booking, '9000000100');
  IF result->>'payment_status' IS DISTINCT FROM 'cash' THEN
    RAISE EXCEPTION 'abandoned checkout blocked cash';
  END IF;
  result := public.ensure_razorpay_checkout_order(booking, '9000000100', retry_claim, 'upi', 698, 'late_order');
  IF result->>'state' IS DISTINCT FROM 'unavailable' THEN
    RAISE EXCEPTION 'late publisher reopened cash booking';
  END IF;
END;
$test$;
ROLLBACK;
