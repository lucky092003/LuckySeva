BEGIN;
DO $test$
DECLARE b uuid;
BEGIN
  INSERT INTO public.bookings(customer_phone,customer_name,customer_address,service_name,professional_name,scheduled_date,scheduled_time,payment_status)
    VALUES('9900000010','QA','Address','Repair','Auto-assign',current_date+1,'10:00 AM','pending') RETURNING id INTO b;
  INSERT INTO public.payments(booking_id,customer_phone,gateway,gateway_order_id,status)
    VALUES(b,'9900000010','razorpay','order_qa_cash','created');
  IF public.select_booking_cash(b,'9900000010') IS NOT NULL THEN RAISE EXCEPTION 'Cash selected over an order'; END IF;
  DELETE FROM public.payments WHERE booking_id=b;
  IF public.select_booking_cash(b,'9900000010')->>'payment_status' IS DISTINCT FROM 'cash' THEN RAISE EXCEPTION 'Cash not selected'; END IF;
  INSERT INTO public.payments(booking_id,customer_phone,gateway,gateway_order_id,status)
    VALUES(b,'9900000010','razorpay','order_qa_late','created');
  IF EXISTS (SELECT 1 FROM public.payments WHERE booking_id=b) THEN RAISE EXCEPTION 'Order published over cash'; END IF;
END;
$test$;
ROLLBACK;
