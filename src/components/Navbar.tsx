import Link from "next/link";
import { SchoolLogo } from "@/components/SchoolLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { PublicNavbarClient } from "@/components/PublicNavbarClient";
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
  { href: "/admissions", label: "Student Registration" },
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
  const accountLinks = [
    ...(dashboardHref
      ? [
          {
            href: dashboardHref,
            label: "My Dashboard",
            highlight: "blue" as const,
          },
        ]
      : []),
    {
      href: "/admissions",
      label: "Student Registration",
      highlight: "green" as const,
    },
    { href: "/login/student", label: dict.nav.studentLogin },
    { href: "/login/parent", label: dict.nav.parentLogin },
    {
      href: "/login/staff",
      label: dict.nav.staffLogin,
      highlight: "blue" as const,
    },
  ];

  return (
    <PublicNavbarClient
      publicLinks={PUBLIC_LINKS}
      accountLinks={accountLinks}
      schoolLogoNode={
        <Link href="/" className="flex items-center gap-3">
          <div className="rounded-xl bg-white p-1 shadow-sm">
            <SchoolLogo logoUrl={logoUrl} schoolName={schoolName} size="sm" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white sm:text-lg">
              {schoolName}
            </p>
            <p className="truncate text-[11px] text-brand-green-100">
              {dict.app.tagline}
            </p>
          </div>
        </Link>
      }
      languageNode={<LanguageSwitcher currentLocale={locale} />}
    />
  );
}
