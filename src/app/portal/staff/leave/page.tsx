import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function StaffLeavePage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["staff"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: leaves } = await supabase
    .from("leave_requests")
    .select("id, start_date, end_date, reason, status")
    .eq("staff_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold text-amber-600">
            My Leave Requests
          </h1>
          <Link
            href="/portal/staff"
            className="text-xs font-semibold text-brand-blue-700 hover:underline"
          >
            ← Back to Dashboard
          </Link>
        </div>

        {!leaves?.length ? (
          <p className="mt-4 text-sm text-slate-600">
            No leave requests submitted yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 text-sm">
            {leaves.map((l) => (
              <li key={l.id} className="flex flex-wrap justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold">
                    {l.start_date} → {l.end_date}
                  </p>
                  <p className="text-xs text-slate-600">{l.reason}</p>
                </div>
                <span className="font-bold uppercase text-brand-green-700">
                  {l.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PortalShell>
  );
}
