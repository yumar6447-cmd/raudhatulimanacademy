import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { AdminLogoUploader } from "@/components/AdminLogoUploader";

export default async function AdminPortalPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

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
            {dict.admin.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Phase 1 foundation: Role-based access, 2FA enforcement, branding,
            and i18n/RTL are active.
          </p>
        </div>

        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">
            {dict.admin.logoSettings}
          </h2>
          <div className="mt-4">
            <AdminLogoUploader
              currentLogoUrl={settings.logo_url}
              schoolName={settings.school_name}
            />
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-brand-blue-900">
              {dict.admin.rolesOverview}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              7 roles enforced via Server Guards & PostgreSQL RLS.
            </p>
          </div>
          <div className="rounded-2xl border border-brand-green-100 bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-brand-green-800">
              {dict.admin.academicStructure}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Western Education, Islamiyya, and Tahfiz sections ready.
            </p>
          </div>
          <div className="rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-brand-blue-900">
              {dict.admin.translations}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              English, Hausa [Review needed], Arabic RTL [Review needed].
            </p>
          </div>
          <Link
            href="/portal/admin/cms"
            className="rounded-2xl border border-brand-green-200 bg-brand-green-50/50 p-5 shadow-sm transition hover:bg-brand-green-50"
          >
            <h3 className="font-semibold text-brand-green-900">
              Website &amp; CMS →
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Publish news, events, FAQs, and edit contact details.
            </p>
          </Link>
          <Link
            href="/portal/admin/admissions"
            className="rounded-2xl border border-brand-blue-200 bg-brand-blue-50/50 p-5 shadow-sm transition hover:bg-brand-blue-50"
          >
            <h3 className="font-semibold text-brand-blue-900">
              Admissions Queue →
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Approve or reject online student applications.
            </p>
          </Link>
          <Link
            href="/portal/admin/records"
            className="rounded-2xl border border-brand-blue-200 bg-white p-5 shadow-sm transition hover:bg-brand-blue-50"
          >
            <h3 className="font-semibold text-brand-blue-900">
              Student &amp; Staff Records →
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Direct registration, Excel import, and lifecycle actions.
            </p>
          </Link>
          <Link
            href="/portal/admin/academics"
            className="rounded-2xl border border-brand-green-200 bg-white p-5 shadow-sm transition hover:bg-brand-green-50"
          >
            <h3 className="font-semibold text-brand-green-900">
              Academics &amp; Assignments →
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Classes, subjects, teacher assignments, announcements &amp; leave.
            </p>
          </Link>
          <Link
            href="/portal/admin/fees"
            className="rounded-2xl border border-brand-blue-200 bg-brand-blue-50/50 p-5 shadow-sm transition hover:bg-brand-blue-50"
          >
            <h3 className="font-semibold text-brand-blue-900">
              Fees, Invoices &amp; Payments →
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Fee breakdowns, combined invoices, receipts &amp; reversals.
            </p>
          </Link>
          <Link
            href="/portal/admin/results"
            className="rounded-2xl border border-brand-green-200 bg-brand-green-50/50 p-5 shadow-sm transition hover:bg-brand-green-50"
          >
            <h3 className="font-semibold text-brand-green-900">
              Results &amp; Grading →
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Grading weights, result publishing &amp; unpaid-fee toggle.
            </p>
          </Link>
          <Link
            href="/portal/admin/entrepreneurship"
            className="rounded-2xl border border-brand-blue-200 bg-white p-5 shadow-sm transition hover:bg-brand-blue-50"
          >
            <h3 className="font-semibold text-brand-blue-900">
              Entrepreneurship →
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Courses, facilitators, certificates &amp; drop refunds.
            </p>
          </Link>
          <Link
            href="/portal/admin/vacancies"
            className="rounded-2xl border border-brand-green-200 bg-white p-5 shadow-sm transition hover:bg-brand-green-50"
          >
            <h3 className="font-semibold text-brand-green-900">
              Staff Vacancies →
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Publish positions and shortlist applicants.
            </p>
          </Link>
          <Link
            href="/portal/admin/super"
            className="rounded-2xl border border-brand-blue-300 bg-brand-blue-50 p-5 shadow-sm transition hover:bg-brand-blue-100"
          >
            <h3 className="font-semibold text-brand-blue-900">
              Super Admin Authority →
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Add, edit &amp; remove logins, sections, and sessions.
            </p>
          </Link>
          <Link
            href="/portal/admin/portal-settings"
            className="rounded-2xl border border-brand-green-300 bg-brand-green-50 p-5 shadow-sm transition hover:bg-brand-green-100"
          >
            <h3 className="font-semibold text-brand-green-900">
              Student Dashboard &amp; Ranks →
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Edit Student Portal &amp; Leadership Portfolio (Head Mistress, Bursar, Exam Officer).
            </p>
          </Link>
        </div>
      </div>
    </PortalShell>
  );
}
