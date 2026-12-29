-- Phase 2: Public Student Registration Agreement, Capacity Windows & Private Payment Receipts
CREATE TABLE IF NOT EXISTS public.school_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_key text NOT NULL UNIQUE,
  title text NOT NULL,
  version text NOT NULL DEFAULT '1.0',
  body text NOT NULL,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  updated_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.school_policies (policy_key, title, version, body, status)
VALUES (
  'registration_agreement',
  'Raudhatul Iman Academy — Parent & Student Registration Agreement',
  '1.0',
  E'1. School Rules & Conduct: Parents and students agree to abide by the academy rules across Western Education, Islamiyya, and Tahfiz sections.\n2. Fee Payment Policy: Fees follow the official academy fee schedule published by the school. Payment receipts submitted online remain Unverified until confirmed by the Bursar or Admin.\n3. Attendance & Punctuality: Students are expected to attend all scheduled lessons regularly and punctually. Absences must be communicated to the school.\n4. Discipline: Mutual respect, modesty, and good Islamic character are expected from all learners and guardians.\n5. Data Protection & Photo Consent: Personal data is processed solely for school administration in line with the Nigeria Data Protection Act (NDPA) 2023. Student photos are published in galleries/highlights only where parental consent is recorded.',
  'published'
)
ON CONFLICT (policy_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.registration_windows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid REFERENCES public.sections(id) ON DELETE CASCADE,
  class_id uuid REFERENCES public.classes(id) ON DELETE CASCADE,
  is_open boolean NOT NULL DEFAULT true,
  opens_at timestamptz,
  closes_at timestamptz,
  capacity_limit integer CHECK (capacity_limit IS NULL OR capacity_limit >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Extend admission_applications with agreement proof, receipt metadata, rejection reason & existing parent link
ALTER TABLE public.admission_applications
  ADD COLUMN IF NOT EXISTS agreement_version text,
  ADD COLUMN IF NOT EXISTS agreed_by_name text,
  ADD COLUMN IF NOT EXISTS agreed_at timestamptz,
  ADD COLUMN IF NOT EXISTS read_confirmed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS receipt_path text,
  ADD COLUMN IF NOT EXISTS receipt_status text NOT NULL DEFAULT 'unverified' CHECK (receipt_status IN ('unverified', 'verified', 'rejected')),
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS other_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS existing_parent_email text;

-- Private storage bucket for payment receipts (NOT public!)
INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-receipts', 'payment-receipts', false)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.school_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read published policies" ON public.school_policies;
CREATE POLICY "Public read published policies"
  ON public.school_policies FOR SELECT
  USING (status = 'published' OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Admins manage policies" ON public.school_policies;
CREATE POLICY "Admins manage policies"
  ON public.school_policies FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

ALTER TABLE public.registration_windows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read registration windows" ON public.registration_windows;
CREATE POLICY "Public read registration windows"
  ON public.registration_windows FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins manage registration windows" ON public.registration_windows;
CREATE POLICY "Admins manage registration windows"
  ON public.registration_windows FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));
