-- === 0001_phase1_core.sql ===
-- ============================================================================
-- Raudhatul Iman Academy â€” Phase 1 Core Schema, Triggers & Row-Level Security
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

-- 8. Entrepreneurship Starting Courses (Shop Maker â‚¦5,000 and Tailor â‚¦5,000 only)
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

-- === 0002_phase2_cms.sql ===
-- ============================================================================
-- Raudhatul Iman Academy â€” Phase 2 Public Website & CMS Schema
-- ============================================================================

CREATE TABLE public.cms_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subtitle text,
  cta_label text,
  cta_href text,
  image_url text,
  sort_order integer NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cms_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL,
  is_published boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cms_menus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  href text NOT NULL,
  location text NOT NULL DEFAULT 'header' CHECK (location IN ('header', 'footer')),
  sort_order integer NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT true
);

CREATE TABLE public.cms_news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  summary text,
  body text NOT NULL,
  cover_url text,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  author_id uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cms_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  event_date date NOT NULL,
  location text,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cms_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('photo', 'video')),
  url text NOT NULL,
  contains_pupil boolean NOT NULL DEFAULT false,
  student_id uuid REFERENCES public.students(id) ON DELETE SET NULL,
  has_parent_consent boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cms_faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  answer text NOT NULL,
  sort_order integer NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT true
);

CREATE TABLE public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  subject text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.cms_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_news ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Public Read Policies (only published items; media enforces parental consent)
CREATE POLICY "banners_public_read" ON public.cms_banners
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "banners_admin_write" ON public.cms_banners
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "pages_public_read" ON public.cms_pages
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "pages_admin_write" ON public.cms_pages
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "menus_public_read" ON public.cms_menus
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "menus_admin_write" ON public.cms_menus
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "news_public_read" ON public.cms_news
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "news_admin_write" ON public.cms_news
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "events_public_read" ON public.cms_events
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "events_admin_write" ON public.cms_events
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "media_public_read" ON public.cms_media
  FOR SELECT USING (
    public.is_admin()
    OR (
      is_published = true
      AND (contains_pupil = false OR has_parent_consent = true)
    )
  );
CREATE POLICY "media_admin_write" ON public.cms_media
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "faqs_public_read" ON public.cms_faqs
  FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "faqs_admin_write" ON public.cms_faqs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "contact_public_insert" ON public.contact_messages
  FOR INSERT WITH CHECK (true);
CREATE POLICY "contact_admin_read_update" ON public.contact_messages
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Seed default About & FAQ placeholders so pages work out of the box
INSERT INTO public.cms_pages (slug, title, body, is_published) VALUES
  ('about', 'About Raudhatul Iman Academy',
   '## Our History\n[PLACEHOLDER: Add the history of Raudhatul Iman Academy here via Admin Control Centre.]\n\n## Vision\n[PLACEHOLDER: Add the school vision statement.]\n\n## Mission\n[PLACEHOLDER: Add the school mission statement.]',
   true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.cms_faqs (question, answer, sort_order, is_published) VALUES
  ('Can a student join more than one section?',
   'Yes. A student can join Western Education, Islamiyya, Tahfiz, or any combination under one profile and one combined fee account.',
   1, true),
  ('Which entrepreneurship courses are available?',
   'Starting courses are Shop Maker (â‚¦5,000) and Tailor (â‚¦5,000), with additional courses managed by the school Admin.',
   2, true)
ON CONFLICT DO NOTHING;

-- === 0003_phase3_registration.sql ===
-- ============================================================================
-- Raudhatul Iman Academy â€” Phase 3 Registration, Applications & Lifecycle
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

-- === 0004_phase4_academics_attendance.sql ===
-- ============================================================================
-- Raudhatul Iman Academy â€” Phase 4 Academics, Subject Reg, Attendance & Activities
-- ============================================================================

CREATE TYPE public.attendance_status AS ENUM ('present', 'absent', 'late', 'excused');
CREATE TYPE public.leave_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.student_subject_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  status public.application_status NOT NULL DEFAULT 'pending',
  approved_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, subject_id, session_id, term_id)
);

CREATE TABLE public.student_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  attendance_date date NOT NULL DEFAULT CURRENT_DATE,
  status public.attendance_status NOT NULL,
  remarks text,
  marked_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, section_id, attendance_date)
);

CREATE TABLE public.staff_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attendance_date date NOT NULL DEFAULT CURRENT_DATE,
  status public.attendance_status NOT NULL,
  remarks text,
  marked_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_id, attendance_date)
);

