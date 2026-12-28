import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { PortalProfileCard } from "@/components/PortalProfileCard";
import { SchoolBankDetailsCard } from "@/components/SchoolBankDetailsCard";
import { PayOnlineButton } from "@/components/PayOnlineButton";
import { EntrepreneurshipEnrolPanel } from "@/components/EntrepreneurshipEnrolPanel";

interface InvoiceItemRow {
  id: string;
  description: string;
  category: string;
  amount_kobo: number;
}

interface ChildInvoiceRow {
  id: string;
  student_id: string;
  invoice_number: string;
  total_kobo: number;
  paid_kobo: number;
  status: string;
  invoice_items?: InvoiceItemRow[] | null;
}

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
  const [{ data: children }, { data: entCourses }] = await Promise.all([
    supabase
      .from("students")
      .select("id, admission_number, full_name, gender, status, photo_url")
      .order("full_name", { ascending: true }),
    supabase
      .from("entrepreneurship_courses")
      .select("id, title, fee_kobo")
      .eq("is_active", true),
  ]);

  const childList = children ?? [];
  const childIds = childList.map((c) => c.id);

  // Load invoices for ALL children so parent sees each child's fees & combined TOTAL
  const { data: allInvoicesRaw } =
    childIds.length > 0
      ? await supabase
          .from("invoices")
          .select(
            "id, student_id, invoice_number, total_kobo, paid_kobo, status, invoice_items(id, description, category, amount_kobo)"
          )
          .in("student_id", childIds)
          .order("issued_at", { ascending: false })
      : { data: [] };

  const allInvoices = (allInvoicesRaw ?? []) as unknown as ChildInvoiceRow[];

  const childFeeSummary = childList.map((child) => {
    const invs = allInvoices.filter((i) => i.student_id === child.id);
    const billed = invs.reduce((s, i) => s + Number(i.total_kobo ?? 0), 0);
    const paid = invs.reduce((s, i) => s + Number(i.paid_kobo ?? 0), 0);
    return {
      ...child,
      billed,
      paid,
      balance: Math.max(0, billed - paid),
      invoiceCount: invs.length,
    };
  });

  const combinedBilled = childFeeSummary.reduce((s, c) => s + c.billed, 0);
  const combinedPaid = childFeeSummary.reduce((s, c) => s + c.paid, 0);
  const combinedBalance = Math.max(0, combinedBilled - combinedPaid);

  const selectedChild =
    childList.find((c) => c.id === params.child) ?? childList[0] ?? null;

  const selectedInvoices = selectedChild
    ? allInvoices.filter((i) => i.student_id === selectedChild.id)
    : [];

  const [{ data: receipts }, { data: entEnrollments }] = selectedChild
    ? await Promise.all([
        supabase
          .from("receipts")
          .select("id, receipt_number")
          .eq("student_id", selectedChild.id)
          .order("issued_at", { ascending: false }),
        supabase
          .from("course_enrollments")
          .select(
            "id, course_id, status, certificate_issued_at, entrepreneurship_courses(title)"
          )
          .eq("student_id", selectedChild.id),
      ])
    : [{ data: [] }, { data: [] }];

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="space-y-6">
        {/* Parent Profile Card with Photo Upload */}
        <PortalProfileCard
          user={user}
          extra={[
            { label: "Linked Children", value: String(childList.length) },
            {
              label: "Total Family Balance",
              value: `₦${(combinedBalance / 100).toLocaleString()}`,
            },
          ]}
        />

        {/* Combined Total Fees Across ALL Children */}
        {childList.length > 0 && (
          <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-brand-blue-900">
                  My Children &amp; Combined School Fees ({childList.length})
                </h2>
                <p className="text-xs text-slate-600">
                  Summary of school fees, penalties, and other fees for each
                  child and your total family balance.
                </p>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                Total Balance: ₦{(combinedBalance / 100).toLocaleString()}
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-brand-blue-100 bg-brand-blue-50/40 p-4">
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Combined Billed (All Children)
                </p>
                <p className="mt-1 text-xl font-extrabold text-brand-blue-900">
                  ₦{(combinedBilled / 100).toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-brand-green-100 bg-brand-green-50/40 p-4">
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Combined Paid (All Children)
                </p>
                <p className="mt-1 text-xl font-extrabold text-brand-green-700">
                  ₦{(combinedPaid / 100).toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Combined Outstanding
                </p>
                <p className="mt-1 text-xl font-extrabold text-amber-700">
                  ₦{(combinedBalance / 100).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 pr-3">Child Name</th>
                    <th className="py-2 pr-3">Admission No</th>
                    <th className="py-2 pr-3 text-right">Billed</th>
                    <th className="py-2 pr-3 text-right">Paid</th>
                    <th className="py-2 pr-3 text-right">Balance</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {childFeeSummary.map((c) => (
                    <tr
                      key={c.id}
                      className={
                        selectedChild?.id === c.id ? "bg-brand-blue-50/50" : ""
                      }
                    >
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {c.full_name}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">
                        {c.admission_number}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono">
                        ₦{(c.billed / 100).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-brand-green-700">
                        ₦{(c.paid / 100).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-bold text-amber-700">
                        ₦{(c.balance / 100).toLocaleString()}
                      </td>
                      <td className="py-2.5 text-right">
                        <Link
                          href={`/portal/parent?child=${c.id}`}
                          className={`rounded-lg px-2.5 py-1 font-semibold ${
                            selectedChild?.id === c.id
                              ? "bg-brand-blue-600 text-white"
                              : "border border-brand-blue-200 bg-white text-brand-blue-800 hover:bg-brand-blue-50"
                          }`}
                        >
                          {selectedChild?.id === c.id
                            ? "Viewing"
                            : "View Details"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-bold">
                  <tr>
                    <td className="py-2.5 pr-3" colSpan={2}>
                      TOTAL FOR ALL CHILDREN ({childList.length})
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono">
                      ₦{(combinedBilled / 100).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-brand-green-700">
                      ₦{(combinedPaid / 100).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-amber-700">
                      ₦{(combinedBalance / 100).toLocaleString()}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        )}

        {/* Official School Bank Account Details */}
        <SchoolBankDetailsCard />

        {childList.length === 0 && (
          <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 text-sm text-slate-600 shadow-sm">
            No children linked to your parent account yet.
          </div>
        )}

        {/* Selected Child Detail View */}
        {selectedChild && (
          <div className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-brand-green-900">
                Selected Child: {selectedChild.full_name}
              </h2>
              <span className="rounded-full bg-brand-green-50 px-3 py-1 font-mono text-xs font-semibold text-brand-green-900">
                {selectedChild.admission_number}
              </span>
            </div>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-slate-500">Gender</dt>
                <dd className="capitalize">{selectedChild.gender}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Status</dt>
                <dd className="uppercase">{selectedChild.status}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Report Card</dt>
                <dd>
                  <Link
                    href={`/portal/reports/${selectedChild.id}`}
                    className="font-semibold text-brand-blue-700 hover:underline"
                  >
                    View Published Report Card
                  </Link>
                </dd>
              </div>
            </dl>

            {/* Itemised Invoices & Online Payment */}
            <div className="mt-6 border-t border-slate-100 pt-4">
              <h3 className="text-sm font-bold text-slate-900">
                Itemised School Fees, Penalties &amp; Other Fees
              </h3>
              {selectedInvoices.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No invoices issued for {selectedChild.full_name} yet.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {selectedInvoices.map((inv) => {
                    const balance = Math.max(
                      0,
                      Number(inv.total_kobo ?? 0) - Number(inv.paid_kobo ?? 0)
                    );
                    const items = inv.invoice_items ?? [];
                    return (
                      <div
                        key={inv.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-mono text-xs font-bold text-brand-blue-900">
                              {inv.invoice_number}
                            </p>
                            <p className="text-xs text-slate-600">
                              Total: ₦
                              {(Number(inv.total_kobo) / 100).toLocaleString()}{" "}
                              · Paid: ₦
                              {(Number(inv.paid_kobo) / 100).toLocaleString()} ·{" "}
                              <strong className="text-amber-700">
                                Balance: ₦{(balance / 100).toLocaleString()}
                              </strong>
                            </p>
                          </div>
                          {balance > 0 && (
                            <PayOnlineButton
                              invoiceId={inv.id}
                              balanceNaira={Math.ceil(balance / 100)}
                            />
                          )}
                        </div>
                        {items.length > 0 && (
                          <div className="mt-3 border-t border-slate-200 pt-2">
                            <ul className="space-y-1 text-xs">
                              {items.map((it) => (
                                <li
                                  key={it.id}
                                  className="flex items-center justify-between gap-2"
                                >
                                  <span className="text-slate-700">
                                    {it.description}{" "}
                                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                                      {it.category.replace("_", " ")}
                                    </span>
                                  </span>
                                  <span className="font-mono font-semibold text-slate-900">
                                    ₦
                                    {(
                                      Number(it.amount_kobo) / 100
                                    ).toLocaleString()}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Receipts */}
            {receipts && receipts.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-4">
                <h3 className="text-sm font-bold text-slate-900">
                  Official Receipts
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {receipts.map((r) => (
                    <Link
                      key={r.id}
                      href={`/portal/receipts/${r.id}`}
                      className="rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-1.5 font-mono text-xs font-semibold text-brand-green-900"
                    >
                      {r.receipt_number}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Entrepreneurship */}
            {entCourses && entCourses.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-4">
                <EntrepreneurshipEnrolPanel
                  studentId={selectedChild.id}
                  courses={entCourses}
                  enrollments={(entEnrollments ?? []).map((e) => ({
                    id: e.id,
                    course_id: e.course_id,
                    status: e.status,
                    certificate_issued_at: e.certificate_issued_at,
                    courseTitle:
                      (
                        e.entrepreneurship_courses as unknown as {
                          title: string;
                        } | null
                      )?.title ?? "Course",
                  }))}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </PortalShell>
  );
}
