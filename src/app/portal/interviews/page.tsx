import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { InterviewsManager } from "@/components/InterviewsManager";

export const dynamic = "force-dynamic";

export default async function PanelInterviewsPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["teacher", "staff", "bursar", "facilitator", "admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: interviews } = await supabase
    .from("applicant_interviews")
    .select("*")
    .order("scheduled_at", { ascending: true });

  const assignedOnly = user.roles.includes("admin")
    ? interviews ?? []
    : (interviews ?? []).filter(
        (iv) =>
          Array.isArray(iv.panel_staff_ids) &&
          iv.panel_staff_ids.includes(user.id)
      );

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-brand-blue-900">
          Assigned Interview Panels
        </h1>
        <p className="text-sm text-slate-600">
          View interviews you are assigned to and record private panel outcomes
          and notes.
        </p>
      </div>

      <InterviewsManager
        isAdmin={false}
        applications={[]}
        staffList={[]}
        interviews={assignedOnly}
        templates={[]}
        initialSettings={{
          require_student_interview: true,
          require_staff_interview: true,
        }}
      />
    </PortalShell>
  );
}
