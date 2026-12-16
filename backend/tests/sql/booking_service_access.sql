BEGIN;

DO $test$
DECLARE
  protected_table regclass;
  client_role text;
  permission text;
BEGIN
  FOREACH protected_table IN ARRAY ARRAY[
    'public.bookings'::regclass, 'public.booking_declines'::regclass, 'public.provider_tracking'::regclass
  ] LOOP
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = protected_table) THEN
      RAISE EXCEPTION 'RLS disabled on %', protected_table;
    END IF;
    FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      FOREACH permission IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
        IF has_table_privilege(client_role, protected_table, permission) THEN
          RAISE EXCEPTION '% still has % access to %', client_role, permission, protected_table;
        END IF;
      END LOOP;
      IF has_any_column_privilege(client_role, protected_table, 'SELECT, INSERT, UPDATE, REFERENCES') THEN
        RAISE EXCEPTION '% still has column access to %', client_role, protected_table;
      END IF;
    END LOOP;
    IF EXISTS (
      SELECT 1 FROM pg_policy WHERE polrelid = protected_table
      AND polroles && ARRAY[0::oid, 'anon'::regrole::oid, 'authenticated'::regrole::oid]
    ) THEN
      RAISE EXCEPTION 'A client policy remains on %', protected_table;
    END IF;
  END LOOP;
END;
$test$;

-- Create the prerequisite professional as the fixture owner.
INSERT INTO public.professionals (id, name, category_slug)
VALUES ('00000000-0000-4000-8000-000000000161', 'Synthetic partner', 'other');

SET LOCAL ROLE service_role;

DO $test$
DECLARE
  provider_id constant uuid := '00000000-0000-4000-8000-000000000161';
  fixture_booking_id uuid;
BEGIN
  INSERT INTO public.bookings (
    customer_name, customer_phone, customer_address, service_name, professional_id,
    professional_name, scheduled_date, scheduled_time, status
  ) VALUES (
    'Synthetic customer', 'qa-booking-access', 'Fixture address', 'Fixture service', provider_id,
    'Synthetic partner', CURRENT_DATE, '10:00', 'on_the_way'
  ) RETURNING id INTO fixture_booking_id;

  INSERT INTO public.booking_declines (booking_id, professional_id) VALUES (fixture_booking_id, provider_id);

  INSERT INTO public.provider_tracking (booking_id, professional_id, customer_phone, latitude, longitude)
  VALUES (fixture_booking_id, provider_id, 'qa-booking-access', 28, 77)
  ON CONFLICT ON CONSTRAINT provider_tracking_pkey DO UPDATE SET latitude = EXCLUDED.latitude;

  UPDATE public.provider_tracking AS tracking SET latitude = 29 WHERE tracking.booking_id = fixture_booking_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service role could not update tracking';
  END IF;

  UPDATE public.bookings SET status = 'started' WHERE id = fixture_booking_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service role could not update booking status';
  END IF;

  DELETE FROM public.provider_tracking AS tracking WHERE tracking.booking_id = fixture_booking_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service role could not remove tracking';
  END IF;

  DELETE FROM public.booking_declines AS decline WHERE decline.booking_id = fixture_booking_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service role could not remove booking decline';
  END IF;
END;
$test$;

ROLLBACK;
