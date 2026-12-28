import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { FeesWorkspace } from "@/components/FeesWorkspace";

export async function loadFeesData() {
  const supabase = await createClient();
  const [
    { data: session },
    { data: term },
    { data: students },
    { data: classes },
    { data: enrollments },
    { data: invoices },
    { data: payments },
    { data: receipts },
    { data: reversals },
  ] = await Promise.all([
    supabase
      .from("academic_sessions")
      .select("id")
      .eq("is_current", true)
      .maybeSingle(),
    supabase.from("terms").select("id").eq("is_current", true).maybeSingle(),
    supabase
      .from("students")
      .select("id, admission_number, full_name")
      .eq("status", "active")
      .order("full_name"),
    supabase.from("classes").select("id, name, section_id").order("name"),
    supabase
      .from("student_enrollments")
      .select("student_id, class_id")
      .eq("is_active", true),
    supabase
      .from("invoices")
      .select("id, invoice_number, student_id, total_kobo, paid_kobo, status")
      .order("issued_at", { ascending: false }),
    supabase
      .from("payments")
      .select("id, amount_kobo, method, provider_reference, status")
      .order("paid_at", { ascending: false })
      .limit(50),
    supabase.from("receipts").select("id, payment_id"),
    supabase
      .from("payment_reversals")
      .select("id, amount_kobo, reason, status")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const classMap = new Map((classes ?? []).map((c) => [c.id, c.name]));
  const studentClassesMap = new Map<string, { ids: string[]; names: string[] }>();
  for (const e of enrollments ?? []) {
    if (!e.class_id) continue;
    const entry = studentClassesMap.get(e.student_id) ?? { ids: [], names: [] };
    if (!entry.ids.includes(e.class_id)) {
      entry.ids.push(e.class_id);
      const cname = classMap.get(e.class_id);
      if (cname) entry.names.push(cname);
    }
    studentClassesMap.set(e.student_id, entry);
  }

  const stMap = new Map((students ?? []).map((s) => [s.id, s.full_name]));
  const rcpMap = new Map((receipts ?? []).map((r) => [r.payment_id, r.id]));

  return {
    currentSessionId: session?.id ?? null,
    currentTermId: term?.id ?? null,
    classes: (classes ?? []).map((c) => ({ id: c.id, name: c.name })),
    students: (students ?? []).map((s) => ({
      ...s,
      classIds: studentClassesMap.get(s.id)?.ids ?? [],
      classNames: studentClassesMap.get(s.id)?.names ?? [],
    })),
    invoices: (invoices ?? []).map((i) => ({
      ...i,
      studentName: stMap.get(i.student_id) ?? "Student",
    })),
    payments: (payments ?? []).map((p) => ({
      ...p,
      receiptId: rcpMap.get(p.id),
    })),
    reversals: reversals ?? [],
  };
}

export default async function AdminFeesPage() {
  const [user, { locale, dict }, settings, data] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
    loadFeesData(),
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
            Fees, Invoices, Payments &amp; Reversals
          </h1>
          <p className="text-sm text-slate-600">
            Configure fee breakdowns, issue combined invoices, record payments,
            and approve reversals.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Control Centre
        </Link>
      </div>

      <FeesWorkspace isAdmin={true} {...data} />
    </PortalShell>
  );
}
