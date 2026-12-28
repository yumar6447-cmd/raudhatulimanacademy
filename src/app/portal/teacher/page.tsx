import Link from "next/link";
import { ClipboardList, FileText, MessageSquare } from "lucide-react";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { PortalProfileCard } from "@/components/PortalProfileCard";

export const dynamic = "force-dynamic";

export default async function TeacherPortalPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["teacher"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [{ data: profile }, { data: rawAssignments }, { data: sections }, { data: classes }] =
    await Promise.all([
      supabase.from("profiles").select("phone").eq("id", user.id).maybeSingle(),
      supabase
        .from("teacher_assignments")
        .select("id, section_id, class_id")
        .eq("teacher_id", user.id),
      supabase.from("sections").select("id, name"),
      supabase.from("classes").select("id, name"),
    ]);

  const secMap = new Map((sections ?? []).map((s) => [s.id, s.name]));
  const clsMap = new Map((classes ?? []).map((c) => [c.id, c.name]));

  const assignedList = (rawAssignments ?? []).map(
    (a) =>
      `${secMap.get(a.section_id) ?? "Section"} — ${
        clsMap.get(a.class_id) ?? "Class"
      }`
  );

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="space-y-6">
        <PortalProfileCard
          user={user}
          phone={profile?.phone}
          extra={[
            {
              label: "Assigned Classes",
              value:
                assignedList.length > 0
                  ? assignedList.join(" · ")
                  : "None assigned yet",
            },
          ]}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <Link
            href="/portal/teacher/attendance"
            className="rounded-xl border border-brand-blue-100 bg-white p-5 shadow-sm transition hover:border-brand-blue-300 hover:shadow-md"
          >
            <ClipboardList className="h-7 w-7 text-brand-blue-600" />
            <h2 className="mt-3 font-bold text-brand-blue-900">
              Mark Attendance &amp; Lessons →
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Record daily attendance, lessons, homework, and remarks.
            </p>
          </Link>

          <Link
            href="/portal/teacher/results"
            className="rounded-xl border border-brand-green-100 bg-white p-5 shadow-sm transition hover:border-brand-green-300 hover:shadow-md"
          >
            <FileText className="h-7 w-7 text-brand-green-600" />
            <h2 className="mt-3 font-bold text-brand-green-900">
              Results, Tahfiz &amp; Report Upload →
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Enter class scores, Tahfiz logs, and upload JPG report sheets.
            </p>
          </Link>

          <Link
            href="/portal/chat"
            className="rounded-xl border border-brand-blue-100 bg-white p-5 shadow-sm transition hover:border-brand-blue-300 hover:shadow-md"
          >
            <MessageSquare className="h-7 w-7 text-indigo-600" />
            <h2 className="mt-3 font-bold text-brand-blue-900">
              Parent &amp; Student Chat →
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Communicate safely with assigned parents and students.
            </p>
          </Link>
        </div>
      </div>
    </PortalShell>
  );
}
