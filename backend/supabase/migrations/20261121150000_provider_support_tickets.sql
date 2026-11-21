CREATE TABLE public.provider_support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professionals(id) ON DELETE CASCADE,
  message text NOT NULL CHECK (length(trim(message)) > 0),
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX provider_support_tickets_owner_created_idx
  ON public.provider_support_tickets (professional_id, created_at DESC);

ALTER TABLE public.provider_support_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.provider_support_tickets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.provider_support_tickets TO service_role;