CREATE TABLE public.class_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_type text NOT NULL CHECK (activity_type IN ('lesson', 'activity', 'homework', 'behaviour')),
  title text NOT NULL,
  description text NOT NULL,
  due_date date,
  target_student_id uuid REFERENCES public.students(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.timetables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  day_of_week text NOT NULL CHECK (day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')),
  start_time text NOT NULL,
  end_time text NOT NULL,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  teacher_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL
);

CREATE TABLE public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text NOT NULL,
  status public.leave_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  target_role text NOT NULL DEFAULT 'all',
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.student_subject_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Subject registrations: Admin full, Student/Parent insert & read own, Teacher read assigned
CREATE POLICY "subj_reg_read" ON public.student_subject_registrations
  FOR SELECT USING (
    public.is_admin()
    OR public.is_parent_of(student_id)
    OR public.is_teacher_of_student(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "subj_reg_insert" ON public.student_subject_registrations
  FOR INSERT WITH CHECK (
    public.is_admin()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "subj_reg_admin" ON public.student_subject_registrations
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Student attendance: Admin full, Teacher assigned class only, Parent/Student read own
CREATE POLICY "stud_att_read" ON public.student_attendance
  FOR SELECT USING (
    public.is_admin()
    OR public.is_parent_of(student_id)
    OR public.is_teacher_of_student(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "stud_att_write" ON public.student_attendance
  FOR ALL USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_assignments ta
      WHERE ta.teacher_id = auth.uid()
        AND ta.section_id = student_attendance.section_id
        AND ta.class_id = student_attendance.class_id
    )
  ) WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_assignments ta
      WHERE ta.teacher_id = auth.uid()
        AND ta.section_id = student_attendance.section_id
        AND ta.class_id = student_attendance.class_id
    )
  );

-- Staff attendance: Admin full, Staff read own
CREATE POLICY "staff_att_read" ON public.staff_attendance
  FOR SELECT USING (staff_id = auth.uid() OR public.is_admin());
CREATE POLICY "staff_att_admin" ON public.staff_attendance
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Class activities: Admin/Teacher assigned class write, Student/Parent read own class/student
CREATE POLICY "activities_read" ON public.class_activities
  FOR SELECT USING (
    public.is_admin()
    OR teacher_id = auth.uid()
    OR (target_student_id IS NOT NULL AND (public.is_parent_of(target_student_id) OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = target_student_id AND s.profile_id = auth.uid())))
    OR (target_student_id IS NULL AND EXISTS (
      SELECT 1 FROM public.student_enrollments se
      WHERE se.section_id = class_activities.section_id
        AND se.class_id = class_activities.class_id
        AND (public.is_parent_of(se.student_id) OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = se.student_id AND s.profile_id = auth.uid()))
    ))
  );
CREATE POLICY "activities_write" ON public.class_activities
  FOR ALL USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_assignments ta
      WHERE ta.teacher_id = auth.uid()
        AND ta.section_id = class_activities.section_id
        AND ta.class_id = class_activities.class_id
    )
  ) WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.teacher_assignments ta
      WHERE ta.teacher_id = auth.uid()
        AND ta.section_id = class_activities.section_id
        AND ta.class_id = class_activities.class_id
    )
  );

-- Timetables & Announcements
CREATE POLICY "timetables_read" ON public.timetables FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "timetables_admin" ON public.timetables FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "announcements_read" ON public.announcements FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "announcements_admin" ON public.announcements FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Leave requests: Staff/Teacher insert & read own, Admin full
CREATE POLICY "leave_read" ON public.leave_requests FOR SELECT USING (staff_id = auth.uid() OR public.is_admin());
CREATE POLICY "leave_insert" ON public.leave_requests FOR INSERT WITH CHECK (staff_id = auth.uid());
CREATE POLICY "leave_admin" ON public.leave_requests FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- === 0005_phase5_fees_payments.sql ===
-- ============================================================================
-- Raudhatul Iman Academy â€” Phase 5 Fees, Invoices, Payments, Receipts & Reversals
-- ============================================================================

CREATE TYPE public.fee_category AS ENUM (
  'reg_1_section',
  'reg_2_sections',
  'reg_3_sections',
  'returning_student',
  'western',
  'islamiyya',
  'tahfiz',
  'book',
  'other'
);

CREATE TYPE public.invoice_status AS ENUM ('draft', 'issued', 'partial', 'paid', 'void');
CREATE TYPE public.payment_method AS ENUM ('paystack', 'flutterwave', 'cash', 'bank_transfer', 'pos');
CREATE TYPE public.payment_status AS ENUM ('pending', 'verified', 'failed', 'reversed');
CREATE TYPE public.reversal_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.fee_structures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  fee_type public.fee_category NOT NULL,
  custom_name text,
  section_id uuid REFERENCES public.sections(id) ON DELETE SET NULL,
  class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
  amount_kobo bigint NOT NULL CHECK (amount_kobo >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.student_discounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  discount_type text NOT NULL CHECK (discount_type IN ('scholarship', 'sibling', 'custom')),
  amount_kobo bigint NOT NULL CHECK (amount_kobo >= 0),
  reason text NOT NULL,
  approved_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS public.invoice_seq START 1;

CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL UNIQUE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  subtotal_kobo bigint NOT NULL DEFAULT 0,
  discount_kobo bigint NOT NULL DEFAULT 0,
  arrears_kobo bigint NOT NULL DEFAULT 0,
  total_kobo bigint NOT NULL DEFAULT 0,
  paid_kobo bigint NOT NULL DEFAULT 0,
  status public.invoice_status NOT NULL DEFAULT 'issued',
  issued_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, session_id, term_id)
);

CREATE TABLE public.invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  fee_structure_id uuid REFERENCES public.fee_structures(id) ON DELETE SET NULL,
  description text NOT NULL,
  category text NOT NULL,
  amount_kobo bigint NOT NULL CHECK (amount_kobo >= 0),
  is_removed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  method public.payment_method NOT NULL,
  provider_reference text NOT NULL UNIQUE,
  status public.payment_status NOT NULL DEFAULT 'pending',
  received_by uuid REFERENCES public.profiles(id),
  paid_at timestamptz NOT NULL DEFAULT now(),
  raw_webhook jsonb
);

CREATE TABLE public.payment_reversals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  reason text NOT NULL,
  status public.reversal_status NOT NULL DEFAULT 'pending',
  requested_by uuid NOT NULL REFERENCES public.profiles(id),
  approved_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

CREATE SEQUENCE IF NOT EXISTS public.receipt_seq START 1;

