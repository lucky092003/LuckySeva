BEGIN;
DO $test$
DECLARE b uuid; p uuid; first_refund jsonb; retried jsonb;
BEGIN
  INSERT INTO public.bookings(customer_phone,customer_name,customer_address,service_name,professional_name,scheduled_date,scheduled_time,total_amount,payment_status,status)
    VALUES('9900000010','QA','QA address','Repair','Auto-assign',current_date+1,'10:00 AM',500,'cancelled','cancelled') RETURNING id INTO b;
  INSERT INTO public.payments(booking_id,customer_phone,amount,gateway,method,status) VALUES(b,'9900000010',500,'razorpay','upi','created') RETURNING id INTO p;
  INSERT INTO public.refunds(booking_id,payment_id,customer_phone,amount,reason,status)
    VALUES(b,p,'9900000010',500,'Earlier request','rejected');
  first_refund := public.record_cancelled_capture(b,p,'pay_qa');
  retried := public.record_cancelled_capture(b,p,'pay_qa');
  IF first_refund->>'id' IS NULL OR retried->>'id' IS DISTINCT FROM first_refund->>'id'
    OR (SELECT count(*) FROM public.refunds WHERE payment_id=p AND status='pending') <> 1
    OR (SELECT count(*) FROM public.refunds WHERE payment_id=p AND status='rejected') <> 1
    OR (SELECT payment_status FROM public.bookings WHERE id=b) IS DISTINCT FROM 'refund_pending' THEN
    RAISE EXCEPTION 'Late capture lost or duplicated the refund';
  END IF;
END;
$test$;
ROLLBACK;
