-- ============================================================================
-- Raudhatul Iman Academy — Phase 8 Chat, Notifications & Staff Vacancies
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
