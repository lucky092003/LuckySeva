do $$
declare
  app_role text;
begin
  foreach app_role in array array['anon', 'authenticated'] loop
    if has_any_column_privilege(app_role, 'public.ai_feedback', 'INSERT') then
      raise exception 'Unexpected direct feedback write grant for %', app_role;
    end if;
  end loop;

  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'ai_feedback'
               and column_name = 'user_id' and column_default is not null) then
    raise exception 'Feedback must not default to an account ID';
  end if;

  if exists (select 1 from pg_roles where rolname = 'service_role') then
    if not has_table_privilege('service_role', 'public.ai_feedback', 'INSERT') then
      raise exception 'Backend feedback writer lost insert access';
    end if;
  end if;
end;
$$;
