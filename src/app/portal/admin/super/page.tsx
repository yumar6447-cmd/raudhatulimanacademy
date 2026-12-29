import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";

export const dynamic = "force-dynamic";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { SuperAdminManager } from "@/components/SuperAdminManager";
import { RoleAppointmentsPanel } from "@/components/RoleAppointmentsPanel";

export default async function SuperAdminPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [
    { data: profiles },
    { data: sections },
    { data: sessions },
    { data: regRequests },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, role, status, created_at")
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("sections")
      .select("id, slug, name, description, is_active")
      .order("name"),
    supabase
      .from("academic_sessions")
      .select("id, name, is_current")
      .order("created_at", { ascending: false }),
    supabase
      .from("account_registration_requests")
      .select("id, full_name, email, phone, requested_role, status, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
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
            Super Admin Authority Centre
          </h1>
          <p className="text-sm text-slate-600">
            Separated account directory, credential generator, bulk import for
            all roles, sections, and academic sessions.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Control Centre
        </Link>
      </div>

      <div className="space-y-8">
        <RoleAppointmentsPanel />
        <SuperAdminManager
          profiles={profiles ?? []}
          sections={sections ?? []}
          sessions={sessions ?? []}
          regRequests={regRequests ?? []}
        />
      </div>
    </PortalShell>
  );
}
