import Link from "next/link";
import { SchoolLogo } from "@/components/SchoolLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import type { Dictionary, Locale } from "@/lib/i18n/config";

interface NavbarProps {
  locale: Locale;
  dict: Dictionary;
  schoolName: string;
  logoUrl?: string | null;
  dashboardHref?: string | null;
}

const PUBLIC_LINKS = [
  { href: "/about", label: "About" },
  { href: "/sections/western", label: "Western" },
  { href: "/sections/islamiyya", label: "Islamiyya" },
  { href: "/sections/tahfiz", label: "Tahfiz" },
  { href: "/entrepreneurship", label: "Entrepreneurship" },
  { href: "/admissions", label: "Admissions" },
  { href: "/news", label: "News" },
  { href: "/events", label: "Events" },
  { href: "/gallery", label: "Gallery" },
  { href: "/vacancies", label: "Vacancies" },
  { href: "/contact", label: "Contact" },
  { href: "/faq", label: "FAQ" },
];

export function Navbar({
  locale,
  dict,
  schoolName,
  logoUrl,
  dashboardHref,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-brand-blue-100 bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-6xl px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3">
            <SchoolLogo logoUrl={logoUrl} schoolName={schoolName} size="md" />
            <div>
              <p className="text-base font-bold text-brand-blue-900 sm:text-lg">
                {schoolName}
              </p>
              <p className="text-xs text-brand-green-700">{dict.app.tagline}</p>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold sm:text-sm">
            {dashboardHref && (
              <Link
                href={dashboardHref}
                className="rounded-lg bg-brand-blue-600 px-3 py-1.5 text-white hover:bg-brand-blue-700"
              >
                Dashboard
              </Link>
            )}
            <Link
              href="/register"
              className="rounded-lg border border-brand-blue-200 px-2.5 py-1.5 text-brand-blue-800 hover:bg-brand-blue-50"
            >
              Register
            </Link>
            <Link
              href="/login/student"
              className="rounded-lg px-2.5 py-1.5 text-brand-blue-800 hover:bg-brand-blue-50"
            >
              {dict.nav.studentLogin}
            </Link>
            <Link
              href="/login/parent"
              className="rounded-lg px-2.5 py-1.5 text-brand-blue-800 hover:bg-brand-blue-50"
            >
              {dict.nav.parentLogin}
            </Link>
            <Link
              href="/login/staff"
              className="rounded-lg bg-brand-green-600 px-3 py-1.5 text-white hover:bg-brand-green-700"
            >
              {dict.nav.staffLogin}
            </Link>
            <LanguageSwitcher currentLocale={locale} />
          </div>
        </div>

        <nav
          aria-label="Public Website"
          className="mt-2.5 flex gap-1 overflow-x-auto border-t border-brand-blue-50 pt-2 text-xs font-medium text-slate-700 sm:text-sm"
        >
          {PUBLIC_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-lg px-2.5 py-1 hover:bg-brand-blue-50 hover:text-brand-blue-800"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
