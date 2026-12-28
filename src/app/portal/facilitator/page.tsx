import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { PortalProfileCard } from "@/components/PortalProfileCard";
import { FacilitatorWorkspace } from "@/components/FacilitatorWorkspace";

export default async function FacilitatorPortalPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["facilitator"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: rawEnr } = await supabase
    .from("course_enrollments")
    .select("id, students(full_name), entrepreneurship_courses(title)")
    .eq("status", "enrolled");

  const enrollments = (rawEnr ?? []).map((e) => {
    const st = e.students as unknown as { full_name: string } | null;
    const c = e.entrepreneurship_courses as unknown as { title: string } | null;
    return {
      id: e.id,
      studentName: st?.full_name ?? "Student",
      courseTitle: c?.title ?? "Course",
    };
  });

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="mb-6 space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-amber-600">
            Entrepreneurship Facilitator Portal
          </h1>
          <p className="text-sm text-slate-600">
            Record attendance, practical activities, and performance scores
            (0–100%) for your assigned courses.
          </p>
        </div>
        <PortalProfileCard user={user} />
      </div>

      <FacilitatorWorkspace enrollments={enrollments} />
    </PortalShell>
  );
}
