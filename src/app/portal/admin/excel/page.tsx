import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { ExcelBulkHub } from "@/components/ExcelBulkHub";

export const dynamic = "force-dynamic";

export default async function AdminExcelHubPage() {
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-blue-900">
            Excel Bulk Import &amp; Template Hub
          </h1>
          <p className="text-sm text-slate-600">
            Download structured Excel templates with instructions, upload
            XLSX/CSV files, preview &amp; fix errors, and import in bulk.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Dashboard
        </Link>
      </div>

      <ExcelBulkHub />
    </PortalShell>
  );
}
