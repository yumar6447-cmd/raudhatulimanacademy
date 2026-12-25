-- ============================================================================
-- Raudhatul Iman Academy — Phase 3 Registration, Applications & Lifecycle
-- ============================================================================

CREATE TYPE public.application_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.registration_form_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  field_key text NOT NULL UNIQUE,
  label text NOT NULL,
  field_type text NOT NULL CHECK (field_type IN ('text', 'textarea', 'select', 'date', 'checkbox')),
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_required boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.admission_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_data jsonb NOT NULL,
  parent_data jsonb NOT NULL,
  requested_sections jsonb NOT NULL,
  custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_returning_student boolean NOT NULL DEFAULT false,
  existing_admission_number text,
  status public.application_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  rejection_reason text,
  created_student_id uuid REFERENCES public.students(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.student_lifecycle_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('promoted', 'transferred', 'withdrawn', 'graduated', 'returning_registered')),
  from_class_id uuid REFERENCES public.classes(id),
  to_class_id uuid REFERENCES public.classes(id),
  session_id uuid REFERENCES public.academic_sessions(id),
  term_id uuid REFERENCES public.terms(id),
  notes text,
  actor_id uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.registration_form_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_lifecycle_logs ENABLE ROW LEVEL SECURITY;

-- Custom form fields: public read active fields, Admin full write
CREATE POLICY "reg_fields_public_read" ON public.registration_form_fields
  FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "reg_fields_admin_write" ON public.registration_form_fields
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Admission applications: public insert (pending only), Admin read/update
CREATE POLICY "applications_public_insert" ON public.admission_applications
  FOR INSERT WITH CHECK (status = 'pending');
CREATE POLICY "applications_admin_all" ON public.admission_applications
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Lifecycle logs: Admin full, Parent/Student read own
CREATE POLICY "lifecycle_read" ON public.student_lifecycle_logs
  FOR SELECT USING (
    public.is_admin()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "lifecycle_admin_write" ON public.student_lifecycle_logs
  FOR INSERT WITH CHECK (public.is_admin());
