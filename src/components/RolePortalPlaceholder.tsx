import { requireRole, type UserRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";

export async function RolePortalPlaceholder({
  role,
  title,
  description,
}: {
  role: UserRole;
  title: string;
  description: string;
}) {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole([role]),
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
      <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-brand-blue-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{description}</p>
      </div>
    </PortalShell>
  );
}
