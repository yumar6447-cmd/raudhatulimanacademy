import { Award, ClipboardList, FileText, MessageSquare } from "lucide-react";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { PortalProfileCard } from "@/components/PortalProfileCard";
import {
  DashboardIconGrid,
  type DashboardGridItem,
} from "@/components/DashboardIconGrid";

export const dynamic = "force-dynamic";

export default async function TeacherPortalPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["teacher"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [
    { data: profile },
    { data: rawAssignments },
    { data: sections },
    { data: classes },
  ] = await Promise.all([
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

  const cards: DashboardGridItem[] = [
    {
      href: "/portal/teacher/attendance",
      label: "Attendance & Lessons",
      description: "Mark attendance, homework & attachments",
      icon: ClipboardList,
      tone: "blue",
    },
    {
      href: "/portal/teacher/results",
      label: "Results & Tahfiz",
      description: "Scores, Tahfiz logs & report sheets",
      icon: FileText,
      tone: "green",
    },
    {
      href: "/portal/chat",
      label: "Parent & Student Chat",
      description: "Safe class communication",
      icon: MessageSquare,
      tone: "indigo",
    },
  ];

  // If this teacher also holds Facilitator appointment, add its tool right in the combined grid
  if (user.roles.includes("facilitator")) {
    cards.push({
      href: "/portal/facilitator",
      label: "Facilitator Portal",
      description: "Entrepreneurship courses & scores",
      icon: Award,
      tone: "amber",
    });
  }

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

        <DashboardIconGrid items={cards} columns={cards.length >= 4 ? 4 : 3} />
      </div>
    </PortalShell>
  );
}
