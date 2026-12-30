import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { InterviewsManager } from "@/components/InterviewsManager";

export const dynamic = "force-dynamic";

export default async function AdminInterviewsPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [
    { data: studentApps },
    { data: staffApps },
    { data: staffProfiles },
    { data: interviews },
    { data: templates },
    { data: interviewSettings },
  ] = await Promise.all([
    supabase
      .from("admission_applications")
      .select("id, applicant_data, status")
      .in("status", ["pending", "interview_scheduled", "interview_completed"])
      .order("created_at", { ascending: false }),
    supabase
      .from("vacancy_applications")
      .select("id, applicant_name, status")
      .in("status", ["submitted", "shortlisted", "interview"])
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("id, full_name, role")
      .in("role", ["admin", "teacher", "staff", "bursar", "facilitator"])
      .eq("status", "active")
      .order("full_name"),
    supabase
      .from("applicant_interviews")
      .select("*")
      .order("scheduled_at", { ascending: true }),
    supabase.from("interview_email_templates").select("*"),
    supabase
      .from("school_settings")
      .select("require_student_interview, require_staff_interview")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  const applications = [
    ...(studentApps ?? []).map((a) => ({
      id: a.id,
      type: "student" as const,
      label:
        (a.applicant_data as Record<string, string>)?.full_name ?? "Student",
      status: a.status,
    })),
    ...(staffApps ?? []).map((v) => ({
      id: v.id,
      type: "staff" as const,
      label: v.applicant_name,
      status: v.status,
    })),
  ];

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
          <h1 className="text-2xl font-bold text-brand-blue-900">
            Applicant Interview Scheduling
          </h1>
          <p className="text-sm text-slate-600">
            Schedule interviews for Student Admissions &amp; Staff Vacancies,
            prevent slot conflicts, assign panels, and record private outcomes.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Dashboard
        </Link>
      </div>

      <InterviewsManager
        isAdmin={true}
        applications={applications}
        staffList={staffProfiles ?? []}
        interviews={interviews ?? []}
        templates={templates ?? []}
        initialSettings={
          interviewSettings ?? {
            require_student_interview: true,
            require_staff_interview: true,
          }
        }
      />
    </PortalShell>
  );
}
