import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { AdminEntrepreneurshipManager } from "@/components/AdminEntrepreneurshipManager";

export default async function AdminEntrepreneurshipPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [{ data: courses }, { data: facilitators }, { data: rawEnr }] =
    await Promise.all([
      supabase
        .from("entrepreneurship_courses")
        .select("id, title, fee_kobo, capacity, schedule, is_active")
        .order("created_at"),
      supabase
        .from("profiles")
        .select("id, full_name")
        .eq("role", "facilitator")
        .eq("status", "active"),
      supabase
        .from("course_enrollments")
        .select("id, status, students(full_name), entrepreneurship_courses(title)")
        .order("created_at", { ascending: false }),
    ]);

  const enrollments = (rawEnr ?? []).map((e) => {
    const st = e.students as unknown as { full_name: string } | null;
    const c = e.entrepreneurship_courses as unknown as { title: string } | null;
    return {
      id: e.id,
      status: e.status,
      studentName: st?.full_name ?? "Student",
      courseTitle: c?.title ?? "Course",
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
            Entrepreneurship Management
          </h1>
          <p className="text-sm text-slate-600">
            Manage courses (Shop Maker, Tailor, and Admin-added), facilitators,
            certificates, and drop refunds.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Control Centre
        </Link>
      </div>

      <AdminEntrepreneurshipManager
        courses={courses ?? []}
        facilitators={facilitators ?? []}
        enrollments={enrollments}
      />
    </PortalShell>
  );
}
