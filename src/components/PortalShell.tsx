import Link from "next/link";
import { SchoolLogo } from "@/components/SchoolLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import type { Dictionary, Locale } from "@/lib/i18n/config";
import { ROLE_HOME_PATHS, type UserContext } from "@/lib/auth/roles";

interface PortalShellProps {
  user: UserContext;
  locale: Locale;
  dict: Dictionary;
  schoolName: string;
  logoUrl?: string | null;
  children: React.ReactNode;
}

export function PortalShell({
  user,
  locale,
  dict,
  schoolName,
  logoUrl,
  children,
}: PortalShellProps) {
  return (
    <div className="min-h-screen bg-brand-blue-50/30">
      <header className="border-b border-brand-blue-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-3">
            <SchoolLogo logoUrl={logoUrl} schoolName={schoolName} size="sm" />
            <div>
              <p className="text-sm font-bold text-brand-blue-900">
                {schoolName}
              </p>
              <p className="text-xs uppercase tracking-wide text-brand-green-700">
                {user.role} Portal
              </p>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Link
              href="/"
              className="rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-1 text-xs font-semibold text-brand-green-800 hover:bg-brand-green-100"
            >
              Home Site
            </Link>
            <Link
              href={ROLE_HOME_PATHS[user.role]}
              className="rounded-lg bg-brand-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-brand-blue-700"
            >
              Dashboard
            </Link>
            <Link
              href="/portal/chat"
              className="rounded-lg border border-brand-blue-200 px-3 py-1 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
            >
              Chat
            </Link>
            <span className="text-slate-700 font-medium">{user.fullName}</span>
            <LanguageSwitcher currentLocale={locale} />
            <form action="/api/auth/logout" method="POST">
              <button
                type="submit"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {dict.nav.logout}
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
