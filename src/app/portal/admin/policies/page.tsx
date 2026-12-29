import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { AdminPoliciesManager } from "@/components/AdminPoliciesManager";

export const dynamic = "force-dynamic";

export default async function AdminPoliciesPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [
    { data: policy },
    { data: sections },
    { data: classes },
    { data: windows },
    { data: programs },
    { data: reversedPayments },
  ] = await Promise.all([
    supabase
      .from("school_policies")
      .select("policy_key, title, version, body, status")
      .eq("policy_key", "registration_agreement")
      .maybeSingle(),
    supabase.from("sections").select("id, name").order("name"),
    supabase.from("classes").select("id, name, section_id").order("name"),
    supabase
      .from("registration_windows")
      .select("id, section_id, class_id, is_open, capacity_limit")
      .order("created_at", { ascending: false }),
    supabase
      .from("school_programs")
      .select("id, item_type, title, description, status")
      .order("created_at", { ascending: false }),
    supabase
      .from("payments")
      .select("id, amount_kobo, provider_reference, hidden_from_portals")
      .eq("status", "reversed")
      .order("paid_at", { ascending: false })
      .limit(50),
  ]);

  const agreement = policy ?? {
    policy_key: "registration_agreement",
    title: "Raudhatul Iman Academy — Parent & Student Registration Agreement",
    version: "1.0",
    body: "1. School rules, fee payment policy, attendance, discipline, and NDPA 2023 data & photo consent.",
    status: "published",
  };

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
            Policies, Registration Limits &amp; Archive Control
          </h1>
          <p className="text-sm text-slate-600">
            Edit the registration agreement, open/close sections and classes,
            manage programs/projects, and control reversed payment visibility.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Dashboard
        </Link>
      </div>

      <AdminPoliciesManager
        agreement={agreement}
        sections={sections ?? []}
        classes={classes ?? []}
        windows={windows ?? []}
        programs={programs ?? []}
        reversedPayments={reversedPayments ?? []}
      />
    </PortalShell>
  );
}
