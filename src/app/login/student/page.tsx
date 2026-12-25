import { Navbar } from "@/components/Navbar";
import { LoginForm } from "@/components/LoginForm";
import { getServerI18n } from "@/lib/i18n/server";
import { getSchoolSettings } from "@/lib/supabase/server";

export default async function StudentLoginPage() {
  const [{ locale, dict }, settings] = await Promise.all([
    getServerI18n(),
    getSchoolSettings(),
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
          portalType="student"
          title={dict.auth.studentPortalTitle}
          dict={dict}
        />
      </main>
    </div>
  );
}
