import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { EntrepreneurshipEnrolPanel } from "@/components/EntrepreneurshipEnrolPanel";

export default async function StudentPortalPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["student"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: student } = await supabase
    .from("students")
    .select("id, admission_number, full_name, gender, status")
    .eq("profile_id", user.id)
    .maybeSingle();

  const [{ data: attendance }, { data: activities }, { data: entCourses }, { data: entEnrollments }] =
    student
      ? await Promise.all([
          supabase
            .from("student_attendance")
            .select("attendance_date, status")
            .eq("student_id", student.id)
            .order("attendance_date", { ascending: false })
            .limit(10),
          supabase
            .from("class_activities")
            .select("id, activity_type, title, description, due_date")
            .order("created_at", { ascending: false })
            .limit(10),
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
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="space-y-6">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-brand-blue-900">
            Student Portal
          </h1>
          {student ? (
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-slate-500">Full Name</dt>
                <dd className="font-semibold">{student.full_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Admission Number</dt>
                <dd className="font-mono font-semibold">
                  {student.admission_number}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Status</dt>
                <dd className="uppercase">{student.status}</dd>
              </div>
              <div className="sm:col-span-3">
                <Link
                  href={`/portal/report-card/${student.id}`}
                  className="inline-block rounded-xl bg-brand-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-blue-700"
                >
                  View Printable Report Card &amp; Tahfiz Progress
                </Link>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              Your profile is active.
            </p>
          )}

          {student && (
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
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-brand-blue-900">
              Recent Attendance
            </h2>
            {!attendance?.length ? (
              <p className="mt-3 text-sm text-slate-600">
                No attendance records yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {attendance.map((a, idx) => (
                  <li key={idx} className="flex justify-between py-2">
                    <span>{a.attendance_date}</span>
                    <span className="font-semibold capitalize text-brand-green-700">
                      {a.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-brand-green-900">
              Class Activities &amp; Homework
            </h2>
            {!activities?.length ? (
              <p className="mt-3 text-sm text-slate-600">
                No class activities posted yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-3 text-sm">
                {activities.map((act) => (
                  <li key={act.id} className="border-b border-slate-100 pb-2">
                    <p className="font-semibold">
                      [{act.activity_type}] {act.title}
                    </p>
                    <p className="text-xs text-slate-600">{act.description}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </PortalShell>
  );
}
