BEGIN;

DO $test$
DECLARE
  protected_table regclass;
  client_role text;
  permission text;
BEGIN
  FOREACH protected_table IN ARRAY ARRAY[
    'public.support_tickets'::regclass, 'public.notifications'::regclass,
    'public.device_tokens'::regclass, 'public.push_outbox'::regclass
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

SET LOCAL ROLE service_role;

INSERT INTO public.support_tickets (customer_phone, message) VALUES ('qa-communications', 'Synthetic ticket');
INSERT INTO public.notifications (customer_phone, title) VALUES ('qa-communications', 'Synthetic notification');
INSERT INTO public.device_tokens (owner_id, token) VALUES ('qa-communications', 'synthetic-test-token');
INSERT INTO public.push_outbox (owner_id, title) VALUES ('qa-communications', 'Synthetic push');

UPDATE public.support_tickets SET message = 'Updated fixture ticket' WHERE customer_phone = 'qa-communications';
UPDATE public.notifications SET read = true WHERE customer_phone = 'qa-communications';
UPDATE public.device_tokens SET platform = 'android' WHERE owner_id = 'qa-communications';
UPDATE public.push_outbox SET status = 'sent' WHERE owner_id = 'qa-communications';

DO $test$
BEGIN
  IF (SELECT message FROM public.support_tickets WHERE customer_phone = 'qa-communications') IS DISTINCT FROM 'Updated fixture ticket'
     OR (SELECT read FROM public.notifications WHERE customer_phone = 'qa-communications') IS DISTINCT FROM true
     OR (SELECT platform FROM public.device_tokens WHERE owner_id = 'qa-communications') IS DISTINCT FROM 'android'
     OR (SELECT status FROM public.push_outbox WHERE owner_id = 'qa-communications') IS DISTINCT FROM 'sent' THEN
    RAISE EXCEPTION 'Service role could not update communications records';
  END IF;
END;
$test$;

DELETE FROM public.device_tokens WHERE owner_id = 'qa-communications';

ROLLBACK;
