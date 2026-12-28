import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { AdminResultsManager } from "@/components/AdminResultsManager";

export default async function AdminResultsPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [{ data: sections }, { data: classes }, { data: session }, { data: rawResults }] =
    await Promise.all([
      supabase.from("sections").select("id, name").order("name"),
      supabase.from("classes").select("id, name, section_id").order("level_order"),
      supabase
        .from("academic_sessions")
        .select("id")
        .eq("is_current", true)
        .maybeSingle(),
      supabase
        .from("results")
        .select(
          "id, total, grade, status, section_id, class_id, subject_id, students(full_name), subjects(name)"
        )
        .order("updated_at", { ascending: false })
        .limit(200),
    ]);

  const secMap = new Map((sections ?? []).map((s) => [s.id, s.name]));
  const clsMap = new Map((classes ?? []).map((c) => [c.id, c.name]));

  const results = (rawResults ?? []).map((r) => {
    const st = r.students as unknown as { full_name: string } | null;
    const sb = r.subjects as unknown as { name: string } | null;
    return {
      id: r.id,
      studentName: st?.full_name ?? "Student",
      subjectName: sb?.name ?? "Subject",
      sectionName: secMap.get(r.section_id) ?? "Section",
      className: clsMap.get(r.class_id) ?? "Class",
      section_id: r.section_id,
      class_id: r.class_id,
      total: Number(r.total),
      grade: r.grade,
      status: r.status,
    };
  });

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
            Results, Grading &amp; Publishing
          </h1>
          <p className="text-sm text-slate-600">
            Configure section assessment weights, approve/publish results, and
            manage fee restriction settings.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Control Centre
        </Link>
      </div>

      <AdminResultsManager
        sections={sections ?? []}
        classes={classes ?? []}
        currentSessionId={session?.id ?? null}
        restrictUnpaidResults={settings.restrict_unpaid_results}
        results={results}
      />
    </PortalShell>
  );
}
