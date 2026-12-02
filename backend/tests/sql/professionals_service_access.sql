BEGIN;
DO $test$
DECLARE
  client_role text;
  permission text;
BEGIN
  FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH permission IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
      IF has_table_privilege(client_role, 'public.professionals', permission) THEN
        RAISE EXCEPTION 'Provider table still grants % to %', permission, client_role;
      END IF;
    END LOOP;
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'professionals'
      AND roles && ARRAY['anon', 'authenticated', 'public']::name[]
  ) THEN
    RAISE EXCEPTION 'A provider-table policy still targets public clients';
  END IF;
END;
$test$;
ROLLBACK;