CREATE TABLE public.receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number text NOT NULL UNIQUE,
  payment_id uuid NOT NULL UNIQUE REFERENCES public.payments(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  qr_verification_token text NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent deletion of payments and receipts
CREATE OR REPLACE FUNCTION public.prevent_financial_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Payments and receipts cannot be deleted; use payment_reversals instead';
END;
$$;

CREATE TRIGGER trg_payments_no_delete
  BEFORE DELETE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.prevent_financial_delete();

CREATE TRIGGER trg_receipts_no_delete
  BEFORE DELETE ON public.receipts
  FOR EACH ROW EXECUTE FUNCTION public.prevent_financial_delete();

-- Enable RLS
ALTER TABLE public.fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_discounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_reversals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "fee_structures_read" ON public.fee_structures FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "fee_structures_admin" ON public.fee_structures FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "discounts_read" ON public.student_discounts
  FOR SELECT USING (public.is_admin() OR public.is_bursar() OR public.is_parent_of(student_id));
CREATE POLICY "discounts_admin" ON public.student_discounts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "invoices_read" ON public.invoices
  FOR SELECT USING (
    public.is_admin()
    OR public.is_bursar()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "invoices_write" ON public.invoices
  FOR ALL USING (public.is_admin() OR public.is_bursar()) WITH CHECK (public.is_admin() OR public.is_bursar());

CREATE POLICY "invoice_items_read" ON public.invoice_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = invoice_id
        AND (public.is_admin() OR public.is_bursar() OR public.is_parent_of(i.student_id) OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = i.student_id AND s.profile_id = auth.uid()))
    )
  );
CREATE POLICY "invoice_items_write" ON public.invoice_items
  FOR ALL USING (public.is_admin() OR public.is_bursar()) WITH CHECK (public.is_admin() OR public.is_bursar());

CREATE POLICY "payments_read" ON public.payments
  FOR SELECT USING (
    public.is_admin()
    OR public.is_bursar()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "payments_insert" ON public.payments
  FOR INSERT WITH CHECK (public.is_admin() OR public.is_bursar());

CREATE POLICY "reversals_read" ON public.payment_reversals
  FOR SELECT USING (public.is_admin() OR public.is_bursar());
CREATE POLICY "reversals_bursar_insert" ON public.payment_reversals
  FOR INSERT WITH CHECK (public.is_admin() OR public.is_bursar());
CREATE POLICY "reversals_admin_update" ON public.payment_reversals
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "receipts_read" ON public.receipts
  FOR SELECT USING (
    public.is_admin()
    OR public.is_bursar()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "receipts_write" ON public.receipts
  FOR INSERT WITH CHECK (public.is_admin() OR public.is_bursar());

-- === 0006_phase6_results_tahfiz.sql ===
-- ============================================================================
-- Raudhatul Iman Academy â€” Phase 6 Results, Report Cards & Tahfiz Tracking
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
  report_header_ar text DEFAULT 'ØªÙ‚Ø±ÙŠØ± Ø§Ù„Ø¯Ø±Ø¬Ø§Øª Ø§Ù„Ø£ÙƒØ§Ø¯ÙŠÙ…ÙŠØ©',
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

-- === 0007_phase7_entrepreneurship.sql ===
-- ============================================================================
-- Raudhatul Iman Academy â€” Phase 7 Entrepreneurship Courses, Progress & Certificates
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

-- === 0008_phase8_chat_notifications_vacancies.sql ===
-- ============================================================================
-- Raudhatul Iman Academy â€” Phase 8 Chat, Notifications & Staff Vacancies
-- ============================================================================

CREATE TYPE public.vacancy_app_status AS ENUM (
  'submitted',
  'shortlisted',
  'interview',
  'hired',
  'rejected'
);

-- 1. Child-Safe Chat (No student-to-student; no delete by participants)
CREATE TABLE public.chat_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id uuid REFERENCES public.students(id) ON DELETE CASCADE,
  subject text NOT NULL DEFAULT 'General',
  is_locked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (parent_id IS NOT NULL OR student_id IS NOT NULL)
);

CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.chat_threads(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  body text NOT NULL,
  attachment_url text,
  is_reported boolean NOT NULL DEFAULT false,
  reported_by uuid REFERENCES public.profiles(id),
  report_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent any participant (or anyone) from deleting chat history
CREATE OR REPLACE FUNCTION public.prevent_chat_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Chat history cannot be erased for child safety and audit compliance';
END;
$$;

CREATE TRIGGER trg_chat_messages_no_delete
  BEFORE DELETE ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.prevent_chat_delete();

-- 2. In-App Notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('fees', 'results', 'attendance', 'messages', 'news', 'general')),
  title text NOT NULL,
  body text NOT NULL,
  channel text NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email', 'sms', 'whatsapp')),
  is_read boolean NOT NULL DEFAULT false,
  link text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Staff Vacancies & CV Applications
CREATE TABLE public.staff_vacancies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  department text NOT NULL,
  description text NOT NULL,
  requirements text,
  deadline date,
  is_open boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.vacancy_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vacancy_id uuid NOT NULL REFERENCES public.staff_vacancies(id) ON DELETE CASCADE,
  applicant_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  cv_url text NOT NULL,
  cover_note text,
  status public.vacancy_app_status NOT NULL DEFAULT 'submitted',
  reviewed_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Storage bucket for CVs and safe chat attachments (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('private-docs', 'private-docs', false)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS
ALTER TABLE public.chat_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_vacancies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vacancy_applications ENABLE ROW LEVEL SECURITY;

-- Chat threads: staff, parent, student's parent, student, or Admin
CREATE POLICY "chat_threads_read" ON public.chat_threads
  FOR SELECT USING (
    public.is_admin()
    OR staff_id = auth.uid()
    OR parent_id = auth.uid()
    OR (student_id IS NOT NULL AND (
      public.is_parent_of(student_id)
      OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
    ))
  );

CREATE POLICY "chat_threads_insert" ON public.chat_threads
  FOR INSERT WITH CHECK (
    public.is_admin()
    OR staff_id = auth.uid()
    OR parent_id = auth.uid()
    OR (student_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid()))
  );

-- Chat messages: read/insert by thread participants + parents of student + Admin; report update allowed; NO delete
CREATE POLICY "chat_messages_read" ON public.chat_messages
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.chat_threads ct
      WHERE ct.id = chat_messages.thread_id
        AND (
          ct.staff_id = auth.uid()
          OR ct.parent_id = auth.uid()
          OR (ct.student_id IS NOT NULL AND (
            public.is_parent_of(ct.student_id)
            OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = ct.student_id AND s.profile_id = auth.uid())
          ))
        )
    )
  );

