import Link from "next/link";
import {
  Award,
  BookOpen,
  ClipboardList,
  Download,
  FileText,
  Mail,
  MessageSquare,
  Printer,
  ShieldCheck,
  User,
} from "lucide-react";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { getStudentDashboardConfig } from "@/lib/portal/config";
import { PortalShell } from "@/components/PortalShell";
import { StudentPhotoUploader } from "@/components/StudentPhotoUploader";
import { SchoolBankDetailsCard } from "@/components/SchoolBankDetailsCard";
import { EntrepreneurshipEnrolPanel } from "@/components/EntrepreneurshipEnrolPanel";

const STATUS_BADGE: Record<string, string> = {
  new: "bg-sky-100 text-sky-800",
  active: "bg-emerald-100 text-emerald-800",
  returning: "bg-indigo-100 text-indigo-800",
  promoted: "bg-teal-100 text-teal-800",
  transferred: "bg-amber-100 text-amber-800",
  suspended: "bg-red-100 text-red-800",
  withdrawn: "bg-slate-200 text-slate-700",
  graduated: "bg-purple-100 text-purple-800",
};

export default async function StudentPortalPage() {
  const [user, { locale, dict }, settings, dashConfig] = await Promise.all([
    requireRole(["student"]),
    getServerI18n(),
    getSchoolSettings(),
    getStudentDashboardConfig(),
  ]);

  const supabase = await createClient();
  const [{ data: student }, { data: session }, { data: term }] =
    await Promise.all([
      supabase
        .from("students")
        .select(
          "id, admission_number, full_name, gender, dob, photo_url, address, state, lga, status"
        )
        .eq("profile_id", user.id)
        .maybeSingle(),
      supabase
        .from("academic_sessions")
        .select("name")
        .eq("is_current", true)
        .maybeSingle(),
      supabase
        .from("terms")
        .select("name")
        .eq("is_current", true)
        .maybeSingle(),
    ]);

  const [
    { data: enrollments },
    { data: attendance },
    { data: activities },
    { data: entCourses },
    { data: entEnrollments },
    { data: reportSheets },
    { data: receipts },
    { data: invoices },
  ] = student
    ? await Promise.all([
        supabase
          .from("student_enrollments")
          .select("id, sections(name), classes(name)")
          .eq("student_id", student.id)
          .eq("status", "active"),
        supabase
          .from("student_attendance")
          .select("attendance_date, status")
          .eq("student_id", student.id)
          .order("attendance_date", { ascending: false })
          .limit(10),
        supabase
          .from("class_activities")
          .select("id, activity_type, title, description, due_date")
          .order("created_at", { ascending: false })
          .limit(10),
        supabase
          .from("entrepreneurship_courses")
          .select("id, title, fee_kobo")
          .eq("is_active", true),
        supabase
          .from("course_enrollments")
          .select(
            "id, course_id, status, certificate_issued_at, entrepreneurship_courses(title)"
          )
          .eq("student_id", student.id),
        supabase
          .from("student_report_sheets")
          .select("id, title, image_url, created_at")
          .eq("student_id", student.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("receipts")
          .select("id, receipt_number")
          .eq("student_id", student.id)
          .order("issued_at", { ascending: false })
          .limit(5),
        supabase
          .from("invoices")
          .select("id, total_kobo, paid_kobo")
          .eq("student_id", student.id),
      ])
    : [
        { data: [] },
        { data: [] },
        { data: [] },
        { data: [] },
        { data: [] },
        { data: [] },
        { data: [] },
        { data: [] },
      ];

  const totalFeesBilled = (invoices ?? []).reduce(
    (s, i) => s + Number(i.total_kobo ?? 0),
    0
  );
  const totalFeesPaid = (invoices ?? []).reduce(
    (s, i) => s + Number(i.paid_kobo ?? 0),
    0
  );
  const totalFeesBalance = Math.max(0, totalFeesBilled - totalFeesPaid);

  const enrolledSummary = (enrollments ?? [])
    .map((e) => {
      const sec = (e.sections as unknown as { name: string } | null)?.name;
      const cls = (e.classes as unknown as { name: string } | null)?.name;
      return sec && cls ? `${sec} (${cls})` : sec || cls || "";
    })
    .filter(Boolean)
    .join(" · ");

  const iconTiles = [
    {
      label: "Biodata",
      href: "/portal/student/biodata",
      icon: User,
      color: "text-brand-green-600 bg-brand-green-50",
    },
    {
      label: "Contact",
      href: "/contact",
      icon: Mail,
      color: "text-sky-600 bg-sky-50",
    },
    {
      label: "Attendance",
      href: "/portal/student/attendance",
      icon: ClipboardList,
      color: "text-amber-600 bg-amber-50",
    },
    {
      label: "Homework",
      href: "/portal/student/activities",
      icon: BookOpen,
      color: "text-orange-600 bg-orange-50",
    },
    {
      label: "Report Card",
      href: student ? `/portal/report-card/${student.id}` : "/portal/student/reports",
      icon: FileText,
      color: "text-blue-600 bg-blue-50",
    },
    {
      label: "Report Sheets",
      href: "/portal/student/reports",
      icon: Download,
      color: "text-rose-600 bg-rose-50",
    },
    {
      label: "Receipts",
      href: receipts?.[0] ? `/portal/receipts/${receipts[0].id}` : "/portal/student/biodata",
      icon: Printer,
      color: "text-fuchsia-600 bg-fuchsia-50",
    },
    {
      label: "Entrepreneurship",
      href: "/portal/student/entrepreneurship",
      icon: Award,
      color: "text-teal-600 bg-teal-50",
    },
    {
      label: "Teacher Chat",
      href: "/portal/chat",
      icon: MessageSquare,
      color: "text-indigo-600 bg-indigo-50",
    },
    {
      label: "Account Info",
      href: "/portal/student/biodata",
      icon: ShieldCheck,
      color: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "My Fees & Bank",
      href: "/portal/student/fees",
      icon: Printer,
      color: "text-amber-700 bg-amber-50",
    },
  ];

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="space-y-6">
        {/* School Fees Quick Summary + Official Bank Details */}
        {student && (
          <section className="space-y-3 rounded-xl border border-brand-green/25 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-brand-blue-900">
                  My School Fees Summary
                </h2>
                <p className="text-xs text-slate-600">
                  Total Billed:{" "}
                  <strong>₦{(totalFeesBilled / 100).toLocaleString()}</strong> ·
                  Paid:{" "}
                  <strong className="text-brand-green-700">
                    ₦{(totalFeesPaid / 100).toLocaleString()}
                  </strong>{" "}
                  · Balance:{" "}
                  <strong className="text-amber-700">
                    ₦{(totalFeesBalance / 100).toLocaleString()}
                  </strong>
                </p>
              </div>
              <Link
                href="/portal/student/fees"
                className="rounded-lg bg-brand-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-blue-700"
              >
                View Full Fee Breakdown →
              </Link>
            </div>
            <SchoolBankDetailsCard compact />
          </section>
        )}
        {/* Institutional Dashboard Header Card (matching reference screenshot) */}
        <section
          id="biodata"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h1 className="text-2xl font-bold text-amber-600">
                {dashConfig.dashboard_title}
              </h1>
              <p className="mt-0.5 text-xs text-slate-600">
                {dashConfig.welcome_note}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {dashConfig.registration_guide_url ? (
                <a
                  href={dashConfig.registration_guide_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-brand-blue-600 px-3 py-1.5 text-[11px] font-bold uppercase text-white hover:bg-brand-blue-700"
                >
                  Registration Guide
                </a>
              ) : (
                <Link
                  href="/admissions"
                  className="rounded-lg bg-brand-blue-600 px-3 py-1.5 text-[11px] font-bold uppercase text-white hover:bg-brand-blue-700"
                >
                  Registration Guide
                </Link>
              )}
              {dashConfig.clearance_guide_url && (
                <a
                  href={dashConfig.clearance_guide_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-bold uppercase text-white hover:bg-red-700"
                >
                  Clearance Guide
                </a>
              )}
            </div>
          </div>

          <div className="mt-5 grid gap-6 md:grid-cols-[1fr_auto]">
            {student ? (
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs sm:text-sm">
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                        Reg/Admission Number:
                      </td>
                      <td className="px-4 py-2.5 font-mono font-bold text-brand-blue-900">
                        {student.admission_number}
                      </td>
                    </tr>
                    <tr>
                      <td className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                        Full Name:
                      </td>
                      <td className="px-4 py-2.5 font-semibold">
                        {student.full_name}
                      </td>
                    </tr>
                    <tr>
                      <td className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                        Section(s) &amp; Class:
                      </td>
                      <td className="px-4 py-2.5">
                        {enrolledSummary || "Pending class placement"}
                      </td>
                    </tr>
                    <tr>
                      <td className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                        Session | Term:
                      </td>
                      <td className="px-4 py-2.5">
                        {session?.name ?? "2026/2027"} |{" "}
                        {term?.name ?? "First"} Term
                      </td>
                    </tr>
                    <tr>
                      <td className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                        Gender | Status:
                      </td>
                      <td className="px-4 py-2.5 flex flex-wrap items-center gap-2">
                        <span className="capitalize">{student.gender}</span> |
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                            STATUS_BADGE[student.status] ??
                            "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {student.status}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Your student account is active. Contact the school Admin to link
                your student record and class placement.
              </div>
            )}

            {student && (
              <StudentPhotoUploader
                photoUrl={student.photo_url}
                studentName={student.full_name}
                studentId={student.id}
              />
            )}
          </div>

          {/* Downloads Bar */}
          <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4 text-xs">
            <span className="font-bold text-slate-700">Downloads:</span>
            {student && dashConfig.show_report_card && (
              <Link
                href={`/portal/report-card/${student.id}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-brand-green-600 px-3 py-1.5 font-bold uppercase text-white hover:bg-brand-green-700"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Report Card
              </Link>
            )}
            {dashConfig.handbook_url && (
              <a
                href={dashConfig.handbook_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-brand-green-700 px-3 py-1.5 font-bold uppercase text-white hover:bg-brand-green-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Student Handbook
              </a>
            )}
            {dashConfig.exam_regulation_url && (
              <a
                href={dashConfig.exam_regulation_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 font-bold uppercase text-white hover:bg-amber-600"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Exam Regulation
              </a>
            )}
          </div>

          {/* Colorful Institutional Icon Grid */}
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3 md:grid-cols-5">
            {iconTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.label}
                  href={tile.href}
                  className="group flex flex-col items-center gap-2 rounded-xl border border-slate-100 p-4 text-center transition hover:border-brand-blue-200 hover:bg-brand-blue-50/40 hover:shadow-sm"
                >
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-xl transition group-hover:scale-105 ${tile.color}`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold text-slate-800">
                    {tile.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Downloadable Report Sheets (JPG/PNG uploaded by Teacher + Printable Card) */}
        {student && dashConfig.show_report_card && (
          <section
            id="reports"
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-brand-blue-900">
                  My Report Cards &amp; Score Sheets
                </h2>
                <p className="text-xs text-slate-600">
                  Open and download your printable termly report card or uploaded
                  score sheets.
                </p>
              </div>
              <Link
                href={`/portal/report-card/${student.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-blue-700"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Open Printable Report Card
              </Link>
            </div>

            {reportSheets && reportSheets.length > 0 ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {reportSheets.map((rs) => (
                  <div
                    key={rs.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={rs.image_url}
                      alt={rs.title}
                      className="h-44 w-full bg-white object-contain p-2"
                    />
                    <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white p-3">
                      <span className="truncate text-xs font-semibold text-slate-800">
                        {rs.title}
                      </span>
                      <a
                        href={rs.image_url}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-md bg-brand-green-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-brand-green-700"
                      >
                        <Download className="h-3 w-3" aria-hidden="true" />
                        Download
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-600">
                No uploaded JPG report sheets yet. Use{" "}
                <strong>Open Printable Report Card</strong> above for your
                published results.
              </p>
            )}
          </section>
        )}

        {/* Entrepreneurship */}
        {student && dashConfig.show_entrepreneurship && (
          <section
            id="entrepreneurship"
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <EntrepreneurshipEnrolPanel
              studentId={student.id}
              courses={entCourses ?? []}
              enrollments={(entEnrollments ?? []).map((e) => ({
                id: e.id,
                course_id: e.course_id,
                courseTitle:
                  (
                    e.entrepreneurship_courses as unknown as {
                      title: string;
                    } | null
                  )?.title ?? "Course",
                status: e.status,
                certificate_issued_at: e.certificate_issued_at,
              }))}
            />
          </section>
        )}

        {/* Attendance & Class Activities */}
        <div className="grid gap-6 lg:grid-cols-2">
          {dashConfig.show_attendance && (
            <section
              id="attendance"
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h2 className="text-lg font-bold text-brand-blue-900">
                Recent Attendance
              </h2>
              {!attendance?.length ? (
                <p className="mt-3 text-sm text-slate-600">
                  No attendance records yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 text-sm">
                  {attendance.map((a, idx) => (
                    <li key={idx} className="flex justify-between py-2">
                      <span>{a.attendance_date}</span>
                      <span className="font-semibold capitalize text-brand-green-700">
                        {a.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {dashConfig.show_activities && (
            <section
              id="activities"
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h2 className="text-lg font-bold text-brand-green-900">
                Class Activities &amp; Homework
              </h2>
              {!activities?.length ? (
                <p className="mt-3 text-sm text-slate-600">
                  No class activities posted yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-3 text-sm">
                  {activities.map((act) => (
                    <li
                      key={act.id}
                      className="border-b border-slate-100 pb-2 last:border-0"
                    >
                      <p className="font-semibold">
                        [{act.activity_type}] {act.title}
                      </p>
                      <p className="text-xs text-slate-600">{act.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </PortalShell>
  );
}
