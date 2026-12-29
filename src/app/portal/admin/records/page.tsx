import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { AdminRecordsManager } from "@/components/AdminRecordsManager";

export default async function AdminRecordsPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [
    { data: students },
    { data: sections },
    { data: classes },
    { data: enrollments },
  ] = await Promise.all([
    supabase
      .from("students")
      .select(
        "id, admission_number, full_name, gender, dob, address, state, lga, status, archived_at"
      )
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("sections").select("id, name, slug").order("name"),
    supabase.from("classes").select("id, name, section_id").order("name"),
    supabase
      .from("student_enrollments")
      .select("student_id, class_id, section_id")
      .eq("status", "active"),
  ]);

  const classMap = new Map((classes ?? []).map((c) => [c.id, c.name]));
  const enrollmentMap = new Map<
    string,
    {
      classIds: string[];
      classNames: string[];
      sectionClasses: Array<{ section_id: string; class_id: string }>;
    }
  >();
  for (const e of enrollments ?? []) {
    if (!e.class_id) continue;
    const entry = enrollmentMap.get(e.student_id) ?? {
      classIds: [],
      classNames: [],
      sectionClasses: [],
    };
    if (!entry.classIds.includes(e.class_id)) {
      entry.classIds.push(e.class_id);
      const cname = classMap.get(e.class_id);
      if (cname) entry.classNames.push(cname);
    }
    if (e.section_id) {
      entry.sectionClasses.push({
        section_id: e.section_id,
        class_id: e.class_id,
      });
    }
    enrollmentMap.set(e.student_id, entry);
  }

  const enrichedStudents = (students ?? []).map((s) => ({
    ...s,
    classIds: enrollmentMap.get(s.id)?.classIds ?? [],
    classNames: enrollmentMap.get(s.id)?.classNames ?? [],
    sectionClasses: enrollmentMap.get(s.id)?.sectionClasses ?? [],
  }));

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
            Student &amp; Staff Registration &amp; Records
          </h1>
          <p className="text-sm text-slate-600">
            Direct registration, Excel/CSV bulk import, class filtering, class
            changes, and student lifecycle management.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Control Centre
        </Link>
      </div>

      <AdminRecordsManager
        students={enrichedStudents}
        sections={sections ?? []}
        classes={classes ?? []}
      />
    </PortalShell>
  );
}
