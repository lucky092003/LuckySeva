-- Match the API's 12-hour and 24-hour appointment labels without locale-dependent casts.
CREATE OR REPLACE FUNCTION public.booking_slot_minute(label text)
RETURNS integer LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SET search_path = ''
AS $slot$
  SELECT CASE
    WHEN parts[3] IS NULL AND parts[1]::int BETWEEN 0 AND 23
      THEN parts[1]::int * 60 + parts[2]::int
    WHEN parts[3] IS NOT NULL AND parts[1]::int BETWEEN 1 AND 12
      THEN (parts[1]::int % 12) * 60 + parts[2]::int
           + CASE WHEN upper(parts[3]) = 'PM' THEN 720 ELSE 0 END
    END
  FROM regexp_match(btrim(label), '^([0-9]{1,2}):([0-5]?[0-9])(?:[[:space:]]+([ap]m))?$', 'i') AS parts
$slot$;

-- Pending invitations do not reserve capacity. Concurrent accepts and moves
-- serialize on the same key. Existing conflicts must be resolved before rollout.
CREATE UNIQUE INDEX IF NOT EXISTS bookings_active_provider_slot
  ON public.bookings (professional_id, scheduled_date, public.booking_slot_minute(scheduled_time))
  WHERE professional_id IS NOT NULL AND status IN ('assigned', 'on_the_way', 'started');

-- Serialize declines per booking so recording the decline, updating the
-- count and releasing an assigned booking either all succeed or all roll back.
CREATE OR REPLACE FUNCTION public.decline_provider_booking(
  p_booking_id uuid,
  p_professional_id uuid,
  p_accept_deadline timestamptz
) RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $decline$
DECLARE
  current_booking public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO current_booking
  FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.booking_declines
    WHERE booking_id = p_booking_id AND professional_id = p_professional_id
  ) THEN
    RETURN true;
  END IF;

  -- Check the locked state before inserting a decline or changing the count.
  IF current_booking.status NOT IN ('confirmed', 'assigned')
     OR (current_booking.professional_id IS NOT NULL
         AND current_booking.professional_id IS DISTINCT FROM p_professional_id)
     OR (current_booking.professional_id IS NULL AND current_booking.status <> 'confirmed') THEN
    RETURN false;
  END IF;

  INSERT INTO public.booking_declines (booking_id, professional_id)
  VALUES (p_booking_id, p_professional_id);

  IF current_booking.professional_id IS DISTINCT FROM p_professional_id THEN
    UPDATE public.bookings
    SET decline_count = coalesce(decline_count, 0) + 1
    WHERE id = p_booking_id;
  ELSE
    UPDATE public.bookings SET
      professional_id = NULL,
      professional_name = 'Auto-assign',
      status = 'confirmed',
      accept_deadline = p_accept_deadline,
      accept_expired_at = NULL
    WHERE id = p_booking_id;

    DELETE FROM public.provider_tracking WHERE booking_id = p_booking_id;
  END IF;

  RETURN true;
END;
$decline$;

REVOKE ALL ON FUNCTION public.decline_provider_booking(uuid, uuid, timestamptz)
  FROM PUBLIC, anon, authenticated;
DO $grant$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.decline_provider_booking(uuid, uuid, timestamptz) TO service_role;
  END IF;
END;
$grant$;

CREATE OR REPLACE FUNCTION public.booking_slot_guard_ready()
RETURNS boolean LANGUAGE sql STABLE SET search_path = ''
AS $check$
  SELECT EXISTS (
    SELECT 1 FROM pg_catalog.pg_index
    WHERE indexrelid = to_regclass('public.bookings_active_provider_slot')
      AND indrelid = 'public.bookings'::regclass AND indisvalid AND indisunique
  )
$check$;
REVOKE ALL ON FUNCTION public.booking_slot_guard_ready() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.booking_slot_guard_ready() TO service_role;
