CREATE TABLE IF NOT EXISTS public.provider_support_tickets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    professional_id uuid NOT NULL REFERENCES public.professionals(id) ON DELETE CASCADE,
    message text NOT NULL,
    status text NOT NULL DEFAULT 'open',
    reply text,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS provider_support_owner_time
  ON public.provider_support_tickets (professional_id, created_at DESC);
ALTER TABLE public.provider_support_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.provider_support_tickets FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.provider_support_tickets TO service_role;
