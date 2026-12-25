-- ============================================================================
-- Raudhatul Iman Academy — Phase 6 Results, Report Cards & Tahfiz Tracking
-- ============================================================================

CREATE TYPE public.result_status AS ENUM ('draft', 'submitted', 'approved', 'published');

CREATE TABLE public.grading_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  weights jsonb NOT NULL DEFAULT '{"ca1":20,"ca2":20,"exam":60}'::jsonb,
  grade_scale jsonb NOT NULL DEFAULT '[
    {"min":70,"grade":"A","remark":"Excellent"},
    {"min":60,"grade":"B","remark":"Very Good"},
    {"min":50,"grade":"C","remark":"Good"},
    {"min":45,"grade":"D","remark":"Fair"},
    {"min":40,"grade":"E","remark":"Pass"},
    {"min":0,"grade":"F","remark":"Fail"}
  ]'::jsonb,
  show_positions boolean NOT NULL DEFAULT true,
  report_header_ar text DEFAULT 'تقرير الدرجات الأكاديمية',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (section_id, session_id)
);

CREATE TABLE public.results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  scores jsonb NOT NULL DEFAULT '{"ca1":0,"ca2":0,"exam":0}'::jsonb,
  total numeric(5,2) NOT NULL DEFAULT 0,
  grade text NOT NULL DEFAULT 'F',
  remark text,
  status public.result_status NOT NULL DEFAULT 'draft',
  entered_by uuid REFERENCES public.profiles(id),
  approved_by uuid REFERENCES public.profiles(id),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, subject_id, session_id, term_id)
);

-- Log every change to a published result
CREATE OR REPLACE FUNCTION public.log_published_result_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'published' THEN
    INSERT INTO public.audit_logs (
      actor_id,
      action,
      table_name,
      record_id,
      old_data,
      new_data
    ) VALUES (
      auth.uid(),
      'published_result_modified',
      'results',
      OLD.id::text,
      to_jsonb(OLD),
      to_jsonb(NEW)
    );
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_results_published_audit
  BEFORE UPDATE ON public.results
  FOR EACH ROW EXECUTE FUNCTION public.log_published_result_change();

CREATE TABLE public.tahfiz_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  log_date date NOT NULL DEFAULT CURRENT_DATE,
  surah text NOT NULL,
  ayah_from integer NOT NULL CHECK (ayah_from >= 1),
  ayah_to integer NOT NULL CHECK (ayah_to >= ayah_from),
  juz integer NOT NULL CHECK (juz BETWEEN 1 AND 30),
  new_memorisation text,
  revision text,
  tajweed_score integer NOT NULL CHECK (tajweed_score BETWEEN 0 AND 100),
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.grading_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tahfiz_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "grading_configs_read" ON public.grading_configs
  FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "grading_configs_admin" ON public.grading_configs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Results: Admin full; Teacher assigned class draft/submit; Parent/Student published only
CREATE POLICY "results_read" ON public.results
  FOR SELECT USING (
    public.is_admin()
    OR (
      EXISTS (
        SELECT 1 FROM public.teacher_assignments ta
        WHERE ta.teacher_id = auth.uid()
          AND ta.section_id = results.section_id
          AND ta.class_id = results.class_id
      )
    )
    OR (
      status = 'published'
      AND (
        public.is_parent_of(student_id)
        OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
      )
    )
  );

CREATE POLICY "results_teacher_write" ON public.results
  FOR ALL USING (
    public.is_admin()
    OR (
      status IN ('draft', 'submitted')
      AND EXISTS (
        SELECT 1 FROM public.teacher_assignments ta
        WHERE ta.teacher_id = auth.uid()
          AND ta.section_id = results.section_id
          AND ta.class_id = results.class_id
      )
    )
  ) WITH CHECK (
    public.is_admin()
    OR (
      status IN ('draft', 'submitted')
      AND EXISTS (
        SELECT 1 FROM public.teacher_assignments ta
        WHERE ta.teacher_id = auth.uid()
          AND ta.section_id = results.section_id
          AND ta.class_id = results.class_id
      )
    )
  );

-- Tahfiz logs: Admin & assigned teacher write, Parent/Student read own
CREATE POLICY "tahfiz_read" ON public.tahfiz_logs
  FOR SELECT USING (
    public.is_admin()
    OR teacher_id = auth.uid()
    OR public.is_teacher_of_student(student_id)
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );

CREATE POLICY "tahfiz_write" ON public.tahfiz_logs
  FOR ALL USING (
    public.is_admin() OR public.is_teacher_of_student(student_id)
  ) WITH CHECK (
    public.is_admin() OR public.is_teacher_of_student(student_id)
  );
