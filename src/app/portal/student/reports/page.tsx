import Link from "next/link";
import { Download, Printer } from "lucide-react";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function StudentReportsPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["student"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: student } = await supabase
    .from("students")
    .select("id, full_name, admission_number")
    .eq("profile_id", user.id)
    .maybeSingle();

  const { data: reportSheets } = student
    ? await supabase
        .from("student_report_sheets")
        .select("id, title, image_url, created_at")
        .eq("student_id", student.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-amber-600">
              My Report Cards &amp; Score Sheets
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              View, print, or download your report cards and uploaded JPG score
              sheets.
            </p>
          </div>
          {student && (
            <Link
              href={`/portal/report-card/${student.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-blue-700"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Open Printable Report Card
            </Link>
          )}
        </div>

        {!reportSheets?.length ? (
          <p className="mt-6 text-sm text-slate-600">
            No uploaded JPG report sheets yet.
          </p>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reportSheets.map((rs) => (
              <div
                key={rs.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={rs.image_url}
                  alt={rs.title}
                  className="h-52 w-full bg-white object-contain p-2"
                />
                <div className="flex items-center justify-between gap-2 border-t bg-white p-3">
                  <span className="truncate text-xs font-semibold">
                    {rs.title}
                  </span>
                  <a
                    href={rs.image_url}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-brand-green-600 px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    Download
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PortalShell>
  );
}
