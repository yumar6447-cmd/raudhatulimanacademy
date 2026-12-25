-- ============================================================================
-- Raudhatul Iman Academy — Phase 7 Entrepreneurship Courses, Progress & Certificates
-- ============================================================================

CREATE TYPE public.course_enrollment_status AS ENUM (
  'enrolled',
  'dropped_unpaid',
  'refund_requested',
  'dropped_refunded',
  'completed'
);

CREATE TABLE public.course_facilitators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.entrepreneurship_courses(id) ON DELETE CASCADE,
  facilitator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  UNIQUE (course_id, facilitator_id)
);

CREATE TABLE public.course_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.entrepreneurship_courses(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  status public.course_enrollment_status NOT NULL DEFAULT 'enrolled',
  invoice_item_id uuid REFERENCES public.invoice_items(id) ON DELETE SET NULL,
  certificate_approved_by uuid REFERENCES public.profiles(id),
  certificate_issued_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, student_id, session_id, term_id)
);

CREATE TABLE public.course_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL REFERENCES public.course_enrollments(id) ON DELETE CASCADE,
  log_date date NOT NULL DEFAULT CURRENT_DATE,
  attendance_status public.attendance_status NOT NULL DEFAULT 'present',
  practical_activity text NOT NULL,
  performance_score integer NOT NULL CHECK (performance_score BETWEEN 0 AND 100),
  remarks text,
  recorded_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.course_facilitators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cf_read" ON public.course_facilitators FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "cf_admin" ON public.course_facilitators FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "ce_read" ON public.course_enrollments
  FOR SELECT USING (
    public.is_admin()
    OR public.is_bursar()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.course_facilitators cf WHERE cf.course_id = course_enrollments.course_id AND cf.facilitator_id = auth.uid())
  );

CREATE POLICY "ce_write" ON public.course_enrollments
  FOR ALL USING (
    public.is_admin()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  ) WITH CHECK (
    public.is_admin()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );

CREATE POLICY "cp_read" ON public.course_progress
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.course_enrollments ce
      WHERE ce.id = course_progress.enrollment_id
        AND (
          public.is_parent_of(ce.student_id)
          OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = ce.student_id AND s.profile_id = auth.uid())
          OR EXISTS (SELECT 1 FROM public.course_facilitators cf WHERE cf.course_id = ce.course_id AND cf.facilitator_id = auth.uid())
        )
    )
  );

CREATE POLICY "cp_facilitator_write" ON public.course_progress
  FOR ALL USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.course_enrollments ce
      JOIN public.course_facilitators cf ON cf.course_id = ce.course_id
      WHERE ce.id = course_progress.enrollment_id AND cf.facilitator_id = auth.uid()
    )
  ) WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.course_enrollments ce
      JOIN public.course_facilitators cf ON cf.course_id = ce.course_id
      WHERE ce.id = course_progress.enrollment_id AND cf.facilitator_id = auth.uid()
    )
  );
