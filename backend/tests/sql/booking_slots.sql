BEGIN;
DO $test$
DECLARE
  partner uuid;
  job uuid;
  invitation uuid;
  busy uuid;
BEGIN
  IF NOT public.booking_slot_guard_ready() THEN
    RAISE EXCEPTION 'missing provider slot index';
  END IF;
  INSERT INTO public.professionals (name, category_slug)
    VALUES ('Slot test', 'plumber') RETURNING id INTO partner;
  INSERT INTO public.bookings (customer_name, customer_phone, customer_address, service_name,
    professional_id, professional_name, scheduled_date, scheduled_time, status)
    VALUES ('QA', '9000000100', 'QA', 'QA', partner, 'Slot test', current_date + 1, '10:00 AM', 'assigned')
    RETURNING id INTO job;
  INSERT INTO public.bookings (customer_name, customer_phone, customer_address, service_name,
    professional_id, professional_name, scheduled_date, scheduled_time, status)
    VALUES ('QA', '9000000100', 'QA', 'QA', partner, 'Slot test', current_date + 1, '10:00', 'confirmed')
    RETURNING id INTO invitation;
  BEGIN
    UPDATE public.bookings SET status = 'assigned' WHERE id = invitation;
    RAISE EXCEPTION 'accepted conflicting invitation';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    UPDATE public.bookings SET scheduled_time = U&'1\0660:00', status = 'assigned' WHERE id = invitation;
    RAISE EXCEPTION 'accepted invalid slot key';
  EXCEPTION WHEN check_violation THEN
    IF SQLERRM NOT LIKE '%bookings_active_slot_valid%' THEN RAISE; END IF;
  END;
  UPDATE public.bookings SET scheduled_time = '10:00 PM', status = 'assigned' WHERE id = invitation;
  BEGIN
    UPDATE public.bookings SET scheduled_time = '10:00' WHERE id = invitation;
    RAISE EXCEPTION 'rescheduled into occupied slot';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  IF public.booking_slot_minute('12:00 AM') IS DISTINCT FROM 0
     OR public.booking_slot_minute('12:00 pm') IS DISTINCT FROM 720 THEN
    RAISE EXCEPTION 'incorrect midnight/noon';
  END IF;
  FOREACH busy IN ARRAY ARRAY[job, invitation] LOOP
    PERFORM public.transition_provider_booking(busy, partner, 'on_the_way');
    IF busy = invitation THEN
      PERFORM public.transition_provider_booking(busy, partner, 'started');
    END IF;
    IF public.decline_provider_booking(busy, partner, now())
       OR EXISTS (SELECT 1 FROM public.booking_declines WHERE booking_id = busy)
       OR NOT EXISTS (SELECT 1 FROM public.bookings WHERE id = busy AND professional_id = partner
                      AND status IN ('on_the_way', 'started')) THEN
      RAISE EXCEPTION 'decline changed active job';
    END IF;
  END LOOP;
  UPDATE public.bookings SET status = 'cancelled' WHERE id = job;
  INSERT INTO public.bookings (customer_name, customer_phone, customer_address, service_name,
    professional_id, professional_name, scheduled_date, scheduled_time, status)
    VALUES ('QA', '9000000100', 'QA', 'QA', partner, 'Slot test', current_date + 1, '10:00', 'assigned')
    RETURNING id INTO job;
  IF NOT public.decline_provider_booking(job, partner, now()) THEN
    RAISE EXCEPTION 'assigned job cannot be released';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.bookings WHERE id = job AND status = 'confirmed' AND professional_id IS NULL) THEN
    RAISE EXCEPTION 'assigned job was not released';
  END IF;
END;
$test$;
ROLLBACK;
