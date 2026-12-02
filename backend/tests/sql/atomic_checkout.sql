BEGIN;
DO $test$
DECLARE b uuid; pid uuid; intent jsonb; saved jsonb;
BEGIN
  INSERT INTO public.bookings(customer_phone,customer_name,customer_address,service_name,professional_name,scheduled_date,scheduled_time,total_amount,payment_status,status)
    VALUES('9900000010','QA','QA address','Repair','Auto-assign',current_date+1,'10:00 AM',500,'cancelled','cancelled') RETURNING id INTO b;
  INSERT INTO public.professionals(name,category_slug) VALUES('QA partner','plumber') RETURNING id INTO pid;
  INSERT INTO public.coupons(code) VALUES('QA_ATOMIC_CHECKOUT');
  SELECT to_jsonb(job) || jsonb_build_object('request_id',gen_random_uuid(),'request_fingerprint','checkout',
    'coupon_code','QA_ATOMIC_CHECKOUT','status','confirmed','discount_amount',1) INTO intent FROM public.bookings job WHERE id=b;
  saved := public.commit_customer_checkout(intent,ARRAY[pid]);
  IF saved->>'id' IS NULL OR public.commit_customer_checkout(intent,ARRAY[pid]) IS NOT NULL THEN
    RAISE EXCEPTION 'Retry created another booking';
  END IF;
  b := (saved->>'id')::uuid;
  IF (SELECT count(*) FROM public.notifications WHERE booking_id=b) <> 2 OR
     (SELECT count(*) FROM public.push_outbox WHERE checkout_booking_id=b) <> 1 OR
     (SELECT count(*) FROM public.coupon_redemptions WHERE booking_id=b) <> 1 OR
     (SELECT used_count FROM public.coupons WHERE code='QA_ATOMIC_CHECKOUT') <> 1 THEN
    RAISE EXCEPTION 'Checkout side effects missing or duplicated';
  END IF;
END;
$test$;
ROLLBACK;
