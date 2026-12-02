BEGIN;
DO $test$
DECLARE b uuid; p uuid; r uuid; remainder uuid;
BEGIN
  INSERT INTO public.bookings(customer_phone,customer_name,customer_address,service_name,professional_name,scheduled_date,scheduled_time,total_amount,payment_status,status)
    VALUES('9900000010','QA','QA address','Repair','Auto-assign',current_date+1,'10:00 AM',500,'cancelled','cancelled') RETURNING id INTO b;
  INSERT INTO public.payments(booking_id,customer_phone,amount,gateway,method,status) VALUES(b,'9900000010',500,'razorpay','upi','created') RETURNING id INTO p;
  INSERT INTO public.refunds(booking_id,payment_id,customer_phone,amount,status)
    VALUES(b,p,'9900000010',200,'pending') RETURNING id INTO r;
  PERFORM public.complete_booking_refund(r,'pending','rfnd_qa','QA settlement');
  PERFORM public.complete_booking_refund(r,'pending','rfnd_qa','QA retry');
  IF (SELECT refund_amount FROM public.bookings WHERE id=b) IS DISTINCT FROM 200 OR
     (SELECT payment_status FROM public.bookings WHERE id=b) IS DISTINCT FROM 'partially_refunded' OR
     (SELECT status FROM public.payments WHERE id=p) IS DISTINCT FROM 'partially_refunded' OR
     (SELECT count(*) FROM public.notifications WHERE booking_id=b) <> 1 THEN
    RAISE EXCEPTION 'Refund replay changed settlement';
  END IF;
  INSERT INTO public.refunds(booking_id,payment_id,customer_phone,amount,status)
    VALUES(b,p,'9900000010',300,'pending') RETURNING id INTO remainder;
  PERFORM public.complete_booking_refund(remainder,'pending','rfnd_qa_remainder','QA settlement');
  IF (SELECT status FROM public.payments WHERE id=p) IS DISTINCT FROM 'refunded' OR
     (SELECT refund_amount FROM public.bookings WHERE id=b) IS DISTINCT FROM 500 THEN
    RAISE EXCEPTION 'Remaining refund did not complete payment refund';
  END IF;
END;
$test$;
ROLLBACK;