CREATE POLICY "chat_messages_insert" ON public.chat_messages
  FOR INSERT WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.chat_threads ct
      WHERE ct.id = chat_messages.thread_id
        AND ct.is_locked = false
        AND (
          ct.staff_id = auth.uid()
          OR ct.parent_id = auth.uid()
          OR (ct.student_id IS NOT NULL AND (
            public.is_parent_of(ct.student_id)
            OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = ct.student_id AND s.profile_id = auth.uid())
          ))
        )
    )
  );

CREATE POLICY "chat_messages_report" ON public.chat_messages
  FOR UPDATE USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.chat_threads ct
      WHERE ct.id = chat_messages.thread_id
        AND (ct.staff_id = auth.uid() OR ct.parent_id = auth.uid() OR (ct.student_id IS NOT NULL AND public.is_parent_of(ct.student_id)))
    )
  );

-- Notifications: user reads/marks own read; Admin/server inserts
CREATE POLICY "notifications_own" ON public.notifications
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Vacancies: public read open; Admin write; public insert application
CREATE POLICY "vacancies_public_read" ON public.staff_vacancies
  FOR SELECT USING (is_open = true OR public.is_admin());
CREATE POLICY "vacancies_admin_write" ON public.staff_vacancies
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "vacancy_apps_public_insert" ON public.vacancy_applications
  FOR INSERT WITH CHECK (status = 'submitted');
CREATE POLICY "vacancy_apps_admin" ON public.vacancy_applications
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- === 0009_phase10_enhancements.sql ===
-- ============================================================================
-- Raudhatul Iman Academy â€” Phase 10 Enhancements:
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

-- === 0010_phase11_portals_leadership.sql ===
-- ============================================================================
-- Raudhatul Iman Academy â€” Phase 11:
-- 1. Extended student lifecycle statuses (new, returning, suspended)
-- 2. Super Admin-editable Student Dashboard configuration
-- 3. School Leadership & Ranks Portfolio (Head Mistress, Bursar, Exam Officer, etc.)
-- ============================================================================

-- 1. Extend enrollment_status enum safely
ALTER TYPE public.enrollment_status ADD VALUE IF NOT EXISTS 'new';
ALTER TYPE public.enrollment_status ADD VALUE IF NOT EXISTS 'returning';
ALTER TYPE public.enrollment_status ADD VALUE IF NOT EXISTS 'suspended';

-- 2. Student Dashboard Config (Super Admin editable)
CREATE TABLE IF NOT EXISTS public.student_dashboard_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  dashboard_title text NOT NULL DEFAULT 'Student Dashboard',
  welcome_note text NOT NULL DEFAULT 'Welcome to your Raudhatul Iman Academy Student Portal.',
  registration_guide_url text,
  clearance_guide_url text,
  handbook_url text,
  exam_regulation_url text,
  show_attendance boolean NOT NULL DEFAULT true,
  show_activities boolean NOT NULL DEFAULT true,
  show_report_card boolean NOT NULL DEFAULT true,
  show_entrepreneurship boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.student_dashboard_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.student_dashboard_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sdc_read" ON public.student_dashboard_config;
