ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS request_id uuid,
  ADD COLUMN IF NOT EXISTS request_fingerprint text;

CREATE UNIQUE INDEX IF NOT EXISTS bookings_customer_request_idx
  ON public.bookings (customer_phone, request_id);
