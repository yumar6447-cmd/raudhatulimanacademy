import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function StudentActivitiesPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["student"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: activities } = await supabase
    .from("class_activities")
    .select("id, activity_type, title, description, due_date, created_at")
    .order("created_at", { ascending: false })
    .limit(40);

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-amber-600">
          Homework, Lessons &amp; Remarks
        </h1>
        {!activities?.length ? (
          <p className="mt-4 text-sm text-slate-600">
            No homework or lesson records posted yet.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {activities.map((act) => (
              <li
                key={act.id}
                className="rounded-xl border border-slate-100 bg-slate-50/50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-brand-blue-900">
                    [{act.activity_type.toUpperCase()}] {act.title}
                  </p>
                  {act.due_date && (
                    <span className="text-xs font-semibold text-amber-700">
                      Due: {act.due_date}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm text-slate-700">
                  {act.description}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PortalShell>
  );
}