CREATE POLICY "sdc_read" ON public.student_dashboard_config
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "sdc_admin_write" ON public.student_dashboard_config;
CREATE POLICY "sdc_admin_write" ON public.student_dashboard_config
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 3. School Leadership & Ranks Portfolio (displayed on Home Dashboard)
CREATE TABLE IF NOT EXISTS public.school_leadership (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  rank_title text NOT NULL,
  department text,
  photo_url text,
  bio text,
  sort_order integer NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.school_leadership ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "leadership_public_read" ON public.school_leadership;
CREATE POLICY "leadership_public_read" ON public.school_leadership
  FOR SELECT USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "leadership_admin_write" ON public.school_leadership;
CREATE POLICY "leadership_admin_write" ON public.school_leadership
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Starter School Ranks (placeholders â€” Super Admin edits names/photos/bios)
INSERT INTO public.school_leadership (full_name, rank_title, department, bio, sort_order, is_published)
SELECT * FROM (VALUES
  ('[PLACEHOLDER: Head Mistress Name]', 'Head Mistress', 'School Administration', 'Oversees academic standards, pupil welfare, and day-to-day school leadership.', 1, true),
  ('[PLACEHOLDER: Bursar Name]', 'Bursar', 'Finance & Accounts', 'Manages school fees, invoices, receipts, and financial reporting.', 2, true),
  ('[PLACEHOLDER: Examination Officer Name]', 'Examination Officer', 'Academic Assessment', 'Coordinates examinations, continuous assessments, grading, and report cards.', 3, true),
  ('[PLACEHOLDER: Director of Islamiyya Name]', 'Director of Islamiyya', 'Islamiyya Section', 'Leads Fiqh, Hadith, Seerah, Aqeedah, and Arabic language programmes.', 4, true),
  ('[PLACEHOLDER: Director of Tahfiz Name]', 'Director of Tahfiz', 'Tahfiz Section', 'Guides Qur''an memorisation, revision schedules, and Tajweed excellence.', 5, true),
  ('[PLACEHOLDER: Admissions Officer Name]', 'Admissions Officer', 'Admissions & Records', 'Handles student enquiries, registration, and placement across all sections.', 6, true),
  ('[PLACEHOLDER: Entrepreneurship Coordinator Name]', 'Entrepreneurship Coordinator', 'Skills & Vocational Training', 'Coordinates Shop Maker, Tailor, and practical entrepreneurship courses.', 7, true)
) AS v(full_name, rank_title, department, bio, sort_order, is_published)
WHERE NOT EXISTS (SELECT 1 FROM public.school_leadership);

-- === 0011_phase12_avatars.sql ===
-- Phase 12: Add avatar_url on profiles for Staff, Parent, and Student profile pictures
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url text;

-- Ensure school-assets bucket exists and is public for avatars/logos
INSERT INTO storage.buckets (id, name, public)
VALUES ('school-assets', 'school-assets', true)
ON CONFLICT (id) DO NOTHING;

-- === 0012_phase13_activity_attachments.sql ===
-- Phase 13: Add attachment support for Lesson Records, Homework, and Remarks (Word, PDF, any format)
ALTER TABLE public.class_activities
  ADD COLUMN IF NOT EXISTS attachment_url text,
  ADD COLUMN IF NOT EXISTS attachment_name text;

-- Ensure school-assets bucket exists and is public for downloadable attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('school-assets', 'school-assets', true)
ON CONFLICT (id) DO NOTHING;

-- === 0013_multi_role_appointments.sql ===
-- Phase 1 (Upgrade): Multi-role appointments (one account, combined portal, full history)
CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin', 'bursar', 'teacher', 'staff', 'facilitator', 'parent', 'student')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  notes text,
  assigned_by uuid REFERENCES public.profiles(id),
  ended_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_active ON public.user_roles(user_id, status) WHERE status = 'active';

-- Backfill existing profiles.role as active appointments (idempotent)
INSERT INTO public.user_roles (user_id, role, status, notes)
SELECT p.id, p.role::text, 'active', 'Backfilled from primary profile role'
FROM public.profiles p
WHERE p.role IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = p.id AND ur.role = p.role::text AND ur.status = 'active'
  );

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own appointments" ON public.user_roles;
CREATE POLICY "Users can view own appointments"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all appointments" ON public.user_roles;
CREATE POLICY "Admins can view all appointments"
  ON public.user_roles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin' AND p.status = 'active'
    )
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role = 'admin' AND ur.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Admins can manage appointments" ON public.user_roles;
CREATE POLICY "Admins can manage appointments"
  ON public.user_roles FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin' AND p.status = 'active'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin' AND p.status = 'active'
    )
  );

-- === 0014_registration_agreement_capacity.sql ===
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
  'Raudhatul Iman Academy â€” Parent & Student Registration Agreement',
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

-- === 0015_admin_archive_and_visibility.sql ===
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

-- === 0016_class_groups_livekit.sql ===
-- Phase 4: Assigned-only Moderated Class Groups & LiveKit Online Sessions
CREATE TABLE IF NOT EXISTS public.class_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  section_id uuid REFERENCES public.sections(id) ON DELETE CASCADE,
  class_id uuid REFERENCES public.classes(id) ON DELETE CASCADE,
  created_by uuid REFERENCES public.profiles(id),
  is_moderated boolean NOT NULL DEFAULT true,
  allow_pupil_to_pupil_dm boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.class_group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.class_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role text NOT NULL DEFAULT 'member' CHECK (member_role IN ('moderator', 'teacher', 'parent', 'student')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.group_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.class_groups(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id),
  body text NOT NULL,
  is_reported boolean NOT NULL DEFAULT false,
  report_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.live_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  session_type text NOT NULL DEFAULT 'class' CHECK (session_type IN ('class', 'parent_meeting')),
  room_name text NOT NULL UNIQUE,
  section_id uuid REFERENCES public.sections(id),
  class_id uuid REFERENCES public.classes(id),
  host_id uuid NOT NULL REFERENCES public.profiles(id),
  scheduled_for timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'ended')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.class_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members or admins view class groups" ON public.class_groups;
CREATE POLICY "Members or admins view class groups"
  ON public.class_groups FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.class_group_members m WHERE m.group_id = id AND m.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

DROP POLICY IF EXISTS "Admins manage class groups" ON public.class_groups;
CREATE POLICY "Admins manage class groups"
  ON public.class_groups FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Members or admins view group members" ON public.class_group_members;
CREATE POLICY "Members or admins view group members"
  ON public.class_group_members FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.class_group_members m2 WHERE m2.group_id = group_id AND m2.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

DROP POLICY IF EXISTS "Members or admins read group messages" ON public.group_messages;
CREATE POLICY "Members or admins read group messages"
  ON public.group_messages FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.class_group_members m WHERE m.group_id = group_id AND m.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

DROP POLICY IF EXISTS "Members post group messages" ON public.group_messages;
CREATE POLICY "Members post group messages"
  ON public.group_messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.class_group_members m WHERE m.group_id = group_id AND m.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Authenticated view assigned live sessions" ON public.live_sessions;
CREATE POLICY "Authenticated view assigned live sessions"
  ON public.live_sessions FOR SELECT
  USING (
    host_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    OR EXISTS (SELECT 1 FROM public.teacher_assignments ta WHERE ta.teacher_id = auth.uid() AND ta.class_id = live_sessions.class_id)
    OR EXISTS (SELECT 1 FROM public.student_enrollments se JOIN public.students s ON s.id = se.student_id WHERE s.profile_id = auth.uid() AND se.class_id = live_sessions.class_id)
  );

