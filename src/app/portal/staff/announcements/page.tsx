import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function StaffAnnouncementsPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["staff"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: announcements } = await supabase
    .from("announcements")
    .select("id, title, body, created_at")
    .order("created_at", { ascending: false })
    .limit(20);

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
            School Announcements
          </h1>
          <Link
            href="/portal/staff"
            className="text-xs font-semibold text-brand-blue-700 hover:underline"
          >
            ← Back to Dashboard
          </Link>
        </div>

        {!announcements?.length ? (
          <p className="mt-4 text-sm text-slate-600">No announcements yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {announcements.map((a) => (
              <li
                key={a.id}
                className="rounded-xl border border-slate-100 bg-slate-50/50 p-4"
              >
                <p className="font-bold text-brand-blue-900">{a.title}</p>
                <p className="mt-1 text-sm text-slate-700">{a.body}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PortalShell>
  );
}
