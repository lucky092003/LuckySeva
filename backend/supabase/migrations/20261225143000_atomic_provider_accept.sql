-- An invalid minute would otherwise bypass the unique index via a NULL key.
DO $guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = 'public.bookings'::regclass
      AND conname = 'bookings_active_slot_valid'
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_active_slot_valid CHECK (
      status NOT IN ('assigned', 'on_the_way', 'started')
      OR public.booking_slot_minute(scheduled_time) IS NOT NULL
    );
  END IF;
END;
$guard$;

CREATE OR REPLACE FUNCTION public.accept_provider_booking(
  p_booking_id uuid, p_professional_id uuid, p_expected_owner uuid, p_service_id uuid
) RETURNS jsonb LANGUAGE plpgsql SET search_path = ''
AS $accept$
DECLARE
  job public.bookings%ROWTYPE;
  partner_name text;
BEGIN
  SELECT * INTO job FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND OR job.status <> 'confirmed' OR job.accept_expired_at IS NOT NULL
     OR job.accept_deadline < clock_timestamp()
     OR job.professional_id IS DISTINCT FROM p_expected_owner
     OR (job.professional_id IS NOT NULL AND job.professional_id <> p_professional_id)
     OR job.service_id IS DISTINCT FROM p_service_id THEN
    RETURN NULL;
  END IF;

  -- A separate statement after acquiring the lock sees the winning decline.
  IF EXISTS (SELECT 1 FROM public.booking_declines
             WHERE booking_id = job.id AND professional_id = p_professional_id) THEN
    RETURN NULL;
  END IF;
  SELECT name INTO partner_name FROM public.professionals
    WHERE id = p_professional_id AND kyc_status = 'approved' AND accepting_jobs;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  UPDATE public.bookings SET status = 'assigned', professional_id = p_professional_id,
    professional_name = CASE WHEN job.professional_id IS NULL
      THEN coalesce(nullif(partner_name, ''), 'Professional') ELSE job.professional_name END
    WHERE id = job.id RETURNING * INTO job;
  RETURN to_jsonb(job);
END;
$accept$;

REVOKE ALL ON FUNCTION public.accept_provider_booking(uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_provider_booking(uuid, uuid, uuid, uuid) TO service_role;
