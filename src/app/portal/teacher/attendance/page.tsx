import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { TeacherWorkspace } from "@/components/TeacherWorkspace";

export const dynamic = "force-dynamic";

export default async function TeacherAttendancePage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["teacher"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [{ data: rawAssignments }, { data: sections }, { data: classes }, { data: enrollments }] =
    await Promise.all([
      supabase
        .from("teacher_assignments")
        .select("id, section_id, class_id")
        .eq("teacher_id", user.id),
      supabase.from("sections").select("id, name"),
      supabase.from("classes").select("id, name"),
      supabase
        .from("student_enrollments")
        .select("section_id, class_id, students(id, full_name, admission_number)")
        .eq("status", "active"),
    ]);

  const secMap = new Map((sections ?? []).map((s) => [s.id, s.name]));
  const clsMap = new Map((classes ?? []).map((c) => [c.id, c.name]));

  const assignments = (rawAssignments ?? []).map((a) => ({
    id: a.id,
    section_id: a.section_id,
    class_id: a.class_id,
    sectionName: secMap.get(a.section_id) ?? "Section",
    className: clsMap.get(a.class_id) ?? "Class",
  }));

  const students = (enrollments ?? []).flatMap((e) => {
    const st = e.students as unknown as {
      id: string;
      full_name: string;
      admission_number: string;
    } | null;
    if (!st) return [];
    return [
      {
        id: st.id,
        full_name: st.full_name,
        admission_number: st.admission_number,
        section_id: e.section_id,
        class_id: e.class_id,
      },
    ];
  });

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-amber-600">
            Mark Attendance &amp; Daily Lessons
          </h1>
          <p className="text-xs text-slate-600">
            Take student attendance and post class lessons, homework, or remarks.
          </p>
        </div>
        <Link
          href="/portal/teacher"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Back to Dashboard
        </Link>
      </div>

      <TeacherWorkspace assignments={assignments} students={students} />
    </PortalShell>
  );
}
