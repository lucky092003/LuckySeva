CREATE OR REPLACE FUNCTION public.complete_booking_refund(p_id uuid, p_expected text, p_reference text, p_note text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  r public.refunds%ROWTYPE;
  b public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.refunds WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF r.status = 'completed' THEN RETURN to_jsonb(r); END IF;
  IF r.status IS DISTINCT FROM p_expected OR r.status NOT IN ('pending','failed') THEN RETURN NULL; END IF;
  UPDATE public.refunds SET status = 'completed', gateway_refund_id = p_reference,
    processed_at = now(), note = p_note WHERE id = p_id RETURNING * INTO r;
  IF r.booking_id IS NOT NULL THEN
    UPDATE public.bookings SET refund_amount = coalesce(refund_amount, 0) + r.amount,
      payment_status = CASE WHEN total_amount > 0 AND coalesce(refund_amount,0) + r.amount >= total_amount
        THEN 'refunded' ELSE 'partially_refunded' END
      WHERE id = r.booking_id RETURNING * INTO STRICT b;
    UPDATE public.payments AS payment
      SET status = CASE WHEN (
        SELECT coalesce(sum(refund.amount), 0)
        FROM public.refunds AS refund
        WHERE refund.payment_id = payment.id AND refund.status = 'completed'
      ) >= payment.amount THEN 'refunded' ELSE 'partially_refunded' END
      WHERE payment.id = r.payment_id;
    UPDATE public.disputes SET status = 'resolved', resolution = coalesce(nullif(p_note,''),'Refunded'),
      resolved_at = now() WHERE booking_id = b.id AND status = 'open';
    INSERT INTO public.notifications(customer_phone,type,title,message,booking_id)
      VALUES (b.customer_phone,'payment','Refund processed',format('Rs %s has been refunded to your payment method.',r.amount),b.id);
    INSERT INTO public.audit_logs(action,detail)
      VALUES ('refund',format('Rs %s refunded on booking %s',r.amount,b.id));
  END IF;
  RETURN to_jsonb(r);
END;
$$;
REVOKE ALL ON FUNCTION public.complete_booking_refund(uuid,text,text,text) FROM PUBLIC, anon, authenticated;
DO $grant$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.complete_booking_refund(uuid,text,text,text) TO service_role;
  END IF;
END; $grant$;
