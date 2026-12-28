import Link from "next/link";
import { SchoolLogo } from "@/components/SchoolLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import type { Dictionary, Locale } from "@/lib/i18n/config";
import { ROLE_HOME_PATHS, type UserContext, type UserRole } from "@/lib/auth/roles";
import {
  LayoutDashboard,
  Home,
  MessageSquare,
  Users,
  BookOpen,
  FileText,
  CreditCard,
  Briefcase,
  Award,
  Globe,
  ShieldCheck,
  GraduationCap,
  LogOut,
  ClipboardList,
} from "lucide-react";

interface PortalShellProps {
  user: UserContext;
  locale: Locale;
  dict: Dictionary;
  schoolName: string;
  logoUrl?: string | null;
  children: React.ReactNode;
}

interface SidebarLink {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  danger?: boolean;
}

const ROLE_MENUS: Record<UserRole, SidebarLink[]> = {
  student: [
    { href: "/portal/student", label: "Dashboard", icon: LayoutDashboard },
    { href: "/portal/student/biodata", label: "Student Biodata", icon: Users },
    { href: "/portal/student/fees", label: "My Fees & Bank", icon: CreditCard },
    { href: "/portal/student/attendance", label: "Attendance", icon: ClipboardList },
    { href: "/portal/student/activities", label: "Homework & Lessons", icon: BookOpen },
    { href: "/portal/student/reports", label: "Report Sheets", icon: FileText },
    { href: "/portal/student/entrepreneurship", label: "Entrepreneurship", icon: Award },
    { href: "/portal/chat", label: "Teacher Chat", icon: MessageSquare },
    { href: "/", label: "Home Site", icon: Home },
  ],
  parent: [
    { href: "/portal/parent", label: "Dashboard", icon: LayoutDashboard },
    { href: "/portal/chat", label: "School Chat", icon: MessageSquare },
    { href: "/admissions", label: "New Admission", icon: GraduationCap },
    { href: "/", label: "Home Site", icon: Home },
  ],
  teacher: [
    { href: "/portal/teacher", label: "Dashboard", icon: LayoutDashboard },
    { href: "/portal/teacher/attendance", label: "Mark Attendance", icon: ClipboardList },
    { href: "/portal/teacher/results", label: "Results & Tahfiz", icon: FileText },
    { href: "/portal/chat", label: "Parent/Student Chat", icon: MessageSquare },
    { href: "/", label: "Home Site", icon: Home },
  ],
  bursar: [
    { href: "/portal/bursar", label: "Dashboard", icon: LayoutDashboard },
    { href: "/api/fees/export", label: "Export Excel Report", icon: FileText },
    { href: "/portal/chat", label: "School Chat", icon: MessageSquare },
    { href: "/", label: "Home Site", icon: Home },
  ],
  staff: [
    { href: "/portal/staff", label: "Dashboard", icon: LayoutDashboard },
    { href: "/portal/staff/announcements", label: "Announcements", icon: BookOpen },
    { href: "/portal/staff/leave", label: "Leave Requests", icon: ClipboardList },
    { href: "/portal/chat", label: "School Chat", icon: MessageSquare },
    { href: "/vacancies", label: "Vacancies", icon: Briefcase },
    { href: "/", label: "Home Site", icon: Home },
  ],
  facilitator: [
    { href: "/portal/facilitator", label: "Dashboard", icon: LayoutDashboard },
    { href: "/portal/chat", label: "School Chat", icon: MessageSquare },
    { href: "/entrepreneurship", label: "Courses Overview", icon: Award },
    { href: "/", label: "Home Site", icon: Home },
  ],
  admin: [
    { href: "/portal/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/portal/admin/super", label: "Super Admin Authority", icon: ShieldCheck },
    { href: "/portal/admin/admissions", label: "Admissions Queue", icon: GraduationCap },
    { href: "/portal/admin/records", label: "Students & Staff", icon: Users },
    { href: "/portal/admin/academics", label: "Sections & Classes", icon: BookOpen },
    { href: "/portal/admin/fees", label: "Fees & Payments", icon: CreditCard },
    { href: "/portal/admin/results", label: "Results & Grading", icon: FileText },
    { href: "/portal/admin/entrepreneurship", label: "Entrepreneurship", icon: Award },
    { href: "/portal/admin/vacancies", label: "Staff Vacancies", icon: Briefcase },
    { href: "/portal/admin/cms", label: "Website & CMS", icon: Globe },
    { href: "/portal/chat", label: "Chat Safety Audit", icon: MessageSquare },
    { href: "/", label: "Home Site", icon: Home },
  ],
};

const ROLE_LABELS: Record<UserRole, string> = {
  student: "STUDENTS",
  parent: "PARENTS",
  teacher: "TEACHERS",
  bursar: "BURSAR",
  staff: "STAFF",
  facilitator: "FACILITATORS",
  admin: "SUPER ADMIN",
};

export function PortalShell({
  user,
  locale,
  dict,
  schoolName,
  logoUrl,
  children,
}: PortalShellProps) {
  const menuItems = ROLE_MENUS[user.role] ?? [];

  return (
    <div className="min-h-screen bg-slate-50/80">
      {/* Institutional Deep Green Top Header Bar (matching reference layout) */}
      <header className="sticky top-0 z-30 bg-brand-green-800 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <Link href={ROLE_HOME_PATHS[user.role]} className="flex items-center gap-3">
            <SchoolLogo logoUrl={logoUrl} schoolName={schoolName} size="sm" />
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-wide uppercase sm:text-base">
                {schoolName}: {ROLE_LABELS[user.role]}
              </p>
              <p className="text-[11px] text-brand-green-100">
                Unified Academic &amp; Portal System
              </p>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
            <div className="text-slate-900">
              <LanguageSwitcher currentLocale={locale} />
            </div>
            <span className="hidden text-brand-green-100 md:inline">
              Logged in as:{" "}
              <strong className="text-white">{user.fullName}</strong>
            </span>
            <form action="/api/auth/logout" method="POST">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {dict.nav.logout}
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Institutional Two-Column Shell: Left Menu Card + Right Workspace */}
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[248px_1fr]">
        <aside className="self-start">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="bg-brand-green-700 px-4 py-3 text-center text-sm font-bold tracking-wide text-white">
              Menu
            </div>
            <nav aria-label="Portal Menu" className="divide-y divide-slate-100">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    className={`flex items-center gap-2.5 px-4 py-3 text-xs font-semibold transition hover:bg-brand-green-50/70 sm:text-[13px] ${
                      item.danger
                        ? "text-red-700 hover:bg-red-50"
                        : "text-slate-800 hover:text-brand-green-900"
                    }`}
                  >
                    <Icon
                      className="h-4 w-4 shrink-0 text-brand-green-700"
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <div className="p-3">
                <form action="/api/auth/logout" method="POST">
                  <button
                    type="submit"
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Security / Sign Out
                  </button>
                </form>
              </div>
            </nav>
          </div>
        </aside>

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
