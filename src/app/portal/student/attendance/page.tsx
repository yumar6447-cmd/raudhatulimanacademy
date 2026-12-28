import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function StudentAttendancePage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["student"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: student } = await supabase
    .from("students")
    .select("id, full_name")
    .eq("profile_id", user.id)
    .maybeSingle();

  const { data: attendance } = student
    ? await supabase
        .from("student_attendance")
        .select("attendance_date, status, remarks")
        .eq("student_id", student.id)
        .order("attendance_date", { ascending: false })
        .limit(60)
    : { data: [] };

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-amber-600">My Attendance</h1>
        {!attendance?.length ? (
          <p className="mt-4 text-sm text-slate-600">
            No attendance records yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-4 py-2">Date</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendance.map((a, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-2">{a.attendance_date}</td>
                    <td className="px-4 py-2 font-semibold capitalize text-brand-green-700">
                      {a.status}
                    </td>
                    <td className="px-4 py-2 text-slate-600">
                      {a.remarks ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
