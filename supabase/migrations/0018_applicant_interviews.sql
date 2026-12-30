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
  ('scheduled', 'en', 'Raudhatul Iman Academy — Interview Scheduled',
   E'Assalamu Alaikum {{applicant_name}},\n\nYour interview with Raudhatul Iman Academy has been scheduled:\n- Date & Time: {{date_time}}\n- Venue / Meeting Link: {{venue_or_link}}\n- What to Bring: {{what_to_bring}}\n- Contact: {{contact_info}}\n\nConfirm attendance or request a new time here: {{response_link}}'),
  ('scheduled', 'ha', 'Raudhatul Iman Academy — An Tsara Lokacin Tattaunawa (Interview) [Review needed]',
   E'Assalamu Alaikum {{applicant_name}},\n\nAn tsara lokacin tattaunawar ku da Raudhatul Iman Academy:\n- Rana da Lokaci: {{date_time}}\n- Wuri / Link: {{venue_or_link}}\n- Abin da za a zo da shi: {{what_to_bring}}\n- Tuntuba: {{contact_info}}\n\nTabbatar da zuwa ko neman sauyin lokaci: {{response_link}}'),
  ('scheduled', 'ar', 'أكاديمية روضة الإيمان — تحديد موعد المقابلة [Review needed]',
   E'السلام عليكم {{applicant_name}}،\n\nتم تحديد موعد مقابلتكم في أكاديمية روضة الإيمان:\n- التاريخ والوقت: {{date_time}}\n- المكان / الرابط: {{venue_or_link}}\n- المستندات المطلوبة: {{what_to_bring}}\n- للتواصل: {{contact_info}}\n\nلتأكيد الحضور أو طلب تغيير الموعد: {{response_link}}'),
  ('rescheduled', 'en', 'Raudhatul Iman Academy — Interview Rescheduled',
   E'Assalamu Alaikum {{applicant_name}},\n\nYour interview has been rescheduled:\n- New Date & Time: {{date_time}}\n- Venue / Meeting Link: {{venue_or_link}}\n- What to Bring: {{what_to_bring}}\n- Contact: {{contact_info}}\n\nConfirm attendance here: {{response_link}}'),
  ('rescheduled', 'ha', 'Raudhatul Iman Academy — An Sauya Lokacin Tattaunawa [Review needed]',
   E'Assalamu Alaikum {{applicant_name}},\n\nAn sauya lokacin tattaunawar ku:\n- Sabon Lokaci: {{date_time}}\n- Wuri / Link: {{venue_or_link}}\n- Tuntuba: {{contact_info}}\n\nTabbatar da zuwa: {{response_link}}'),
  ('rescheduled', 'ar', 'أكاديمية روضة الإيمان — إعادة جدولة المقابلة [Review needed]',
   E'السلام عليكم {{applicant_name}}،\n\nتمت إعادة جدولة مقابلتكم:\n- الموعد الجديد: {{date_time}}\n- المكان / الرابط: {{venue_or_link}}\n- للتواصل: {{contact_info}}\n\nتأكيد الحضور: {{response_link}}'),
  ('reminder_24h', 'en', 'Reminder: Interview Tomorrow — Raudhatul Iman Academy',
   E'Assalamu Alaikum {{applicant_name}},\n\nThis is a 24-hour reminder for your interview tomorrow:\n- Date & Time: {{date_time}}\n- Venue / Link: {{venue_or_link}}\n- What to Bring: {{what_to_bring}}\n- Contact: {{contact_info}}'),
  ('reminder_24h', 'ha', 'Tunatarwa: Tattaunawa Gobe — Raudhatul Iman Academy [Review needed]',
   E'Assalamu Alaikum {{applicant_name}},\n\nTunatarwa ce ta sa''o''i 24 don tattaunawar ku gobe:\n- Lokaci: {{date_time}}\n- Wuri / Link: {{venue_or_link}}'),
  ('reminder_24h', 'ar', 'تذكير: مقابلتكم غداً — أكاديمية روضة الإيمان [Review needed]',
   E'السلام عليكم {{applicant_name}}،\n\nتذكير قبل 24 ساعة بموعد مقابلتكم غداً:\n- التاريخ والوقت: {{date_time}}\n- المكان / الرابط: {{venue_or_link}}'),
  ('reminder_day', 'en', 'Today: Your Interview at Raudhatul Iman Academy',
   E'Assalamu Alaikum {{applicant_name}},\n\nYour interview is scheduled for today:\n- Time: {{date_time}}\n- Venue / Link: {{venue_or_link}}\n- What to Bring: {{what_to_bring}}\n- Contact: {{contact_info}}'),
  ('reminder_day', 'ha', 'Yau: Tattaunawar ku a Raudhatul Iman Academy [Review needed]',
   E'Assalamu Alaikum {{applicant_name}},\n\nTattaunawar ku tana nan yau:\n- Lokaci: {{date_time}}\n- Wuri / Link: {{venue_or_link}}'),
  ('reminder_day', 'ar', 'اليوم: موعد مقابلتكم في أكاديمية روضة الإيمان [Review needed]',
   E'السلام عليكم {{applicant_name}}،\n\nموعد مقابلتكم اليوم:\n- الوقت: {{date_time}}\n- المكان / الرابط: {{venue_or_link}}')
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
