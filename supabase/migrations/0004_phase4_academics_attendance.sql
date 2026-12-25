-- ============================================================================
-- Raudhatul Iman Academy — Phase 4 Academics, Subject Reg, Attendance & Activities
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
