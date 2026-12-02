CREATE INDEX IF NOT EXISTS professionals_catalog_coordinates ON public.professionals(latitude,longitude);
CREATE OR REPLACE FUNCTION public.catalog_coordinate_index_ready()
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT to_regclass('public.professionals_catalog_coordinates') IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.catalog_coordinate_index_ready() FROM PUBLIC, anon, authenticated;
DO $grant$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
    GRANT EXECUTE ON FUNCTION public.catalog_coordinate_index_ready() TO service_role;
  END IF;
END; $grant$;
