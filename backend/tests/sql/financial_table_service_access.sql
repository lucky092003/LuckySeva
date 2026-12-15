BEGIN;

DO $test$
DECLARE
  financial_table regclass;
  client_role text;
  permission text;
BEGIN
  FOREACH financial_table IN ARRAY ARRAY[
    'public.payments'::regclass, 'public.refunds'::regclass, 'public.payouts'::regclass
  ] LOOP
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = financial_table) THEN
      RAISE EXCEPTION 'RLS disabled on %', financial_table;
    END IF;

    FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      FOREACH permission IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
        IF has_table_privilege(client_role, financial_table, permission) THEN
          RAISE EXCEPTION '% still has % access to %', client_role, permission, financial_table;
        END IF;
      END LOOP;
    END LOOP;

    FOREACH permission IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
      IF NOT has_table_privilege('service_role', financial_table, permission) THEN
        RAISE EXCEPTION 'Backend lost % access to %', permission, financial_table;
      END IF;
    END LOOP;

    IF EXISTS (
      SELECT 1 FROM pg_policy
      WHERE polrelid = financial_table
        AND polroles && ARRAY[0::oid, 'anon'::regrole::oid, 'authenticated'::regrole::oid]
    ) THEN
      RAISE EXCEPTION 'A client policy remains on %', financial_table;
    END IF;
  END LOOP;
END;
$test$;

SET LOCAL ROLE service_role;
SELECT id FROM public.payments WHERE false;
SELECT id FROM public.refunds WHERE false;
SELECT id FROM public.payouts WHERE false;

ROLLBACK;
