import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";

export default async function StaffPortalPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["staff"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [{ data: announcements }, { data: leaves }] = await Promise.all([
    supabase
      .from("announcements")
      .select("id, title, body, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("leave_requests")
      .select("id, start_date, end_date, reason, status")
      .eq("staff_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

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
            Staff Portal
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            School announcements and your leave request history.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-brand-blue-900">
              Announcements
            </h2>
            {!announcements?.length ? (
              <p className="mt-3 text-sm text-slate-600">No announcements.</p>
            ) : (
              <ul className="mt-3 space-y-3 text-sm">
                {announcements.map((a) => (
                  <li key={a.id} className="border-b border-slate-100 pb-2">
                    <p className="font-semibold">{a.title}</p>
                    <p className="text-xs text-slate-600">{a.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-brand-green-900">
              My Leave Requests
            </h2>
            {!leaves?.length ? (
              <p className="mt-3 text-sm text-slate-600">
                No leave requests submitted.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {leaves.map((l) => (
                  <li key={l.id} className="flex justify-between border-b border-slate-100 pb-2">
                    <span>
                      {l.start_date} → {l.end_date}
                    </span>
                    <span className="font-semibold uppercase">{l.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </PortalShell>
  );
}
