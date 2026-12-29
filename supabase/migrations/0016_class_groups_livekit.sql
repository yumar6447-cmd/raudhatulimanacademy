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
