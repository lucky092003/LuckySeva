-- Route feedback writes through the backend, which redacts the note.
drop policy if exists ai_feedback_insert_own on public.ai_feedback;
revoke insert (role, kind, redacted_text) on public.ai_feedback from authenticated;
revoke insert on public.ai_feedback from public, anon, authenticated;
alter table public.ai_feedback alter column user_id drop default;
