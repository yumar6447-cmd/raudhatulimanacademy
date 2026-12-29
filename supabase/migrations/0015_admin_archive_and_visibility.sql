-- Phase 3: Admin Archive/Restore, Hide Reversed Payments (balances untouched), Programs/Projects/Policies
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS hidden_from_portals boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hidden_reason text;

ALTER TABLE public.sections
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

CREATE TABLE IF NOT EXISTS public.school_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_type text NOT NULL CHECK (item_type IN ('program', 'project')),
  title text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  archived_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.school_programs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read published programs" ON public.school_programs;
CREATE POLICY "Public read published programs"
  ON public.school_programs FOR SELECT
  USING (status = 'published' OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Admins manage programs" ON public.school_programs;
CREATE POLICY "Admins manage programs"
  ON public.school_programs FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));
