import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { SchoolLogo } from "@/components/SchoolLogo";

export default async function ReportCardPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const user = await getCurrentUserContext();
  if (!user) notFound();

  const { studentId } = await params;
  const [{ locale }, settings] = await Promise.all([
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();

  const [{ data: student }, { data: results }, { data: tahfizLogs }, { data: unpaidInv }, { data: reportSheets }] =
    await Promise.all([
      supabase
        .from("students")
        .select("id, full_name, admission_number, gender")
        .eq("id", studentId)
        .single(),
      supabase
        .from("results")
        .select(
          "id, scores, total, grade, remark, status, subjects(name), sections(name, slug)"
        )
        .eq("student_id", studentId)
        .eq("status", "published"),
      supabase
        .from("tahfiz_logs")
        .select(
          "id, log_date, surah, ayah_from, ayah_to, juz, tajweed_score, remarks"
        )
        .eq("student_id", studentId)
        .order("log_date", { ascending: false })
        .limit(10),
      supabase
        .from("invoices")
        .select("id, status")
        .eq("student_id", studentId)
        .in("status", ["issued", "partial"])
        .limit(1),
      supabase
        .from("student_report_sheets")
        .select("id, title, image_url, created_at")
        .eq("student_id", studentId)
        .order("created_at", { ascending: false }),
    ]);

  if (!student) notFound();

  const isRestricted =
    settings.restrict_unpaid_results &&
    (user.role === "parent" || user.role === "student") &&
    (unpaidInv?.length ?? 0) > 0;

  if (isRestricted) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          <h1 className="text-lg font-bold">Result Viewing Restricted</h1>
          <p className="mt-2">
            School fee balance is outstanding for the current term. Please
            complete fee payment to view published results.
          </p>
          <Link
            href={user.role === "parent" ? "/portal/parent" : "/portal/student"}
            className="mt-4 inline-block font-semibold text-brand-blue-700 underline"
          >
            ← Back to Portal
          </Link>
        </div>
      </main>
    );
  }

  const rows = results ?? [];
  const average =
    rows.length > 0
      ? (
          rows.reduce((s, r) => s + Number(r.total), 0) / rows.length
        ).toFixed(2)
      : "0.00";

  const isArabic = locale === "ar";

  return (
    <main
      dir={isArabic ? "rtl" : "ltr"}
      className="min-h-screen bg-slate-100 p-6 print:bg-white print:p-0"
    >
      <div className="mx-auto max-w-3xl rounded-2xl border border-brand-blue-200 bg-white p-8 shadow-sm print:border-0 print:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <SchoolLogo
              logoUrl={settings.logo_url}
              schoolName={settings.school_name}
              size="md"
            />
            <div>
              <h1 className="text-xl font-bold text-brand-blue-900">
                {settings.school_name}
              </h1>
              <p className="text-xs text-slate-600">
                {isArabic ? "تقرير الدرجات الأكاديمية" : "Termly Student Report Card"}
              </p>
            </div>
          </div>
          <div className="text-right text-xs">
            <p className="font-bold">{student.full_name}</p>
            <p className="font-mono text-slate-600">
              {student.admission_number}
            </p>
          </div>
        </div>

        <section className="mt-6">
          <h2 className="text-sm font-bold text-brand-blue-900">
            {isArabic ? "النتائج المنشورة" : "Published Academic Results"}
          </h2>
          {rows.length === 0 ? (
            <p className="mt-2 text-xs text-slate-600">
              No published results yet.
            </p>
          ) : (
            <table className="mt-3 w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-brand-blue-50/50">
                  <th className="p-2">{isArabic ? "المادة" : "Subject"}</th>
                  <th className="p-2">{isArabic ? "القسم" : "Section"}</th>
                  <th className="p-2">CA1</th>
                  <th className="p-2">CA2</th>
                  <th className="p-2">{isArabic ? "الامتحان" : "Exam"}</th>
                  <th className="p-2">{isArabic ? "المجموع" : "Total"}</th>
                  <th className="p-2">{isArabic ? "التقدير" : "Grade"}</th>
                  <th className="p-2">{isArabic ? "ملاحظة" : "Remark"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const sc = r.scores as { ca1?: number; ca2?: number; exam?: number };
                  const sb = r.subjects as unknown as { name: string } | null;
                  const sec = r.sections as unknown as { name: string } | null;
                  return (
                    <tr key={r.id}>
                      <td className="p-2 font-semibold">{sb?.name ?? "Subject"}</td>
                      <td className="p-2">{sec?.name ?? ""}</td>
                      <td className="p-2">{sc.ca1 ?? 0}</td>
                      <td className="p-2">{sc.ca2 ?? 0}</td>
                      <td className="p-2">{sc.exam ?? 0}</td>
                      <td className="p-2 font-bold">{r.total}</td>
                      <td className="p-2 font-bold text-brand-green-700">
                        {r.grade}
                      </td>
                      <td className="p-2">{r.remark}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <p className="mt-3 text-xs font-bold text-brand-blue-900">
            {isArabic ? "المعدل العام:" : "Overall Average:"} {average}%
          </p>
        </section>

        {tahfizLogs && tahfizLogs.length > 0 && (
          <section className="mt-8 border-t border-slate-200 pt-5">
            <h2 className="text-sm font-bold text-brand-green-900">
              {isArabic ? "متابعة التحفيظ" : "Tahfiz Memorisation & Tajweed"}
            </h2>
            <ul className="mt-2 space-y-1.5 text-xs">
              {tahfizLogs.map((t) => (
                <li key={t.id} className="flex justify-between border-b border-slate-100 py-1">
                  <span>
                    {t.log_date} — <strong>{t.surah}</strong> (Ayah {t.ayah_from}–
                    {t.ayah_to}, Juz {t.juz})
                  </span>
                  <span className="font-semibold text-brand-green-700">
                    Tajweed: {t.tajweed_score}%
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {reportSheets && reportSheets.length > 0 && (
          <section className="mt-8 border-t border-slate-200 pt-5">
            <h2 className="text-sm font-bold text-brand-blue-900">
              Uploaded Score &amp; Report Sheets
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {reportSheets.map((rs) => (
                <figure key={rs.id} className="rounded-xl border border-slate-200 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={rs.image_url}
                    alt={rs.title}
                    className="w-full rounded-lg object-contain"
                  />
                  <figcaption className="mt-1.5 text-xs font-medium text-slate-700">
                    {rs.title}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