-- === 0017_special_features.sql ===
-- Phase 5: Musabaqa, QR ID Cards/Certificates, Badges, Awards, Elections, Reminders, Annual Highlights
CREATE TABLE IF NOT EXISTS public.musabaqa_competitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL,
  event_date date,
  rankings_released boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.musabaqa_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id uuid NOT NULL REFERENCES public.musabaqa_competitions(id) ON DELETE CASCADE,
  contestant_name text NOT NULL,
  section_name text,
  judge_name text,
  tajweed_score numeric(5,2) NOT NULL DEFAULT 0,
  memorization_score numeric(5,2) NOT NULL DEFAULT 0,
  voice_score numeric(5,2) NOT NULL DEFAULT 0,
  total_score numeric(6,2) GENERATED ALWAYS AS (tajweed_score + memorization_score + voice_score) STORED,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.qr_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  holder_name text NOT NULL,
  credential_type text NOT NULL CHECK (credential_type IN ('student_id', 'staff_id', 'certificate')),
  issued_date date NOT NULL DEFAULT CURRENT_DATE,
  is_valid boolean NOT NULL DEFAULT true,
  profile_id uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.recognition_awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  award_type text NOT NULL CHECK (award_type IN ('student_of_month', 'staff_of_month', 'badge')),
  recipient_name text NOT NULL,
  badge_title text NOT NULL,
  period_label text NOT NULL,
  notes text,
  is_published boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prefect_elections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  position text NOT NULL,
  is_open boolean NOT NULL DEFAULT false,
  results_published boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prefect_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES public.prefect_elections(id) ON DELETE CASCADE,
  candidate_name text NOT NULL,
  manifesto text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Secret ballot: voter_hash records eligibility without linking who voted for whom
CREATE TABLE IF NOT EXISTS public.prefect_voter_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES public.prefect_elections(id) ON DELETE CASCADE,
  voter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  voted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (election_id, voter_id)
);

CREATE TABLE IF NOT EXISTS public.prefect_ballots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES public.prefect_elections(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES public.prefect_candidates(id) ON DELETE CASCADE,
  cast_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.messaging_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL CHECK (channel IN ('whatsapp', 'sms')),
  audience text NOT NULL,
  message_body text NOT NULL,
  recipient_count integer NOT NULL DEFAULT 0,
  estimated_cost_naira numeric(12,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'queued', 'sent')),
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.musabaqa_competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.musabaqa_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recognition_awards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prefect_elections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prefect_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prefect_voter_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prefect_ballots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messaging_campaigns ENABLE ROW LEVEL SECURITY;

-- Public check shows ONLY name, type, date and validity (enforced in query & page)
DROP POLICY IF EXISTS "Public verify QR credentials" ON public.qr_credentials;
CREATE POLICY "Public verify QR credentials"
  ON public.qr_credentials FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read released musabaqa" ON public.musabaqa_competitions;
CREATE POLICY "Public read released musabaqa"
  ON public.musabaqa_competitions FOR SELECT
  USING (rankings_released = true OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Public read released musabaqa entries" ON public.musabaqa_entries;
CREATE POLICY "Public read released musabaqa entries"
  ON public.musabaqa_entries FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.musabaqa_competitions c
      WHERE c.id = competition_id AND (c.rankings_released = true OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  );

DROP POLICY IF EXISTS "Public read published awards" ON public.recognition_awards;
CREATE POLICY "Public read published awards"
  ON public.recognition_awards FOR SELECT
  USING (is_published = true OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Admins manage special tables" ON public.messaging_campaigns;
CREATE POLICY "Admins manage special tables"
  ON public.messaging_campaigns FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

-- === 0018_applicant_interviews.sql ===
-- Part 1: Applicant Interview Scheduling (Student Registration & Staff Vacancies)

ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS require_student_interview boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS require_staff_interview boolean NOT NULL DEFAULT true;

-- Safely extend application_status enum for student admissions
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'application_status') THEN
    ALTER TYPE public.application_status ADD VALUE IF NOT EXISTS 'interview_scheduled';
    ALTER TYPE public.application_status ADD VALUE IF NOT EXISTS 'interview_completed';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.applicant_interviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_type text NOT NULL CHECK (application_type IN ('student', 'staff')),
  application_id uuid NOT NULL,
  applicant_name text NOT NULL,
  applicant_email text NOT NULL,
  parent_email text,
  scheduled_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 30 CHECK (duration_minutes >= 10 AND duration_minutes <= 240),
  venue_or_link text NOT NULL,
  what_to_bring text,
  contact_info text,
  panel_staff_ids uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'reschedule_requested', 'cancelled')),
  applicant_response text NOT NULL DEFAULT 'pending' CHECK (applicant_response IN ('pending', 'confirmed', 'reschedule_requested')),
  reschedule_reason text,
  requested_new_time text,
  response_token text NOT NULL UNIQUE,
  -- Private outcome & notes: ONLY Admin and assigned panel_staff_ids can read/write
  outcome text CHECK (outcome IS NULL OR outcome IN ('recommended', 'not_recommended', 'needs_followup')),
  private_notes text,
  recorded_by uuid REFERENCES public.profiles(id),
  recorded_at timestamptz,
  reminder_24h_sent_at timestamptz,
  reminder_day_sent_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent two active interviews in the exact same time slot
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_interview_slot
  ON public.applicant_interviews (scheduled_at)
  WHERE status IN ('scheduled', 'reschedule_requested');

