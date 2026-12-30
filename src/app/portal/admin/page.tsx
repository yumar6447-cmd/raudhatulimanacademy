import {
  Award,
  BookOpen,
  Briefcase,
  CreditCard,
  FileText,
  Globe,
  GraduationCap,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { AdminLogoUploader } from "@/components/AdminLogoUploader";
import {
  DashboardIconGrid,
  type DashboardGridItem,
} from "@/components/DashboardIconGrid";

export default async function AdminPortalPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const adminCards: DashboardGridItem[] = [
    {
      href: "/portal/admin/super",
      label: "Super Admin & Roles",
      description: "Accounts, approvals & multi-role appointments",
      icon: ShieldCheck,
      tone: "green",
    },
    {
      href: "/portal/admin/admissions",
      label: "Admissions Queue",
      description: "Review, approve or reject applications",
      icon: GraduationCap,
      tone: "blue",
    },
    {
      href: "/portal/admin/interviews",
      label: "Interview Scheduling",
      description: "Student & staff interviews, panels & calendar",
      icon: FileText,
      tone: "green",
    },
    {
      href: "/portal/admin/records",
      label: "Students & Staff",
      description: "Records, class filter & class changes",
      icon: Users,
      tone: "blue",
    },
    {
      href: "/portal/admin/excel",
      label: "Excel Import Hub",
      description: "Templates, preview, validation & bulk import",
      icon: FileText,
      tone: "green",
    },
    {
      href: "/portal/admin/academics",
      label: "Sections & Classes",
      description: "Subjects, teachers & leave requests",
      icon: BookOpen,
      tone: "green",
    },
    {
      href: "/portal/admin/fees",
      label: "Fees & Payments",
      description: "Separate fees, invoices & receipts",
      icon: CreditCard,
      tone: "amber",
    },
    {
      href: "/portal/admin/results",
      label: "Results & Grading",
      description: "Scores, report cards & publishing",
      icon: FileText,
      tone: "indigo",
    },
    {
      href: "/portal/admin/entrepreneurship",
      label: "Entrepreneurship",
      description: "Courses, facilitators & certificates",
      icon: Award,
      tone: "green",
    },
    {
      href: "/portal/admin/vacancies",
      label: "Staff Vacancies",
      description: "Open/close jobs & review CVs",
      icon: Briefcase,
      tone: "slate",
    },
    {
      href: "/portal/admin/cms",
      label: "Website & CMS",
      description: "News, events, gallery, pages & FAQ",
      icon: Globe,
      tone: "blue",
    },
    {
      href: "/portal/admin/portal-settings",
      label: "Portal Settings",
      description: "Student dashboard & leadership ranks",
      icon: Settings,
      tone: "slate",
    },
    {
      href: "/portal/chat",
      label: "Chat Safety Audit",
      description: "Review school chats & reports",
      icon: MessageSquare,
      tone: "indigo",
    },
    {
      href: "/portal/admin/policies",
      label: "Policies & Limits",
      description: "Agreement, open/close & reversed payments",
      icon: Settings,
      tone: "amber",
    },
    {
      href: "/portal/finance-charts",
      label: "Finance Charts",
      description: "Collections & payment methods",
      icon: CreditCard,
      tone: "green",
    },
    {
      href: "/portal/live",
      label: "Online Classes",
      description: "LiveKit voice, video & meetings",
      icon: MessageSquare,
      tone: "blue",
    },
    {
      href: "/portal/special",
      label: "Special Features",
      description: "Musabaqa, QR IDs, awards & elections",
      icon: Award,
      tone: "amber",
    },
  ];

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="space-y-6">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-brand-blue-900">
            {dict.admin.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Select a module below or open the ☰ menu to switch tools.
          </p>
        </div>

        <DashboardIconGrid items={adminCards} columns={4} />

        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">
            {dict.admin.logoSettings}
          </h2>
          <div className="mt-4">
            <AdminLogoUploader
              currentLogoUrl={settings.logo_url}
              schoolName={settings.school_name}
            />
          </div>
        </section>
      </div>
    </PortalShell>
  );
}
