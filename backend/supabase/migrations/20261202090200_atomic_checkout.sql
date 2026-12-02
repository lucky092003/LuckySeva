ALTER TABLE public.push_outbox ADD COLUMN IF NOT EXISTS checkout_booking_id uuid REFERENCES public.bookings(id) ON DELETE CASCADE;
ALTER TABLE public.push_outbox ADD COLUMN IF NOT EXISTS delivery_claimed_at timestamptz;
CREATE INDEX IF NOT EXISTS push_outbox_checkout_idx ON public.push_outbox(checkout_booking_id) WHERE checkout_booking_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.commit_customer_checkout(p_values jsonb, p_targets uuid[])
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  job public.bookings%ROWTYPE;
  heading text;
  message text;
BEGIN
  IF p_values IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public.bookings (
      customer_name, customer_phone, customer_address, address_id, service_id,
      service_name, professional_id, professional_name, scheduled_date, scheduled_time,
      notes, base_price, visit_fee, priority_fee, discount_amount,
      coupon_code, commission_pct, platform_fee, provider_earnings, total_amount,
      payment_method, payment_status, status, accept_deadline, latitude,
      longitude, request_id, request_fingerprint)
    SELECT customer_name, customer_phone, customer_address, address_id, service_id,
      service_name, professional_id, professional_name, scheduled_date, scheduled_time,
      notes, base_price, visit_fee, priority_fee, discount_amount,
      coupon_code, commission_pct, platform_fee, provider_earnings, total_amount,
      payment_method, payment_status, status, accept_deadline, latitude,
      longitude, request_id, request_fingerprint
    FROM jsonb_populate_record(NULL::public.bookings,p_values)
    ON CONFLICT (customer_phone,request_id) DO NOTHING RETURNING * INTO job;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF job.coupon_code IS NOT NULL THEN
    UPDATE public.coupons SET used_count = coalesce(used_count,0) + 1 WHERE code = job.coupon_code;
    IF NOT FOUND THEN RAISE EXCEPTION 'Coupon no longer exists'; END IF;
    INSERT INTO public.coupon_redemptions(coupon_code,customer_phone,booking_id,discount_amount)
      VALUES(job.coupon_code,job.customer_phone,job.id,job.discount_amount);
  END IF;
  INSERT INTO public.notifications(customer_phone,type,title,message,booking_id)
    VALUES(job.customer_phone,'booking','Booking confirmed',
      format('Your %s booking for %s at %s has been placed.',job.service_name,job.scheduled_date,job.scheduled_time),job.id);
  heading := CASE WHEN job.professional_id IS NULL THEN 'New request nearby' ELSE 'New booking assigned to you' END;
  message := CASE WHEN job.professional_id IS NULL THEN format('%s - tap to accept before it expires.',job.service_name)
    ELSE format('%s for %s at %s. Accept before it expires.',job.service_name,job.scheduled_date,job.scheduled_time) END;
  INSERT INTO public.notifications(professional_id,type,title,message,booking_id)
    SELECT DISTINCT pid,'booking',heading,message,job.id FROM unnest(p_targets) AS targets(pid);
  INSERT INTO public.push_outbox(role,owner_id,title,body,data,checkout_booking_id)
    SELECT DISTINCT 'provider',pid::text,heading,message,
      jsonb_build_object('booking_id',job.id,'type',CASE WHEN job.professional_id IS NULL THEN 'new_request' ELSE 'booking' END),job.id
    FROM unnest(p_targets) AS targets(pid);
  RETURN to_jsonb(job);
END;
$$;
REVOKE ALL ON FUNCTION public.commit_customer_checkout(jsonb,uuid[]) FROM PUBLIC, anon, authenticated;
DO $grant$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.commit_customer_checkout(jsonb,uuid[]) TO service_role;
  END IF;
END; $grant$;
