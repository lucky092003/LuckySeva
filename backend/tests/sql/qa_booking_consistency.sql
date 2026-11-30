BEGIN;
DO $test$
DECLARE
  partner uuid;
  booking uuid;
  checkout uuid := gen_random_uuid();
  result jsonb;
BEGIN
  INSERT INTO public.professionals (name, category_slug)
  VALUES ('QA booking partner', 'plumber') RETURNING id INTO partner;
  INSERT INTO public.bookings (customer_name, customer_phone, customer_address, service_name,
    professional_id, professional_name, scheduled_date, scheduled_time, status, total_amount,
    payment_method, payment_status, request_id)
  VALUES ('QA booking customer', '9000000100', 'QA address', 'QA service', partner,
    'QA booking partner', current_date + 1, '10:00 AM', 'assigned', 698, 'cash', 'cash', checkout)
  RETURNING id INTO booking;

  BEGIN
    INSERT INTO public.bookings (customer_name, customer_phone, customer_address, service_name,
      professional_name, scheduled_date, scheduled_time, request_id)
    VALUES ('QA booking customer', '9000000100', 'QA address', 'QA service',
      'Auto-assign', current_date + 1, '10:00 AM', checkout);
    RAISE EXCEPTION 'duplicate checkout was persisted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  result := public.transition_provider_booking(booking, partner, 'completed');
  IF result->>'invalid_transition' IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'job skipped required stages';
  END IF;
  IF public.submit_booking_review(booking, '9000000100', 5, 'too early') IS NOT NULL THEN
    RAISE EXCEPTION 'review accepted before completion';
  END IF;
  IF (public.collect_booking_cash(booking, partner))->>'cash_unavailable' IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'cash collected before completion';
  END IF;

  PERFORM public.transition_provider_booking(booking, partner, 'on_the_way');
  INSERT INTO public.provider_tracking (booking_id, professional_id, customer_phone, latitude, longitude)
  VALUES (booking, partner, '9000000100', 28.63, 77.22);
  PERFORM public.transition_provider_booking(booking, partner, 'started');
  -- A GPS write arriving after the status change must also be discarded.
  INSERT INTO public.provider_tracking (booking_id, professional_id, customer_phone, latitude, longitude)
  VALUES (booking, partner, '9000000100', 28.63, 77.22);
  IF EXISTS (SELECT 1 FROM public.provider_tracking WHERE booking_id = booking) THEN
    RAISE EXCEPTION 'position survived arrival';
  END IF;

  PERFORM public.transition_provider_booking(booking, partner, 'completed');
  PERFORM public.transition_provider_booking(booking, partner, 'completed');
  IF (SELECT completed_jobs FROM public.professionals WHERE id = partner) <> 1 OR
     (SELECT count(*) FROM public.notifications WHERE booking_id = booking AND type = 'review') <> 1 THEN
    RAISE EXCEPTION 'completion side effects were duplicated';
  END IF;

  result := public.submit_booking_review(booking, '9000000100', 5, 'Good');
  IF result->>'rating' IS DISTINCT FROM '5' THEN
    RAISE EXCEPTION 'completed booking could not be rated';
  END IF;
  result := public.submit_booking_review(booking, '9000000100', 1, 'Retry');
  IF result->>'already_reviewed' IS DISTINCT FROM 'true' OR
     (SELECT count(*) FROM public.reviews WHERE booking_id = booking) <> 1 OR
     (SELECT reviews_count FROM public.professionals WHERE id = partner) <> 1 THEN
    RAISE EXCEPTION 'review retry changed the rating';
  END IF;

  result := public.collect_booking_cash(booking, partner);
  IF result->>'payment_status' IS DISTINCT FROM 'paid' THEN
    RAISE EXCEPTION 'cash collection did not settle booking';
  END IF;
  PERFORM public.collect_booking_cash(booking, partner);
  IF (SELECT count(*) FROM public.payments WHERE booking_id = booking AND method = 'cash') <> 1
     OR (SELECT count(*) FROM public.notifications WHERE booking_id = booking AND type = 'payment') <> 1 THEN
    RAISE EXCEPTION 'cash collection side effects were duplicated';
  END IF;
END;
$test$;
ROLLBACK;
