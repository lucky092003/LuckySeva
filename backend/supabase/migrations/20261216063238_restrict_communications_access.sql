BEGIN;

-- The FastAPI service owns customer support and notification delivery.
REVOKE ALL PRIVILEGES ON TABLE
  public.support_tickets, public.notifications, public.device_tokens, public.push_outbox
  FROM PUBLIC, anon, authenticated;

DO $migration$
DECLARE
  table_name text;
  operation text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['support_tickets', 'notifications', 'device_tokens', 'push_outbox'] LOOP
    FOREACH operation IN ARRAY ARRAY['select', 'insert', 'update', 'delete'] LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
        'anon_' || operation || '_' || table_name, table_name);
    END LOOP;
  END LOOP;
END;
$migration$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.support_tickets, public.notifications, public.device_tokens, public.push_outbox
  TO service_role;

COMMIT;
