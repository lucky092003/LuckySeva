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

  INSERT INTO public.booking_declines (booking_id, professional_id)
  VALUES (p_booking_id, p_professional_id);

  IF current_booking.professional_id IS DISTINCT FROM p_professional_id THEN
    UPDATE public.bookings
    SET decline_count = coalesce(decline_count, 0) + 1
    WHERE id = p_booking_id;
  ELSIF current_booking.status NOT IN ('completed', 'cancelled') THEN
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
