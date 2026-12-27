-- ============================================================================
-- Raudhatul Iman Academy — Phase 11:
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

-- Starter School Ranks (placeholders — Super Admin edits names/photos/bios)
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
