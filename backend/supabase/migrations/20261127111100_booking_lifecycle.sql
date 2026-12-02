CREATE INDEX IF NOT EXISTS reviews_booking_idx ON public.reviews (booking_id);

-- Keep each transition and its side effects in the same transaction. A retry
-- returns the current booking without sending a second notification.
CREATE OR REPLACE FUNCTION public.transition_provider_booking(
  p_booking_id uuid, p_professional_id uuid, p_status text
) RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $transition$
DECLARE
  job public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO job FROM public.bookings
  WHERE id = p_booking_id AND professional_id = p_professional_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  IF job.status = p_status THEN
    RETURN to_jsonb(job);
  END IF;
  IF NOT coalesce(
    (job.status = 'assigned' AND p_status = 'on_the_way')
    OR (job.status = 'on_the_way' AND p_status = 'started')
    OR (job.status = 'started' AND p_status = 'completed')
    OR (job.status IN ('confirmed', 'assigned', 'on_the_way', 'started') AND p_status = 'cancelled'),
    false
  ) THEN
    RETURN jsonb_build_object('invalid_transition', true);
  END IF;

  UPDATE public.bookings SET status = p_status WHERE id = job.id RETURNING * INTO job;
  IF p_status <> 'on_the_way' THEN
    DELETE FROM public.provider_tracking WHERE booking_id = job.id;
  END IF;
  IF p_status = 'completed' THEN
    UPDATE public.professionals SET completed_jobs = completed_jobs + 1 WHERE id = p_professional_id;
    INSERT INTO public.notifications (customer_phone, type, title, message, booking_id)
    VALUES (job.customer_phone, 'review', 'Service Completed',
            'Your service is complete. Please leave a review.', job.id);
  ELSIF p_status = 'on_the_way' THEN
    INSERT INTO public.notifications (customer_phone, type, title, message, booking_id)
    VALUES (job.customer_phone, 'provider', 'Provider On The Way',
            'Your service provider is on the way to your location.', job.id);
  END IF;

  RETURN to_jsonb(job);
END;
$transition$;

-- Lock the completed booking so two submissions cannot both create a rating.
-- Existing review history, including unlinked legacy reviews, remains readable.
CREATE OR REPLACE FUNCTION public.submit_booking_review(
  p_booking_id uuid, p_customer_phone text, p_rating int, p_comment text
) RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $review$
DECLARE
  job public.bookings%ROWTYPE;
  submitted public.reviews%ROWTYPE;
BEGIN
  SELECT * INTO job FROM public.bookings
  WHERE id = p_booking_id AND customer_phone = p_customer_phone AND status = 'completed'
    AND professional_id IS NOT NULL
  FOR UPDATE;
  IF NOT FOUND OR p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
    RETURN NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM public.reviews WHERE booking_id = job.id) THEN
    RETURN jsonb_build_object('already_reviewed', true);
  END IF;

  INSERT INTO public.reviews (booking_id, professional_id, customer_name, rating, comment)
  VALUES (job.id, job.professional_id, job.customer_name, p_rating, coalesce(p_comment, ''))
  RETURNING * INTO submitted;

  UPDATE public.professionals
  SET rating = round((rating * reviews_count + p_rating) / (reviews_count + 1), 1),
      reviews_count = reviews_count + 1
  WHERE id = job.professional_id;

  RETURN to_jsonb(submitted);
END;
$review$;


REVOKE ALL ON FUNCTION public.transition_provider_booking(uuid, uuid, text),
  public.submit_booking_review(uuid, text, int, text) FROM PUBLIC, anon, authenticated;
DO $grant$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.transition_provider_booking(uuid, uuid, text),
      public.submit_booking_review(uuid, text, int, text) TO service_role;
  END IF;
END;
$grant$;

-- Serialize GPS writes with journey transitions, including delayed updates.
CREATE OR REPLACE FUNCTION public.guard_active_tracking() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $tracking$
BEGIN
  PERFORM 1 FROM public.bookings WHERE id = NEW.booking_id
    AND professional_id = NEW.professional_id AND status = 'on_the_way' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$tracking$;
DROP TRIGGER IF EXISTS guard_active_tracking ON public.provider_tracking;
CREATE TRIGGER guard_active_tracking BEFORE INSERT OR UPDATE ON public.provider_tracking
FOR EACH ROW EXECUTE FUNCTION public.guard_active_tracking();