CREATE INDEX IF NOT EXISTS idx_interviews_app ON public.applicant_interviews(application_type, application_id);
CREATE INDEX IF NOT EXISTS idx_interviews_panel ON public.applicant_interviews USING GIN (panel_staff_ids);

CREATE TABLE IF NOT EXISTS public.interview_email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_key text NOT NULL CHECK (template_key IN ('scheduled', 'rescheduled', 'reminder_24h', 'reminder_day')),
  locale text NOT NULL CHECK (locale IN ('en', 'ha', 'ar')),
  subject text NOT NULL,
  body text NOT NULL,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (template_key, locale)
);

INSERT INTO public.interview_email_templates (template_key, locale, subject, body)
VALUES
  ('scheduled', 'en', 'Raudhatul Iman Academy â€” Interview Scheduled',
   E'Assalamu Alaikum {{applicant_name}},\n\nYour interview with Raudhatul Iman Academy has been scheduled:\n- Date & Time: {{date_time}}\n- Venue / Meeting Link: {{venue_or_link}}\n- What to Bring: {{what_to_bring}}\n- Contact: {{contact_info}}\n\nConfirm attendance or request a new time here: {{response_link}}'),
  ('scheduled', 'ha', 'Raudhatul Iman Academy â€” An Tsara Lokacin Tattaunawa (Interview) [Review needed]',
   E'Assalamu Alaikum {{applicant_name}},\n\nAn tsara lokacin tattaunawar ku da Raudhatul Iman Academy:\n- Rana da Lokaci: {{date_time}}\n- Wuri / Link: {{venue_or_link}}\n- Abin da za a zo da shi: {{what_to_bring}}\n- Tuntuba: {{contact_info}}\n\nTabbatar da zuwa ko neman sauyin lokaci: {{response_link}}'),
  ('scheduled', 'ar', 'Ø£ÙƒØ§Ø¯ÙŠÙ…ÙŠØ© Ø±ÙˆØ¶Ø© Ø§Ù„Ø¥ÙŠÙ…Ø§Ù† â€” ØªØ­Ø¯ÙŠØ¯ Ù…ÙˆØ¹Ø¯ Ø§Ù„Ù…Ù‚Ø§Ø¨Ù„Ø© [Review needed]',
   E'Ø§Ù„Ø³Ù„Ø§Ù… Ø¹Ù„ÙŠÙƒÙ… {{applicant_name}}ØŒ\n\nØªÙ… ØªØ­Ø¯ÙŠØ¯ Ù…ÙˆØ¹Ø¯ Ù…Ù‚Ø§Ø¨Ù„ØªÙƒÙ… ÙÙŠ Ø£ÙƒØ§Ø¯ÙŠÙ…ÙŠØ© Ø±ÙˆØ¶Ø© Ø§Ù„Ø¥ÙŠÙ…Ø§Ù†:\n- Ø§Ù„ØªØ§Ø±ÙŠØ® ÙˆØ§Ù„ÙˆÙ‚Øª: {{date_time}}\n- Ø§Ù„Ù…ÙƒØ§Ù† / Ø§Ù„Ø±Ø§Ø¨Ø·: {{venue_or_link}}\n- Ø§Ù„Ù…Ø³ØªÙ†Ø¯Ø§Øª Ø§Ù„Ù…Ø·Ù„ÙˆØ¨Ø©: {{what_to_bring}}\n- Ù„Ù„ØªÙˆØ§ØµÙ„: {{contact_info}}\n\nÙ„ØªØ£ÙƒÙŠØ¯ Ø§Ù„Ø­Ø¶ÙˆØ± Ø£Ùˆ Ø·Ù„Ø¨ ØªØºÙŠÙŠØ± Ø§Ù„Ù…ÙˆØ¹Ø¯: {{response_link}}'),
  ('rescheduled', 'en', 'Raudhatul Iman Academy â€” Interview Rescheduled',
   E'Assalamu Alaikum {{applicant_name}},\n\nYour interview has been rescheduled:\n- New Date & Time: {{date_time}}\n- Venue / Meeting Link: {{venue_or_link}}\n- What to Bring: {{what_to_bring}}\n- Contact: {{contact_info}}\n\nConfirm attendance here: {{response_link}}'),
  ('rescheduled', 'ha', 'Raudhatul Iman Academy â€” An Sauya Lokacin Tattaunawa [Review needed]',
   E'Assalamu Alaikum {{applicant_name}},\n\nAn sauya lokacin tattaunawar ku:\n- Sabon Lokaci: {{date_time}}\n- Wuri / Link: {{venue_or_link}}\n- Tuntuba: {{contact_info}}\n\nTabbatar da zuwa: {{response_link}}'),
  ('rescheduled', 'ar', 'Ø£ÙƒØ§Ø¯ÙŠÙ…ÙŠØ© Ø±ÙˆØ¶Ø© Ø§Ù„Ø¥ÙŠÙ…Ø§Ù† â€” Ø¥Ø¹Ø§Ø¯Ø© Ø¬Ø¯ÙˆÙ„Ø© Ø§Ù„Ù…Ù‚Ø§Ø¨Ù„Ø© [Review needed]',
   E'Ø§Ù„Ø³Ù„Ø§Ù… Ø¹Ù„ÙŠÙƒÙ… {{applicant_name}}ØŒ\n\nØªÙ…Øª Ø¥Ø¹Ø§Ø¯Ø© Ø¬Ø¯ÙˆÙ„Ø© Ù…Ù‚Ø§Ø¨Ù„ØªÙƒÙ…:\n- Ø§Ù„Ù…ÙˆØ¹Ø¯ Ø§Ù„Ø¬Ø¯ÙŠØ¯: {{date_time}}\n- Ø§Ù„Ù…ÙƒØ§Ù† / Ø§Ù„Ø±Ø§Ø¨Ø·: {{venue_or_link}}\n- Ù„Ù„ØªÙˆØ§ØµÙ„: {{contact_info}}\n\nØªØ£ÙƒÙŠØ¯ Ø§Ù„Ø­Ø¶ÙˆØ±: {{response_link}}'),
  ('reminder_24h', 'en', 'Reminder: Interview Tomorrow â€” Raudhatul Iman Academy',
   E'Assalamu Alaikum {{applicant_name}},\n\nThis is a 24-hour reminder for your interview tomorrow:\n- Date & Time: {{date_time}}\n- Venue / Link: {{venue_or_link}}\n- What to Bring: {{what_to_bring}}\n- Contact: {{contact_info}}'),
  ('reminder_24h', 'ha', 'Tunatarwa: Tattaunawa Gobe â€” Raudhatul Iman Academy [Review needed]',
   E'Assalamu Alaikum {{applicant_name}},\n\nTunatarwa ce ta sa''o''i 24 don tattaunawar ku gobe:\n- Lokaci: {{date_time}}\n- Wuri / Link: {{venue_or_link}}'),
  ('reminder_24h', 'ar', 'ØªØ°ÙƒÙŠØ±: Ù…Ù‚Ø§Ø¨Ù„ØªÙƒÙ… ØºØ¯Ø§Ù‹ â€” Ø£ÙƒØ§Ø¯ÙŠÙ…ÙŠØ© Ø±ÙˆØ¶Ø© Ø§Ù„Ø¥ÙŠÙ…Ø§Ù† [Review needed]',
   E'Ø§Ù„Ø³Ù„Ø§Ù… Ø¹Ù„ÙŠÙƒÙ… {{applicant_name}}ØŒ\n\nØªØ°ÙƒÙŠØ± Ù‚Ø¨Ù„ 24 Ø³Ø§Ø¹Ø© Ø¨Ù…ÙˆØ¹Ø¯ Ù…Ù‚Ø§Ø¨Ù„ØªÙƒÙ… ØºØ¯Ø§Ù‹:\n- Ø§Ù„ØªØ§Ø±ÙŠØ® ÙˆØ§Ù„ÙˆÙ‚Øª: {{date_time}}\n- Ø§Ù„Ù…ÙƒØ§Ù† / Ø§Ù„Ø±Ø§Ø¨Ø·: {{venue_or_link}}'),
  ('reminder_day', 'en', 'Today: Your Interview at Raudhatul Iman Academy',
   E'Assalamu Alaikum {{applicant_name}},\n\nYour interview is scheduled for today:\n- Time: {{date_time}}\n- Venue / Link: {{venue_or_link}}\n- What to Bring: {{what_to_bring}}\n- Contact: {{contact_info}}'),
  ('reminder_day', 'ha', 'Yau: Tattaunawar ku a Raudhatul Iman Academy [Review needed]',
   E'Assalamu Alaikum {{applicant_name}},\n\nTattaunawar ku tana nan yau:\n- Lokaci: {{date_time}}\n- Wuri / Link: {{venue_or_link}}'),
  ('reminder_day', 'ar', 'Ø§Ù„ÙŠÙˆÙ…: Ù…ÙˆØ¹Ø¯ Ù…Ù‚Ø§Ø¨Ù„ØªÙƒÙ… ÙÙŠ Ø£ÙƒØ§Ø¯ÙŠÙ…ÙŠØ© Ø±ÙˆØ¶Ø© Ø§Ù„Ø¥ÙŠÙ…Ø§Ù† [Review needed]',
   E'Ø§Ù„Ø³Ù„Ø§Ù… Ø¹Ù„ÙŠÙƒÙ… {{applicant_name}}ØŒ\n\nÙ…ÙˆØ¹Ø¯ Ù…Ù‚Ø§Ø¨Ù„ØªÙƒÙ… Ø§Ù„ÙŠÙˆÙ…:\n- Ø§Ù„ÙˆÙ‚Øª: {{date_time}}\n- Ø§Ù„Ù…ÙƒØ§Ù† / Ø§Ù„Ø±Ø§Ø¨Ø·: {{venue_or_link}}')
