-- ============================================================================
-- Raudhatul Iman Academy — Phase 1 Core Schema, Triggers & Row-Level Security
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Enums
CREATE TYPE public.user_role AS ENUM (
  'admin',
  'bursar',
  'teacher',
  'staff',
  'facilitator',
  'parent',
  'student'
);

CREATE TYPE public.account_status AS ENUM ('active', 'suspended', 'archived');
CREATE TYPE public.language_code AS ENUM ('en', 'ha', 'ar');
CREATE TYPE public.term_name AS ENUM ('First', 'Second', 'Third');
CREATE TYPE public.section_slug AS ENUM ('western', 'islamiyya', 'tahfiz');
CREATE TYPE public.enrollment_status AS ENUM (
  'active',
  'promoted',
  'transferred',
  'withdrawn',
  'graduated'
);

-- 2. Profiles (linked 1:1 to auth.users; passwords are NEVER stored or readable here)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  role public.user_role NOT NULL DEFAULT 'student',
  staff_duties jsonb NOT NULL DEFAULT '[]'::jsonb,
  preferred_lang public.language_code NOT NULL DEFAULT 'en',
  status public.account_status NOT NULL DEFAULT 'active',
  mfa_enforced boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

-- Automatically enforce MFA flag for admin & bursar
CREATE OR REPLACE FUNCTION public.enforce_role_mfa()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.role IN ('admin', 'bursar') THEN
    NEW.mfa_enforced := true;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_enforce_mfa
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_role_mfa();

-- 3. School Settings (Admin-editable branding, logo_url, placeholders, switches)
CREATE TABLE public.school_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  school_name text NOT NULL DEFAULT 'Raudhatul Iman Academy',
  logo_url text,
  address text NOT NULL DEFAULT '[PLACEHOLDER: School Street Address, City, State]',
  phone text NOT NULL DEFAULT '[PLACEHOLDER: +234 000 000 0000]',
  whatsapp text NOT NULL DEFAULT '[PLACEHOLDER: +234 000 000 0000]',
  email text NOT NULL DEFAULT '[PLACEHOLDER: info@raudhatulimanacademy.edu.ng]',
  admission_prefix text NOT NULL DEFAULT 'RIA',
  restrict_unpaid_results boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.school_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4. Admin-Editable Translations
CREATE TABLE public.translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lang public.language_code NOT NULL,
  key text NOT NULL,
  value text NOT NULL,
  needs_human_review boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lang, key)
);

-- 5. Immutable Audit Logs (append-only)
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id),
  action text NOT NULL,
  table_name text NOT NULL,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.prevent_audit_modification()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is immutable and cannot be modified or deleted';
END;
$$;

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_modification();

-- 6. Academic Structure
CREATE TABLE public.academic_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  name public.term_name NOT NULL,
  start_date date,
  end_date date,
  subject_reg_deadline date,
  is_current boolean NOT NULL DEFAULT false,
  UNIQUE (session_id, name)
);

CREATE TABLE public.sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug public.section_slug NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true
);

INSERT INTO public.sections (slug, name, description) VALUES
  ('western', 'Western Education', 'Structured primary and secondary academic curriculum.'),
  ('islamiyya', 'Islamiyya Section', 'Foundational Islamic studies, Fiqh, Hadith, Seerah, and Arabic.'),
  ('tahfiz', 'Tahfiz Section', 'Guided Qur''an memorisation, revision, and Tajweed mastery.')
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE RESTRICT,
  name text NOT NULL,
  level_order integer NOT NULL DEFAULT 1,
  capacity integer,
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE (section_id, name)
);

CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE RESTRICT,
  class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
  name text NOT NULL,
  code text,
  is_compulsory boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true
);

-- 7. Parents, Students & Admission Number Generator (RIA/YYYY/0001)
CREATE SEQUENCE IF NOT EXISTS public.student_admission_seq START 1;

CREATE TABLE public.parents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE RESTRICT,
  father_name text,
  mother_name text,
  guardian_name text,
  phones jsonb NOT NULL DEFAULT '[]'::jsonb,
  email text,
  occupation text,
  address text,
  relationship text,
  photo_consent boolean NOT NULL DEFAULT false,
  data_consent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE RESTRICT,
  admission_number text NOT NULL UNIQUE,
  full_name text NOT NULL,
  gender text NOT NULL CHECK (gender IN ('male', 'female')),
  dob date,
  photo_url text,
  address text,
  state text,
  lga text,
  nationality text DEFAULT 'Nigerian',
  previous_school text,
  health_notes text,
  emergency_contact jsonb NOT NULL DEFAULT '{}'::jsonb,
  status public.enrollment_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

CREATE OR REPLACE FUNCTION public.generate_admission_number()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  seq_num bigint;
  year_str text;
