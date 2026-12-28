import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { AdminRecordsManager } from "@/components/AdminRecordsManager";

export default async function AdminRecordsPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: students } = await supabase
    .from("students")
    .select(
      "id, admission_number, full_name, gender, dob, address, state, lga, status, archived_at"
    )
    .order("created_at", { ascending: false })
    .limit(100);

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
            Student &amp; Staff Registration &amp; Records
          </h1>
          <p className="text-sm text-slate-600">
            Direct registration, Excel/CSV bulk import, and student lifecycle
            management.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Control Centre
        </Link>
      </div>

      <AdminRecordsManager students={students ?? []} />
    </PortalShell>
  );
}
