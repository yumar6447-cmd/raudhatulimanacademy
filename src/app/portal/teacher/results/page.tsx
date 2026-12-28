import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { TeacherResultsAndTahfiz } from "@/components/TeacherResultsAndTahfiz";

export const dynamic = "force-dynamic";

export default async function TeacherResultsPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["teacher"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [{ data: rawAssignments }, { data: enrollments }, { data: subjects }] =
    await Promise.all([
      supabase
        .from("teacher_assignments")
        .select("id, section_id, class_id")
        .eq("teacher_id", user.id),
      supabase
        .from("student_enrollments")
        .select("section_id, class_id, students(id, full_name, admission_number)")
        .eq("status", "active"),
      supabase
        .from("subjects")
        .select("id, name, section_id, class_id")
        .eq("is_active", true),
    ]);

  const first = rawAssignments?.[0];
  const classStudents = first
    ? (enrollments ?? []).flatMap((e) => {
        if (e.section_id !== first.section_id || e.class_id !== first.class_id) {
          return [];
        }
        const st = e.students as unknown as {
          id: string;
          full_name: string;
          admission_number: string;
        } | null;
        return st ? [st] : [];
      })
    : [];

  // Filter subjects specifically for this class (or section-wide subjects where class_id is null)
  const classSubjects = first
    ? (subjects ?? []).filter(
        (sb) =>
          sb.section_id === first.section_id &&
          (!sb.class_id || sb.class_id === first.class_id)
      )
    : [];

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
            Results, Tahfiz &amp; Report Sheet Upload
          </h1>
          <p className="text-xs text-slate-600">
            Enter scores for your class&apos;s subjects, log Tahfiz progress, or
            upload student JPG report sheets.
          </p>
        </div>
        <Link
          href="/portal/teacher"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Back to Dashboard
        </Link>
      </div>

      {!first ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No class is assigned to you yet. Contact the Super Admin.
        </div>
      ) : (
        <TeacherResultsAndTahfiz
          sectionId={first.section_id}
          classId={first.class_id}
          subjects={classSubjects}
          students={classStudents}
        />
      )}
    </PortalShell>
  );
}
