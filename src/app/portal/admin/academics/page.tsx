import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { AdminAcademicsManager } from "@/components/AdminAcademicsManager";

export default async function AdminAcademicsPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [
    { data: sections },
    { data: classes },
    { data: subjects },
    { data: assignments },
    { data: teachers },
    { data: leaves },
    { data: session },
    { data: term },
  ] = await Promise.all([
    supabase.from("sections").select("id, slug, name, description, is_active").order("name"),
    supabase.from("classes").select("id, name, section_id").order("level_order"),
    supabase.from("subjects").select("id, name, code, section_id, class_id").order("name"),
    supabase
      .from("teacher_assignments")
      .select("id, teacher_id, section_id, class_id"),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "teacher")
      .eq("status", "active"),
    supabase
      .from("leave_requests")
      .select("id, start_date, end_date, reason, status")
      .order("created_at", { ascending: false }),
    supabase
      .from("academic_sessions")
      .select("id")
      .eq("is_current", true)
      .maybeSingle(),
    supabase.from("terms").select("id").eq("is_current", true).maybeSingle(),
  ]);

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-blue-900">
            Sections, Classes, Subjects &amp; Assignments
          </h1>
          <p className="text-sm text-slate-600">
            Configure academic structure, assign teachers, post announcements,
            and review staff leave.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Control Centre
        </Link>
      </div>

      <AdminAcademicsManager
        sections={sections ?? []}
        classes={classes ?? []}
        subjects={subjects ?? []}
        assignments={assignments ?? []}
        teachers={teachers ?? []}
        leaves={leaves ?? []}
        currentSessionId={session?.id ?? null}
        currentTermId={term?.id ?? null}
      />
    </PortalShell>
  );
}
