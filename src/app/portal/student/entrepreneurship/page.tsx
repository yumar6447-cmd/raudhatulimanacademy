import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { EntrepreneurshipEnrolPanel } from "@/components/EntrepreneurshipEnrolPanel";

export const dynamic = "force-dynamic";

export default async function StudentEntrepreneurshipPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["student"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: student } = await supabase
    .from("students")
    .select("id")
    .eq("profile_id", user.id)
    .maybeSingle();

  const [{ data: entCourses }, { data: entEnrollments }] = student
    ? await Promise.all([
        supabase
          .from("entrepreneurship_courses")
          .select("id, title, fee_kobo")
          .eq("is_active", true),
        supabase
          .from("course_enrollments")
          .select(
            "id, course_id, status, certificate_issued_at, entrepreneurship_courses(title)"
          )
          .eq("student_id", student.id),
      ])
    : [{ data: [] }, { data: [] }];

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-amber-600">
          Entrepreneurship Courses
        </h1>
        {student ? (
          <EntrepreneurshipEnrolPanel
            studentId={student.id}
            courses={entCourses ?? []}
            enrollments={(entEnrollments ?? []).map((e) => ({
              id: e.id,
              course_id: e.course_id,
              courseTitle:
                (
                  e.entrepreneurship_courses as unknown as {
                    title: string;
                  } | null
                )?.title ?? "Course",
              status: e.status,
              certificate_issued_at: e.certificate_issued_at,
            }))}
          />
        ) : (
          <p className="mt-4 text-sm text-slate-600">
            Student profile not linked yet.
          </p>
        )}
      </div>
    </PortalShell>
  );
}
