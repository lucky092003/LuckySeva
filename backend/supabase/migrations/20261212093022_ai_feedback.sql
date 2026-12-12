-- Optional feedback storage for the LuckySeva AI Assistant.
create table if not exists public.ai_feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid,
  role text,
  kind text not null check (kind in ('helpful','unhelpful','incorrect_answer','incorrect_intent','unanswered','escalation')),
  redacted_text text,
  reviewed boolean not null default false,
  approved_for_training boolean not null default false
);

alter table public.ai_feedback enable row level security;
revoke all on public.ai_feedback from public, anon, authenticated;

do $$
begin
  -- The plain Postgres migration CI does not have Supabase Auth.
  if to_regprocedure('auth.uid()') is not null then
    alter table public.ai_feedback alter column user_id set default auth.uid();

    drop policy if exists ai_feedback_insert_own on public.ai_feedback;
    create policy ai_feedback_insert_own on public.ai_feedback
      for insert to authenticated
      with check (user_id = (select auth.uid()));

    grant insert (role, kind, redacted_text) on public.ai_feedback to authenticated;
  end if;

  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant select, insert, update on public.ai_feedback to service_role;
  end if;
end;
$$;
