-- ============================================================================
-- Raudhatul Iman Academy — Phase 10 Enhancements:
-- JPG Report Sheets & Role Registration Requests
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.student_report_sheets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  title text NOT NULL DEFAULT 'Student Score & Report Sheet',
  image_url text NOT NULL,
  uploaded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.student_report_sheets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "report_sheets_read" ON public.student_report_sheets
  FOR SELECT USING (
    public.is_admin()
    OR public.is_teacher_of_student(student_id)
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );

CREATE POLICY "report_sheets_write" ON public.student_report_sheets
  FOR ALL USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_assignments ta
      WHERE ta.teacher_id = auth.uid()
        AND ta.section_id = student_report_sheets.section_id
        AND ta.class_id = student_report_sheets.class_id
    )
  ) WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_assignments ta
      WHERE ta.teacher_id = auth.uid()
        AND ta.section_id = student_report_sheets.section_id
        AND ta.class_id = student_report_sheets.class_id
    )
  );

-- Role registration requests (Student, Bursar, Teacher, Staff, Admin, Facilitator)
CREATE TABLE IF NOT EXISTS public.account_registration_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  requested_role public.user_role NOT NULL,
  gender text CHECK (gender IN ('male', 'female')),
  sections jsonb NOT NULL DEFAULT '[]'::jsonb,
  extra_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  status public.application_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.account_registration_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reg_requests_public_insert" ON public.account_registration_requests
  FOR INSERT WITH CHECK (status = 'pending');

CREATE POLICY "reg_requests_admin_all" ON public.account_registration_requests
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
