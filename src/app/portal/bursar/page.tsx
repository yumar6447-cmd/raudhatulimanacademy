import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { FeesWorkspace } from "@/components/FeesWorkspace";
import { loadFeesData } from "@/app/portal/admin/fees/page";

export default async function BursarPortalPage() {
  const [user, { locale, dict }, settings, data] = await Promise.all([
    requireRole(["bursar"]),
    getServerI18n(),
    getSchoolSettings(),
    loadFeesData(),
  ]);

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
          Bursar Portal
        </h1>
        <p className="text-sm text-slate-600">
          Generate invoices, record physical payments, issue QR receipts,
          submit reversal requests (Admin-approved), and export reports.
        </p>
      </div>

      <FeesWorkspace isAdmin={false} {...data} />
    </PortalShell>
  );
}
