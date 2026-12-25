import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { SuperAdminManager } from "@/components/SuperAdminManager";

export default async function SuperAdminPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [{ data: profiles }, { data: sections }, { data: sessions }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, role, status")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("sections")
        .select("id, slug, name, description, is_active")
        .order("name"),
      supabase
        .from("academic_sessions")
        .select("id, name, is_current")
        .order("created_at", { ascending: false }),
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
            Full authority to add, edit, suspend, and remove logins, sections,
            and academic sessions.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Control Centre
        </Link>
      </div>

      <SuperAdminManager
        profiles={profiles ?? []}
        sections={sections ?? []}
        sessions={sessions ?? []}
      />
    </PortalShell>
  );
}
