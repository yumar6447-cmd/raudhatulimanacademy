import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { StudentPhotoUploader } from "@/components/StudentPhotoUploader";

export const dynamic = "force-dynamic";

export default async function StudentBiodataPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["student"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: student } = await supabase
    .from("students")
    .select(
      "id, admission_number, full_name, gender, dob, photo_url, address, state, lga, nationality, previous_school, health_notes, status"
    )
    .eq("profile_id", user.id)
    .maybeSingle();

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-amber-600">Student Biodata</h1>
        <p className="mt-1 text-xs text-slate-600">
          Your personal profile information and passport photograph.
        </p>

        {!student ? (
          <p className="mt-4 text-sm text-slate-600">
            Your student record has not been linked yet. Please contact Admin.
          </p>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-[1fr_auto]">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Admission Number</dt>
                <dd className="font-mono font-bold text-brand-blue-900">
                  {student.admission_number}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Full Name</dt>
                <dd className="font-semibold">{student.full_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Login Email</dt>
                <dd className="font-mono text-xs">{user.email}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Gender</dt>
                <dd className="capitalize">{student.gender}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Date of Birth</dt>
                <dd>{student.dob ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Status</dt>
                <dd className="font-bold uppercase text-brand-green-700">
                  {student.status}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">State / LGA</dt>
                <dd>
                  {[student.state, student.lga].filter(Boolean).join(" / ") ||
                    "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Nationality</dt>
                <dd>{student.nationality ?? "Nigerian"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Home Address</dt>
                <dd>{student.address ?? "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Previous School</dt>
                <dd>{student.previous_school ?? "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Health Notes</dt>
                <dd>{student.health_notes ?? "None"}</dd>
              </div>
            </dl>

            <StudentPhotoUploader
              photoUrl={student.photo_url}
              studentName={student.full_name}
              studentId={student.id}
            />
          </div>
        )}
      </div>
    </PortalShell>
  );
}
