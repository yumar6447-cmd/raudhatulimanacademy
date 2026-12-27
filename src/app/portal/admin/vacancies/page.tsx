import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { AdminVacanciesManager } from "@/components/AdminVacanciesManager";

export default async function AdminVacanciesPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [{ data: vacancies }, { data: rawApps }] = await Promise.all([
    supabase
      .from("staff_vacancies")
      .select("id, title, department, description, is_open")
      .order("created_at", { ascending: false }),
    supabase
      .from("vacancy_applications")
      .select(
        "id, applicant_name, email, phone, status, staff_vacancies(title)"
      )
      .order("created_at", { ascending: false }),
  ]);

  const applications = (rawApps ?? []).map((a) => ({
    id: a.id,
    applicant_name: a.applicant_name,
    email: a.email,
    phone: a.phone,
    status: a.status,
    vacancyTitle:
      (a.staff_vacancies as unknown as { title: string } | null)?.title ??
      "Position",
  }));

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
            Staff Vacancies &amp; Applicants
          </h1>
          <p className="text-sm text-slate-600">
            Publish open positions and shortlist or update applicant statuses.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Control Centre
        </Link>
      </div>

      <AdminVacanciesManager
        vacancies={vacancies ?? []}
        applications={applications}
      />
    </PortalShell>
  );
}
