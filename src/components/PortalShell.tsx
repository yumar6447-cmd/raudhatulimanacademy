import { SchoolLogo } from "@/components/SchoolLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import {
  PortalShellClient,
  type PortalMenuItem,
} from "@/components/PortalShellClient";
import type { Dictionary, Locale } from "@/lib/i18n/config";
import {
  ROLE_HOME_PATHS,
  type UserContext,
  type UserRole,
} from "@/lib/auth/roles";

interface PortalShellProps {
  user: UserContext;
  locale: Locale;
  dict: Dictionary;
  schoolName: string;
  logoUrl?: string | null;
  children: React.ReactNode;
}

const ROLE_MENUS: Record<UserRole, PortalMenuItem[]> = {
  student: [
    { href: "/portal/student", label: "Student Dashboard", iconKey: "dashboard" },
    { href: "/portal/student/biodata", label: "Student Biodata", iconKey: "users" },
    { href: "/portal/student/fees", label: "My Fees & Bank", iconKey: "card" },
    { href: "/portal/student/attendance", label: "Attendance", iconKey: "clipboard" },
    { href: "/portal/student/activities", label: "Homework & Lessons", iconKey: "book" },
    { href: "/portal/student/reports", label: "Report Sheets", iconKey: "file" },
    { href: "/portal/student/entrepreneurship", label: "Entrepreneurship", iconKey: "award" },
    { href: "/portal/chat", label: "Teacher Chat", iconKey: "chat" },
  ],
  parent: [
    { href: "/portal/parent", label: "Parent Dashboard", iconKey: "dashboard" },
    { href: "/portal/chat", label: "School Chat", iconKey: "chat" },
    { href: "/admissions", label: "Student Registration", iconKey: "cap" },
  ],
  teacher: [
    { href: "/portal/teacher", label: "Teacher Dashboard", iconKey: "dashboard" },
    { href: "/portal/teacher/attendance", label: "Mark Attendance", iconKey: "clipboard" },
    { href: "/portal/teacher/results", label: "Results & Tahfiz", iconKey: "file" },
    { href: "/portal/interviews", label: "Interview Panels", iconKey: "clipboard" },
    { href: "/portal/chat", label: "Parent/Student Chat", iconKey: "chat" },
  ],
  bursar: [
    { href: "/portal/bursar", label: "Bursar Dashboard", iconKey: "dashboard" },
    { href: "/portal/finance-charts", label: "Finance Charts", iconKey: "card" },
    { href: "/api/fees/export", label: "Export Excel Report", iconKey: "file" },
    { href: "/portal/chat", label: "School Chat", iconKey: "chat" },
  ],
  staff: [
    { href: "/portal/staff", label: "Staff Dashboard", iconKey: "dashboard" },
    { href: "/portal/staff/announcements", label: "Announcements", iconKey: "book" },
    { href: "/portal/staff/leave", label: "Leave Requests", iconKey: "clipboard" },
    { href: "/portal/special", label: "Awards & Calendar", iconKey: "award" },
    { href: "/portal/chat", label: "School Chat", iconKey: "chat" },
    { href: "/vacancies", label: "Vacancies", iconKey: "briefcase" },
  ],
  facilitator: [
    { href: "/portal/facilitator", label: "Facilitator Dashboard", iconKey: "dashboard" },
    { href: "/portal/chat", label: "School Chat", iconKey: "chat" },
    { href: "/entrepreneurship", label: "Courses Overview", iconKey: "award" },
  ],
  admin: [
    { href: "/portal/admin", label: "Admin Dashboard", iconKey: "dashboard" },
    { href: "/portal/admin/super", label: "Super Admin & Roles", iconKey: "shield" },
    { href: "/portal/admin/admissions", label: "Admissions Queue", iconKey: "cap" },
    { href: "/portal/admin/interviews", label: "Interviews", iconKey: "clipboard" },
    { href: "/portal/admin/policies", label: "Policies & Limits", iconKey: "settings" },
    { href: "/portal/admin/records", label: "Students & Staff", iconKey: "users" },
    { href: "/portal/admin/excel", label: "Excel Import Hub", iconKey: "file" },
    { href: "/portal/admin/academics", label: "Sections & Classes", iconKey: "book" },
    { href: "/portal/admin/fees", label: "Fees & Payments", iconKey: "card" },
    { href: "/portal/finance-charts", label: "Finance Charts", iconKey: "card" },
    { href: "/portal/admin/results", label: "Results & Grading", iconKey: "file" },
    { href: "/portal/admin/entrepreneurship", label: "Entrepreneurship", iconKey: "award" },
    { href: "/portal/admin/vacancies", label: "Staff Vacancies", iconKey: "briefcase" },
    { href: "/portal/admin/cms", label: "Website & CMS", iconKey: "globe" },
    { href: "/portal/admin/portal-settings", label: "Portal Settings", iconKey: "settings" },
    { href: "/portal/special", label: "Special Features", iconKey: "award" },
    { href: "/portal/live", label: "Live Classes (LiveKit)", iconKey: "chat" },
    { href: "/portal/chat", label: "Chat Safety Audit", iconKey: "chat" },
  ],
};

const ROLE_LABELS: Record<UserRole, string> = {
  student: "Student",
  parent: "Parent",
  teacher: "Teacher",
  bursar: "Bursar",
  staff: "Staff",
  facilitator: "Facilitator",
  admin: "Admin",
};

export function PortalShell({
  user,
  locale,
  dict,
  schoolName,
  logoUrl,
  children,
}: PortalShellProps) {
  // Combine menu items from ALL active appointments (deduplicated by href)
  const activeRoles =
    user.roles && user.roles.length > 0 ? user.roles : [user.role];

  const seen = new Set<string>();
  const combinedMenu: PortalMenuItem[] = [];
  for (const r of activeRoles) {
    for (const item of ROLE_MENUS[r] ?? []) {
      if (!seen.has(item.href)) {
        seen.add(item.href);
        combinedMenu.push(item);
      }
    }
  }
  combinedMenu.push({ href: "/", label: "Home Site", iconKey: "home" });

  const roleBadge = activeRoles.map((r) => ROLE_LABELS[r]).join(" · ");

  return (
    <PortalShellClient
      schoolName={schoolName}
      roleBadge={roleBadge}
      fullName={user.fullName}
      homeHref={ROLE_HOME_PATHS[user.role]}
      logoutLabel={dict.nav.logout}
      menuItems={combinedMenu}
      logoNode={
        <SchoolLogo logoUrl={logoUrl} schoolName={schoolName} size="sm" />
      }
      languageNode={<LanguageSwitcher currentLocale={locale} />}
    >
      {children}
    </PortalShellClient>
  );
}
