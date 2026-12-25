import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { getServerI18n } from "@/lib/i18n/server";
import { getSchoolSettings } from "@/lib/supabase/server";
import { ROLE_HOME_PATHS, getCurrentUserContext } from "@/lib/auth/roles";

export async function PublicShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ locale, dict }, settings, user] = await Promise.all([
    getServerI18n(),
    getSchoolSettings(),
    getCurrentUserContext(),
  ]);

  const dashboardHref = user ? ROLE_HOME_PATHS[user.role] : null;

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-brand-blue-50/35 via-transparent to-brand-green-50/25">
      <Navbar
        locale={locale}
        dict={dict}
        schoolName={settings.school_name}
        logoUrl={settings.logo_url}
        dashboardHref={dashboardHref}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        {children}
      </main>

      <footer className="border-t border-brand-blue-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-brand-blue-900">
              {settings.school_name}
            </p>
            <p>{settings.address}</p>
          </div>
          <div className="flex flex-wrap gap-4">
            <span>{settings.phone}</span>
            <span>{settings.email}</span>
            <Link href="/contact" className="text-brand-blue-700 hover:underline">
              Contact Us
            </Link>
            <Link href="/faq" className="text-brand-blue-700 hover:underline">
              FAQ
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
