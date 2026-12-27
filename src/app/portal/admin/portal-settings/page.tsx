import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { getStudentDashboardConfig } from "@/lib/portal/config";
import { PortalShell } from "@/components/PortalShell";
import { AdminPortalSettingsManager } from "@/components/AdminPortalSettingsManager";

export const dynamic = "force-dynamic";

export default async function AdminPortalSettingsPage() {
  const [user, { locale, dict }, settings, dashConfig] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
    getStudentDashboardConfig(),
  ]);

  const supabase = await createClient();
  const { data: leaders } = await supabase
    .from("school_leadership")
    .select(
      "id, full_name, rank_title, department, photo_url, bio, sort_order, is_published"
    )
    .order("sort_order", { ascending: true });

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
            Student Dashboard &amp; Leadership Portfolio
          </h1>
          <p className="text-sm text-slate-600">
            Edit the Student Portal layout/links and manage school leadership
            ranks shown on the Home page.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Control Centre
        </Link>
      </div>

      <AdminPortalSettingsManager
        initialConfig={dashConfig}
        initialLeaders={leaders ?? []}
      />
    </PortalShell>
  );
}
