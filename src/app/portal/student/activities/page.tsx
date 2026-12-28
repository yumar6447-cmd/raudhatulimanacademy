import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

interface ActivityRow {
  id: string;
  activity_type: string;
  title: string;
  description: string;
  due_date: string | null;
  created_at: string;
  attachment_url?: string | null;
  attachment_name?: string | null;
}

export default async function StudentActivitiesPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["student"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  let { data: activities, error } = await supabase
    .from("class_activities")
    .select(
      "id, activity_type, title, description, due_date, created_at, attachment_url, attachment_name"
    )
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) {
    const fallback = await supabase
      .from("class_activities")
      .select("id, activity_type, title, description, due_date, created_at")
      .order("created_at", { ascending: false })
      .limit(40);
    activities = (fallback.data ?? []).map((a) => ({
      ...a,
      attachment_url: null,
      attachment_name: null,
    }));
  }

  const list = (activities ?? []) as ActivityRow[];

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
        <p className="mt-1 text-xs text-slate-600">
          View daily lesson records, assignments, remarks, and download attached
          Word, PDF, or other files.
        </p>
        {list.length === 0 ? (
          <p className="mt-4 text-sm text-slate-600">
            No homework or lesson records posted yet.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {list.map((act) => (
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
                <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-700">
                  {act.description}
                </p>
                {act.attachment_url && (
                  <div className="mt-3">
                    <a
                      href={act.attachment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={act.attachment_name ?? undefined}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-1.5 text-xs font-semibold text-brand-green-900 hover:bg-brand-green-100"
                    >
                      Download Attachment:{" "}
                      {act.attachment_name ?? "Open File"}
                    </a>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </PortalShell>
  );
}
