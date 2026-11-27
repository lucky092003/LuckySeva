-- Provider data is read or written by the API after application authorization.
-- Public clients receive only the catalog's explicitly selected profile fields.
ALTER TABLE public.professionals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS anon_select_professionals ON public.professionals;
DROP POLICY IF EXISTS anon_insert_professionals ON public.professionals;
DROP POLICY IF EXISTS anon_update_professionals ON public.professionals;

REVOKE ALL PRIVILEGES ON TABLE public.professionals FROM PUBLIC, anon, authenticated;
