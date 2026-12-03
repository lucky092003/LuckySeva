CREATE OR REPLACE FUNCTION public.record_cancelled_capture(p_booking uuid,p_payment uuid,p_reference text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  b public.bookings%ROWTYPE;
  p public.payments%ROWTYPE;
BEGIN
  SELECT * INTO b FROM public.bookings WHERE id=p_booking AND status='cancelled' FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO STRICT p FROM public.payments WHERE id=p_payment AND booking_id=b.id AND gateway='razorpay' FOR UPDATE;
  IF p.gateway_payment_id IS NOT NULL AND p.gateway_payment_id <> p_reference THEN
    RAISE EXCEPTION 'Capture reference differs from recorded payment';
  END IF;
  IF p.status IN ('refunded','partially_refunded') THEN RETURN NULL; END IF;
  UPDATE public.payments SET status='paid', gateway_payment_id=p_reference,
    captured_at=coalesce(captured_at,now()), failure_reason=NULL WHERE id=p.id;
  IF NOT EXISTS (
    SELECT 1 FROM public.refunds WHERE payment_id=p.id AND status <> 'rejected'
  ) THEN
    INSERT INTO public.refunds(payment_id,booking_id,customer_phone,amount,reason,source,status)
      VALUES(p.id,b.id,b.customer_phone,p.amount,'Payment captured after cancellation','auto','pending');
    INSERT INTO public.disputes(booking_id,payment_id,customer_phone,professional_id,reason,refund_amount,status)
      VALUES(b.id,p.id,b.customer_phone,b.professional_id,'Payment captured after cancellation',p.amount,'open');
    UPDATE public.bookings SET payment_status='refund_pending' WHERE id=b.id;
  END IF;
  RETURN (SELECT to_jsonb(r) FROM public.refunds r WHERE r.payment_id=p.id
    AND r.reason='Payment captured after cancellation' AND r.status IN ('pending','failed')
    ORDER BY r.created_at LIMIT 1);
END;
$$;
REVOKE ALL ON FUNCTION public.record_cancelled_capture(uuid,uuid,text) FROM PUBLIC, anon, authenticated;
DO $grant$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.record_cancelled_capture(uuid,uuid,text) TO service_role;
  END IF;
END; $grant$;
