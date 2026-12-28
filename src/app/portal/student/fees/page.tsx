import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { SchoolBankDetailsCard } from "@/components/SchoolBankDetailsCard";
import { PayOnlineButton } from "@/components/PayOnlineButton";

interface InvoiceItemRow {
  id: string;
  description: string;
  category: string;
  amount_kobo: number;
}

export default async function StudentFeesPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["student"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: student } = await supabase
    .from("students")
    .select("id, admission_number, full_name")
    .eq("profile_id", user.id)
    .maybeSingle();

  const [{ data: invoices }, { data: receipts }] = student
    ? await Promise.all([
        supabase
          .from("invoices")
          .select(
            "id, invoice_number, total_kobo, paid_kobo, status, issued_at, invoice_items(id, description, category, amount_kobo)"
          )
          .eq("student_id", student.id)
          .order("issued_at", { ascending: false }),
        supabase
          .from("receipts")
          .select("id, receipt_number, issued_at")
          .eq("student_id", student.id)
          .order("issued_at", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }];

  const totalBilled = (invoices ?? []).reduce(
    (sum, inv) => sum + Number(inv.total_kobo ?? 0),
    0
  );
  const totalPaid = (invoices ?? []).reduce(
    (sum, inv) => sum + Number(inv.paid_kobo ?? 0),
    0
  );
  const totalBalance = Math.max(0, totalBilled - totalPaid);

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-brand-blue-900">
              My School Fees &amp; Payments
            </h1>
            <p className="text-sm text-slate-600">
              {student
                ? `${student.full_name} (${student.admission_number})`
                : user.fullName}
            </p>
          </div>
          <Link
            href="/portal/student"
            className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
          >
            ← Back to Student Dashboard
          </Link>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Total Billed
            </p>
            <p className="mt-1 text-2xl font-extrabold text-brand-blue-900">
              ₦{(totalBilled / 100).toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-brand-green-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Total Paid
            </p>
            <p className="mt-1 text-2xl font-extrabold text-brand-green-700">
              ₦{(totalPaid / 100).toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Outstanding Balance
            </p>
            <p className="mt-1 text-2xl font-extrabold text-amber-700">
              ₦{(totalBalance / 100).toLocaleString()}
            </p>
          </div>
        </div>

        {/* Official Bank Account Details */}
        <SchoolBankDetailsCard />

        {/* Itemised Invoices */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Itemised Fee Breakdown (School Fees, Penalties &amp; Other Fees)
          </h2>
          {!invoices || invoices.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
              No invoices have been issued to your account yet.
            </div>
          ) : (
            invoices.map((inv) => {
              const items =
                (inv.invoice_items as unknown as InvoiceItemRow[] | null) ?? [];
              const balance = Math.max(
                0,
                Number(inv.total_kobo ?? 0) - Number(inv.paid_kobo ?? 0)
              );
              return (
                <div
                  key={inv.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <p className="font-mono text-sm font-bold text-brand-blue-900">
                        {inv.invoice_number}
                      </p>
                      <p className="text-xs text-slate-500">
                        Status:{" "}
                        <span className="font-semibold uppercase text-slate-800">
                          {inv.status}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span>
                        Total:{" "}
                        <strong>
                          ₦{(Number(inv.total_kobo) / 100).toLocaleString()}
                        </strong>
                      </span>
                      <span className="text-brand-green-700">
                        Paid:{" "}
                        <strong>
                          ₦{(Number(inv.paid_kobo) / 100).toLocaleString()}
                        </strong>
                      </span>
                      <span className="text-amber-700">
                        Balance:{" "}
                        <strong>₦{(balance / 100).toLocaleString()}</strong>
                      </span>
                      {balance > 0 && (
                        <PayOnlineButton
                          invoiceId={inv.id}
                          balanceNaira={Math.ceil(balance / 100)}
                        />
                      )}
                    </div>
                  </div>

                  {items.length > 0 ? (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-slate-500">
                          <tr>
                            <th className="py-1.5 pr-3">Description</th>
                            <th className="py-1.5 pr-3">Category</th>
                            <th className="py-1.5 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {items.map((item) => (
                            <tr key={item.id}>
                              <td className="py-2 pr-3 font-medium text-slate-800">
                                {item.description}
                              </td>
                              <td className="py-2 pr-3">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    item.category === "penalty"
                                      ? "bg-red-100 text-red-700"
                                      : item.category === "school_fee"
                                      ? "bg-brand-blue-50 text-brand-blue-800"
                                      : "bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {item.category.replace("_", " ")}
                                </span>
                              </td>
                              <td className="py-2 text-right font-mono font-semibold text-slate-900">
                                ₦
                                {(
                                  Number(item.amount_kobo) / 100
                                ).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">
                      Combined term invoice total: ₦
                      {(Number(inv.total_kobo) / 100).toLocaleString()}.
                    </p>
                  )}
                </div>
              );
            })
          )}
        </section>

        {/* Official Receipts */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-brand-blue-900">
            Official Payment Receipts
          </h2>
          {!receipts || receipts.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              No receipts issued yet.
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {receipts.map((r) => (
                <Link
                  key={r.id}
                  href={`/portal/receipts/${r.id}`}
                  className="rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-1.5 font-mono text-xs font-semibold text-brand-green-900 hover:bg-brand-green-100"
                >
                  {r.receipt_number}
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
