import { Navbar } from "@/components/Navbar";
import { LoginForm } from "@/components/LoginForm";
import { getServerI18n } from "@/lib/i18n/server";
import { getSchoolSettings } from "@/lib/supabase/server";

export default async function StaffLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ locale, dict }, settings, params] = await Promise.all([
    getServerI18n(),
    getSchoolSettings(),
    searchParams,
  ]);

  return (
    <div className="min-h-screen bg-brand-blue-50/40">
      <Navbar
        locale={locale}
        dict={dict}
        schoolName={settings.school_name}
        logoUrl={settings.logo_url}
      />
      <main className="px-4 py-12">
        <LoginForm
          portalType="staff"
          title={dict.auth.staffPortalTitle}
          dict={dict}
          initialError={params.error}
        />
      </main>
    </div>
  );
}
