-- Provider data is read or written by the API after application authorization.
-- Public clients receive only the catalog's explicitly selected profile fields.
ALTER TABLE public.professionals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS anon_select_professionals ON public.professionals;
DROP POLICY IF EXISTS anon_insert_professionals ON public.professionals;
DROP POLICY IF EXISTS anon_update_professionals ON public.professionals;

REVOKE ALL PRIVILEGES ON TABLE public.professionals FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.professionals_access_is_restricted()
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $check$
  SELECT NOT EXISTS (
    SELECT 1 FROM unnest(ARRAY['anon','authenticated']) AS roles(role_name)
    WHERE has_any_column_privilege(role_name, 'public.professionals', 'SELECT,INSERT,UPDATE,REFERENCES')
       OR EXISTS (
         SELECT 1 FROM pg_catalog.pg_class AS relation
         CROSS JOIN LATERAL pg_catalog.aclexplode(pg_catalog.acldefault('r', relation.relowner)) AS privilege
         WHERE relation.oid = 'public.professionals'::regclass
           AND has_table_privilege(role_name, relation.oid, privilege.privilege_type)
       )
  );
$check$;
REVOKE ALL ON FUNCTION public.professionals_access_is_restricted() FROM PUBLIC, anon, authenticated;
DO $grant$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.professionals_access_is_restricted() TO service_role;
  END IF;
END;
$grant$;
