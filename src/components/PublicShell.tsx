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
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-brand-blue-50/35 via-white to-brand-green-50/25">
      <Navbar
        locale={locale}
        dict={dict}
        schoolName={settings.school_name}
        logoUrl={settings.logo_url}
        dashboardHref={dashboardHref}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        {children}
      </main>

      {/* Institutional Deep-Green Multi-Column Footer (matching reference layout) */}
      <footer className="mt-10 bg-brand-green-800 text-white">
        <div className="border-b border-white/15 bg-slate-600/40 px-4 py-2.5">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs text-white/90">
            <span className="font-semibold">Connect with {settings.school_name}</span>
            <div className="flex flex-wrap gap-3">
              <Link href="/contact" className="hover:underline">
                Contact Form
              </Link>
              <Link href="/news" className="hover:underline">
                News
              </Link>
              <Link href="/events" className="hover:underline">
                Events
              </Link>
            </div>
          </div>
        </div>

        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2">
            <h3 className="border-b border-white/25 pb-1.5 text-sm font-bold uppercase tracking-wide">
              Admissions &amp; Media
            </h3>
            <ul className="space-y-1.5 text-brand-green-100">
              <li>
                <Link href="/admissions" className="hover:text-white hover:underline">
                  Student Registration
                </Link>
              </li>
              <li>
                <Link href="/vacancies" className="hover:text-white hover:underline">
                  Staff Vacancies
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="hover:text-white hover:underline">
                  Media Gallery
                </Link>
              </li>
              <li>
                <Link href="/events" className="hover:text-white hover:underline">
                  Events &amp; Calendar
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="border-b border-white/25 pb-1.5 text-sm font-bold uppercase tracking-wide">
              About Us
            </h3>
            <ul className="space-y-1.5 text-brand-green-100">
              <li>
                <Link href="/about" className="hover:text-white hover:underline">
                  History, Vision &amp; Mission
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white hover:underline">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-white hover:underline">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link href="/news" className="hover:text-white hover:underline">
                  School News
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="border-b border-white/25 pb-1.5 text-sm font-bold uppercase tracking-wide">
              Academics &amp; Portals
            </h3>
            <ul className="space-y-1.5 text-brand-green-100">
              <li>
                <Link href="/sections/western" className="hover:text-white hover:underline">
                  Western Education
                </Link>
              </li>
              <li>
                <Link href="/sections/islamiyya" className="hover:text-white hover:underline">
                  Islamiyya Section
                </Link>
              </li>
              <li>
                <Link href="/sections/tahfiz" className="hover:text-white hover:underline">
                  Tahfiz Section
                </Link>
              </li>
              <li>
                <Link href="/entrepreneurship" className="hover:text-white hover:underline">
                  Entrepreneurship
                </Link>
              </li>
              <li>
                <Link href="/login/student" className="hover:text-white hover:underline">
                  Student / Parent / Staff Login
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="border-b border-white/25 pb-1.5 text-sm font-bold uppercase tracking-wide">
              Contact &amp; Official Bank
            </h3>
            <ul className="space-y-1.5 text-brand-green-100">
              <li>{settings.school_name}</li>
              <li>{settings.address}</li>
              <li>{settings.phone}</li>
              <li>{settings.email}</li>
              <li className="pt-1 font-mono text-[11px] text-white">
                FCMB: 2000056912 · Sterling: 0096832654
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/15 bg-brand-green-900 px-4 py-4 text-center text-xs text-brand-green-100">
          © {new Date().getFullYear()} {settings.school_name}. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
