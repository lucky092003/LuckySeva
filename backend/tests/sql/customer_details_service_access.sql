BEGIN;

DO $test$
DECLARE
  protected_table regclass;
  client_role text;
  permission text;
BEGIN
  FOREACH protected_table IN ARRAY ARRAY['public.profiles'::regclass, 'public.addresses'::regclass] LOOP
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

SET LOCAL ROLE service_role;

DO $test$
DECLARE
  account_phone constant text := 'qa-customer-details';
  address_id uuid;
BEGIN
  INSERT INTO public.profiles (phone, name) VALUES (account_phone, 'Fixture');
  INSERT INTO public.addresses (customer_phone, full_address) VALUES (account_phone, 'Fixture address')
    RETURNING id INTO address_id;
  UPDATE public.profiles SET name = 'Updated fixture' WHERE phone = account_phone;
  UPDATE public.addresses SET label = 'Work' WHERE id = address_id;
  IF (SELECT name FROM public.profiles WHERE phone = account_phone) IS DISTINCT FROM 'Updated fixture'
     OR (SELECT label FROM public.addresses WHERE id = address_id) IS DISTINCT FROM 'Work' THEN
    RAISE EXCEPTION 'Service role could not save customer details';
  END IF;
  DELETE FROM public.addresses WHERE id = address_id;
  DELETE FROM public.profiles WHERE phone = account_phone;
END;
$test$;

ROLLBACK;
