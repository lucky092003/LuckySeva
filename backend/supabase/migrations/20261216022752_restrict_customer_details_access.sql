BEGIN;

-- Customer account and address access is mediated by the FastAPI service role.
REVOKE ALL PRIVILEGES ON TABLE public.profiles, public.addresses
  FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS anon_select_profiles ON public.profiles;
DROP POLICY IF EXISTS anon_insert_profiles ON public.profiles;
DROP POLICY IF EXISTS anon_update_profiles ON public.profiles;
DROP POLICY IF EXISTS anon_delete_profiles ON public.profiles;
DROP POLICY IF EXISTS anon_select_addresses ON public.addresses;
DROP POLICY IF EXISTS anon_insert_addresses ON public.addresses;
DROP POLICY IF EXISTS anon_update_addresses ON public.addresses;
DROP POLICY IF EXISTS anon_delete_addresses ON public.addresses;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles, public.addresses
  TO service_role;

COMMIT;