ON CONFLICT (template_key, locale) DO NOTHING;

ALTER TABLE public.applicant_interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_email_templates ENABLE ROW LEVEL SECURITY;

-- Strict RLS: ONLY Admin and assigned panel members can read interviews & private notes
DROP POLICY IF EXISTS "Admin and panel read interviews" ON public.applicant_interviews;
CREATE POLICY "Admin and panel read interviews"
  ON public.applicant_interviews FOR SELECT
  USING (
    auth.uid() = ANY(panel_staff_ids)
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin' AND p.status = 'active')
  );

DROP POLICY IF EXISTS "Admin and panel update interview notes" ON public.applicant_interviews;
CREATE POLICY "Admin and panel update interview notes"
  ON public.applicant_interviews FOR UPDATE
  USING (
    auth.uid() = ANY(panel_staff_ids)
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin' AND p.status = 'active')
  )
  WITH CHECK (
    auth.uid() = ANY(panel_staff_ids)
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin' AND p.status = 'active')
  );

DROP POLICY IF EXISTS "Admin insert or delete interviews" ON public.applicant_interviews;
CREATE POLICY "Admin insert or delete interviews"
  ON public.applicant_interviews FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin' AND p.status = 'active'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin' AND p.status = 'active'));

DROP POLICY IF EXISTS "Admins manage interview templates" ON public.interview_email_templates;
CREATE POLICY "Admins manage interview templates"
  ON public.interview_email_templates FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin' AND p.status = 'active'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin' AND p.status = 'active'));