BEGIN
  IF NEW.admission_number IS NULL OR NEW.admission_number = '' THEN
    seq_num := nextval('public.student_admission_seq');
    year_str := to_char(CURRENT_DATE, 'YYYY');
    NEW.admission_number := 'RIA/' || year_str || '/' || lpad(seq_num::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_students_admission_number
  BEFORE INSERT ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.generate_admission_number();

CREATE TABLE public.student_parents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  parent_id uuid NOT NULL REFERENCES public.parents(id) ON DELETE CASCADE,
  is_primary boolean NOT NULL DEFAULT true,
  UNIQUE (student_id, parent_id)
);

CREATE TABLE public.student_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  status public.enrollment_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, session_id, term_id, section_id)
);

CREATE TABLE public.teacher_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT
);

-- 8. Entrepreneurship Starting Courses (Shop Maker ₦5,000 and Tailor ₦5,000 only)
CREATE TABLE public.entrepreneurship_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL UNIQUE,
  description text,
  fee_kobo bigint NOT NULL CHECK (fee_kobo >= 0),
  capacity integer,
  schedule text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.entrepreneurship_courses (title, description, fee_kobo) VALUES
  ('Shop Maker', 'Practical retail and shop-keeping entrepreneurship training.', 500000),
  ('Tailor', 'Practical tailoring and garment-making entrepreneurship training.', 500000)
ON CONFLICT (title) DO NOTHING;

-- ============================================================================
-- Row-Level Security (RLS) Helpers & Policies
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND status = 'active' LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() = 'admin';
$$;

CREATE OR REPLACE FUNCTION public.is_bursar()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() = 'bursar';
$$;

CREATE OR REPLACE FUNCTION public.is_parent_of(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.student_parents sp
    JOIN public.parents p ON p.id = sp.parent_id
    WHERE sp.student_id = p_student_id
      AND p.profile_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_teacher_of_student(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.student_enrollments se
    JOIN public.teacher_assignments ta
      ON ta.section_id = se.section_id
     AND ta.class_id = se.class_id
     AND ta.session_id = se.session_id
     AND ta.term_id = se.term_id
    WHERE se.student_id = p_student_id
      AND ta.teacher_id = auth.uid()
  );
$$;

-- Enable RLS on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entrepreneurship_courses ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "profiles_self_read" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_admin());
CREATE POLICY "profiles_admin_all" ON public.profiles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- School settings & translations (public read for branding/i18n, Admin write)
CREATE POLICY "school_settings_public_read" ON public.school_settings
  FOR SELECT USING (true);
CREATE POLICY "school_settings_admin_write" ON public.school_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "translations_public_read" ON public.translations
  FOR SELECT USING (true);
CREATE POLICY "translations_admin_write" ON public.translations
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Audit logs (Admin read-only; inserts via service role / triggers)
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs
  FOR SELECT USING (public.is_admin());

-- Academic structure (authenticated read; public read on sections/courses; Admin write)
CREATE POLICY "sessions_read" ON public.academic_sessions FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "sessions_admin" ON public.academic_sessions FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "terms_read" ON public.terms FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "terms_admin" ON public.terms FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "sections_public_read" ON public.sections FOR SELECT USING (true);
CREATE POLICY "sections_admin" ON public.sections FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "classes_read" ON public.classes FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "classes_admin" ON public.classes FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "subjects_read" ON public.subjects FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "subjects_admin" ON public.subjects FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Parents & Students (strict family/role isolation)
CREATE POLICY "parents_read" ON public.parents
  FOR SELECT USING (profile_id = auth.uid() OR public.is_admin() OR public.is_bursar());
CREATE POLICY "parents_admin" ON public.parents
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "students_read" ON public.students
  FOR SELECT USING (
    profile_id = auth.uid()
    OR public.is_admin()
    OR public.is_bursar()
    OR public.is_parent_of(id)
    OR public.is_teacher_of_student(id)
  );
CREATE POLICY "students_admin" ON public.students
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "student_parents_read" ON public.student_parents
  FOR SELECT USING (
    public.is_admin()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "student_parents_admin" ON public.student_parents
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "enrollments_read" ON public.student_enrollments
  FOR SELECT USING (
    public.is_admin()
    OR public.is_bursar()
    OR public.is_parent_of(student_id)
    OR public.is_teacher_of_student(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "enrollments_admin" ON public.student_enrollments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "teacher_assignments_read" ON public.teacher_assignments
  FOR SELECT USING (teacher_id = auth.uid() OR public.is_admin());
CREATE POLICY "teacher_assignments_admin" ON public.teacher_assignments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "courses_public_read" ON public.entrepreneurship_courses
  FOR SELECT USING (true);
CREATE POLICY "courses_admin" ON public.entrepreneurship_courses
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Storage bucket for school branding/logo
INSERT INTO storage.buckets (id, name, public)
VALUES ('school-assets', 'school-assets', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "school_assets_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'school-assets');

CREATE POLICY "school_assets_admin_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'school-assets' AND public.is_admin());

CREATE POLICY "school_assets_admin_update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'school-assets' AND public.is_admin());

CREATE POLICY "school_assets_admin_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'school-assets' AND public.is_admin());
