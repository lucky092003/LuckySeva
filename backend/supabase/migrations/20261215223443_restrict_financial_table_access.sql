BEGIN;

-- Financial records are accessed through the FastAPI service role.
REVOKE ALL PRIVILEGES ON TABLE public.payments, public.refunds, public.payouts
  FROM PUBLIC, anon, authenticated;

DO $migration$
DECLARE
  table_name text;
  operation text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['payments', 'refunds', 'payouts'] LOOP
    FOREACH operation IN ARRAY ARRAY['select', 'insert', 'update', 'delete'] LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
        'anon_' || operation || '_' || table_name, table_name);
    END LOOP;
  END LOOP;
END;
$migration$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.payments, public.refunds, public.payouts
  TO service_role;

COMMIT;
