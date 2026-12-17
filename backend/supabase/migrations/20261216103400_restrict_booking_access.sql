BEGIN;

-- Booking details, request declines and live locations are served by FastAPI.
REVOKE ALL PRIVILEGES ON TABLE public.bookings, public.booking_declines, public.provider_tracking
  FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS anon_select_bookings ON public.bookings;
DROP POLICY IF EXISTS anon_insert_bookings ON public.bookings;
DROP POLICY IF EXISTS anon_update_bookings ON public.bookings;

DROP POLICY IF EXISTS anon_select_booking_declines ON public.booking_declines;
DROP POLICY IF EXISTS anon_insert_booking_declines ON public.booking_declines;
DROP POLICY IF EXISTS anon_update_booking_declines ON public.booking_declines;
DROP POLICY IF EXISTS anon_delete_booking_declines ON public.booking_declines;

DROP POLICY IF EXISTS anon_select_provider_tracking ON public.provider_tracking;
DROP POLICY IF EXISTS anon_insert_provider_tracking ON public.provider_tracking;
DROP POLICY IF EXISTS anon_update_provider_tracking ON public.provider_tracking;
DROP POLICY IF EXISTS anon_delete_provider_tracking ON public.provider_tracking;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.bookings, public.booking_declines, public.provider_tracking TO service_role;

COMMIT;
