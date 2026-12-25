import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { PayOnlineButton } from "@/components/PayOnlineButton";
import { EntrepreneurshipEnrolPanel } from "@/components/EntrepreneurshipEnrolPanel";

export default async function ParentPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string }>;
}) {
  const [user, { locale, dict }, settings, params] = await Promise.all([
    requireRole(["parent"]),
    getServerI18n(),
    getSchoolSettings(),
    searchParams,
  ]);

  const supabase = await createClient();
  const { data: children } = await supabase
    .from("students")
    .select("id, admission_number, full_name, gender, status")
    .order("full_name", { ascending: true });

  const selectedChild =
    children?.find((c) => c.id === params.child) ?? children?.[0] ?? null;

  const [{ data: invoices }, { data: receipts }, { data: entCourses }, { data: entEnrollments }] =
    selectedChild
      ? await Promise.all([
          supabase
            .from("invoices")
            .select("id, invoice_number, total_kobo, paid_kobo, status")
            .eq("student_id", selectedChild.id)
            .order("issued_at", { ascending: false }),
          supabase
            .from("receipts")
            .select("id, receipt_number")
            .eq("student_id", selectedChild.id)
            .order("issued_at", { ascending: false }),
          supabase
            .from("entrepreneurship_courses")
            .select("id, title, fee_kobo")
            .eq("is_active", true),
          supabase
            .from("course_enrollments")
            .select(
              "id, course_id, status, certificate_issued_at, entrepreneurship_courses(title)"
            )
            .eq("student_id", selectedChild.id),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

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
            Parent Portal
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Switch between your linked children to view their records.
          </p>

          {children && children.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {children.map((child) => (
                <Link
                  key={child.id}
                  href={`/portal/parent?child=${child.id}`}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold ${
                    selectedChild?.id === child.id
                      ? "bg-brand-blue-600 text-white"
                      : "border border-brand-blue-200 bg-brand-blue-50 text-brand-blue-900"
                  }`}
                >
                  {child.full_name} ({child.admission_number})
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-600">
              No children linked to your parent account yet.
            </p>
          )}
        </div>

        {selectedChild && (
          <div className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-brand-green-900">
              {selectedChild.full_name}
            </h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-slate-500">Admission Number</dt>
                <dd className="font-mono font-semibold">
                  {selectedChild.admission_number}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Gender</dt>
                <dd className="capitalize">{selectedChild.gender}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Status</dt>
                <dd className="uppercase">{selectedChild.status}</dd>
              </div>
            </dl>

            <div className="mt-6 border-t border-slate-100 pt-4">
              <h3 className="text-sm font-bold text-slate-900">
                Invoices &amp; Online Payment
              </h3>
              {!invoices?.length ? (
                <p className="mt-2 text-xs text-slate-600">
                  No invoices issued yet.
                </p>
              ) : (
                <ul className="mt-2 space-y-3 text-xs">
                  {invoices.map((inv) => {
                    const balance = Math.max(
                      0,
                      (Number(inv.total_kobo) - Number(inv.paid_kobo)) / 100
                    );
                    return (
                      <li
                        key={inv.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3"
                      >
                        <div>
                          <p className="font-mono font-semibold">
                            {inv.invoice_number} ({inv.status})
                          </p>
                          <p className="text-slate-600">
                            Total: ₦
                            {(Number(inv.total_kobo) / 100).toLocaleString()} ·
                            Paid: ₦
                            {(Number(inv.paid_kobo) / 100).toLocaleString()}
                          </p>
                        </div>
                        {balance > 0 && (
                          <PayOnlineButton
                            invoiceId={inv.id}
                            balanceNaira={balance}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/portal/report-card/${selectedChild.id}`}
                  className="rounded-lg bg-brand-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-blue-700"
                >
                  View Printable Report Card &amp; Tahfiz Progress
                </Link>
              </div>
              {receipts && receipts.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {receipts.map((r) => (
                    <Link
                      key={r.id}
                      href={`/portal/receipts/${r.id}`}
                      className="rounded-lg border border-brand-blue-200 px-3 py-1 text-xs font-semibold text-brand-blue-700 hover:bg-brand-blue-50"
                    >
                      Receipt {r.receipt_number}
                    </Link>
                  ))}
                </div>
              )}

              <EntrepreneurshipEnrolPanel
                studentId={selectedChild.id}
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
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
