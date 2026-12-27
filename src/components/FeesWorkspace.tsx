"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface StudentOption {
  id: string;
  admission_number: string;
  full_name: string;
}

interface InvoiceRow {
  id: string;
  invoice_number: string;
  student_id: string;
  total_kobo: number;
  paid_kobo: number;
  status: string;
  studentName: string;
}

interface PaymentRow {
  id: string;
  amount_kobo: number;
  method: string;
  provider_reference: string;
  status: string;
  receiptId?: string;
}

interface ReversalRow {
  id: string;
  amount_kobo: number;
  reason: string;
  status: string;
}

export function FeesWorkspace({
  isAdmin,
  currentSessionId,
  currentTermId,
  students,
  invoices,
  payments,
  reversals,
}: {
  isAdmin: boolean;
  currentSessionId: string | null;
  currentTermId: string | null;
  students: StudentOption[];
  invoices: InvoiceRow[];
  payments: PaymentRow[];
  reversals: ReversalRow[];
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);

  // Fee structure form (Admin)
  const [feeType, setFeeType] = useState("reg_1_section");
  const [customName, setCustomName] = useState("");
  const [feeAmount, setFeeAmount] = useState("");

  // Invoice generation
  const [invStudentId, setInvStudentId] = useState(students[0]?.id ?? "");
  const [isReturning, setIsReturning] = useState(false);

  // Physical payment
  const [payInvoiceId, setPayInvoiceId] = useState(invoices[0]?.id ?? "");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"cash" | "bank_transfer" | "pos">(
    "cash"
  );
  const [payRef, setPayRef] = useState("");

  // Reversal request
  const [revReason, setRevReason] = useState("");
  const [feeBulkFile, setFeeBulkFile] = useState<File | null>(null);
  const [feeBulkBusy, setFeeBulkBusy] = useState(false);

  const totalBilled = invoices.reduce((s, i) => s + Number(i.total_kobo), 0);
  const totalCollected = invoices.reduce((s, i) => s + Number(i.paid_kobo), 0);
  const totalOutstanding = Math.max(0, totalBilled - totalCollected);

  async function postFees(body: Record<string, unknown>, msg: string) {
    setFeedback(null);
    const res = await fetch("/api/fees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Action failed.");
      return;
    }
    setFeedback(msg);
    router.refresh();
  }

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-brand-green-200 bg-brand-green-50 px-4 py-3 text-sm font-medium text-brand-green-900"
        >
          {feedback}
        </div>
      )}

      {/* Financial Summary + Export */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Billed</p>
          <p className="mt-1 text-xl font-bold text-brand-blue-900">
            ₦{(totalBilled / 100).toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-brand-green-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Collected</p>
          <p className="mt-1 text-xl font-bold text-brand-green-700">
            ₦{(totalCollected / 100).toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Outstanding</p>
          <p className="mt-1 text-xl font-bold text-amber-700">
            ₦{(totalOutstanding / 100).toLocaleString()}
          </p>
        </div>
        <div className="flex flex-col justify-center gap-2 rounded-2xl border border-brand-blue-100 bg-white p-4 shadow-sm">
          <a
            href="/api/fees/export"
            className="rounded-xl bg-brand-green-600 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-brand-green-700"
          >
            Export Excel (.xlsx)
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl border border-brand-blue-200 px-3 py-1.5 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
          >
            Print PDF Report
          </button>
        </div>
      </div>

      {/* Admin Fee Structure Setup */}
      {isAdmin && currentSessionId && currentTermId && (
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Create Fee Breakdown (Admin)
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postFees(
                {
                  action: "create_fee_structure",
                  session_id: currentSessionId,
                  term_id: currentTermId,
                  fee_type: feeType,
                  custom_name: customName,
                  amount_naira: feeAmount,
                },
                "Fee breakdown saved."
              );
              setCustomName("");
              setFeeAmount("");
            }}
            className="mt-4 grid gap-3 sm:grid-cols-4"
          >
            <select
              value={feeType}
              onChange={(e) => setFeeType(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="reg_1_section">1-Section Registration</option>
              <option value="reg_2_sections">2-Section Package Reg</option>
              <option value="reg_3_sections">3-Section Package Reg</option>
              <option value="returning_student">Returning Student Fee</option>
              <option value="western">Western Education Fee</option>
              <option value="islamiyya">Islamiyya Fee</option>
              <option value="tahfiz">Tahfiz Fee</option>
              <option value="book">Book Fee</option>
              <option value="other">Other (Uniform/Exam/etc.)</option>
            </select>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Label (e.g. Uniform / Books)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              required
              min={0}
              value={feeAmount}
              onChange={(e) => setFeeAmount(e.target.value)}
              placeholder="Amount (₦)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Add Fee Item
            </button>
          </form>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-slate-700">
              Bulk Import Fee Breakdown (Excel / CSV — supports Official Matrix
              format: DESCRIPTION, PRE-NUR SEC, NUR SEC, PRI SEC, JSS SEC, SSS
              SEC — or flat: fee_type, custom_name, section, amount_naira)
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!feeBulkFile) return;
                setFeeBulkBusy(true);
                setFeedback("Importing fee breakdown...");
                try {
                  const fd = new FormData();
                  fd.append("file", feeBulkFile);
                  const res = await fetch("/api/fees", { method: "POST", body: fd });
                  const data = await res.json();
                  setFeedback(
                    res.ok
                      ? `Imported ${data.imported} fee item(s). Errors: ${data.errors?.length ?? 0}.`
                      : data.error ?? "Bulk import failed."
                  );
                  setFeeBulkFile(null);
                  router.refresh();
                } finally {
                  setFeeBulkBusy(false);
                }
              }}
              className="mt-2 flex flex-wrap items-center gap-3"
            >
              <input
                type="file"
                required
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setFeeBulkFile(e.target.files?.[0] ?? null)}
                className="block text-xs text-slate-700"
              />
              <button
                type="submit"
                disabled={feeBulkBusy || !feeBulkFile}
                className="rounded-xl bg-brand-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-blue-700 disabled:opacity-60"
              >
                {feeBulkBusy ? "Uploading..." : "Upload & Import Fees"}
              </button>
            </form>
            <div className="mt-3 rounded-xl border border-brand-blue-100 bg-brand-blue-50/50 p-3 text-xs text-slate-700">
              <strong>Official School Account Details:</strong> FCMB:{" "}
              <span className="font-mono font-bold">2000056912</span> · STERLING
              BANK: <span className="font-mono font-bold">0096832654</span>
            </div>
          </div>
        </section>
      )}

      {/* Generate Combined Invoice & Record Physical Payment */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Generate Combined Student Invoice
          </h2>
          {!currentSessionId || !currentTermId ? (
            <p className="mt-2 text-xs text-amber-700">
              No active session/term configured.
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postFees(
                  {
                    action: "generate_invoice",
                    student_id: invStudentId,
                    session_id: currentSessionId,
                    term_id: currentTermId,
                    is_returning_student: isReturning,
                  },
                  "Combined invoice generated."
                );
              }}
              className="mt-4 space-y-3"
            >
              <select
                value={invStudentId}
                onChange={(e) => setInvStudentId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.admission_number})
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={isReturning}
                  onChange={(e) => setIsReturning(e.target.checked)}
                />
                Returning Student
              </label>
              <button
                type="submit"
                className="block rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Generate Invoice
              </button>
            </form>
          )}
        </section>

        <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-green-900">
            Record Physical Payment (Cash / Transfer / POS)
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const inv = invoices.find((i) => i.id === payInvoiceId);
              if (!inv) return;
              postFees(
                {
                  action: "record_physical_payment",
                  invoice_id: inv.id,
                  student_id: inv.student_id,
                  amount_naira: payAmount,
                  method: payMethod,
                  reference: payRef,
                },
                "Physical payment recorded & QR receipt issued."
              );
              setPayAmount("");
              setPayRef("");
            }}
            className="mt-4 space-y-3"
          >
            <select
              value={payInvoiceId}
              onChange={(e) => setPayInvoiceId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {invoices.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.invoice_number} — {i.studentName} (Due: ₦
                  {((i.total_kobo - i.paid_kobo) / 100).toLocaleString()})
                </option>
              ))}
            </select>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="number"
                required
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Amount (₦)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={payMethod}
                onChange={(e) =>
                  setPayMethod(
                    e.target.value as "cash" | "bank_transfer" | "pos"
                  )
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="pos">POS</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="Receipt / Bank / POS Reference"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-green-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Record Payment &amp; Issue Receipt
            </button>
          </form>
        </section>
      </div>

      {/* Payments & Reversal Workflow */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Payments, QR Receipts &amp; Reversal Requests
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={revReason}
            onChange={(e) => setRevReason(e.target.value)}
            placeholder="Mandatory reason if requesting a reversal..."
            className="w-full max-w-md rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <ul className="mt-4 divide-y divide-slate-100 text-xs">
          {payments.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5"
            >
              <span>
                <strong>₦{(p.amount_kobo / 100).toLocaleString()}</strong> ·{" "}
                {p.method} · <span className="font-mono">{p.provider_reference}</span>{" "}
                ({p.status})
              </span>
              <div className="flex gap-2">
                {p.receiptId && (
                  <Link
                    href={`/portal/receipts/${p.receiptId}`}
                    className="rounded border border-brand-blue-200 px-2.5 py-1 font-semibold text-brand-blue-700 hover:bg-brand-blue-50"
                  >
                    View QR Receipt
                  </Link>
                )}
                {p.status === "verified" && (
                  <button
                    type="button"
                    onClick={() =>
                      postFees(
                        {
                          action: "request_reversal",
                          payment_id: p.id,
                          reason: revReason,
                        },
                        "Reversal request submitted for Admin approval."
                      )
                    }
                    className="rounded border border-amber-200 px-2.5 py-1 text-amber-800 hover:bg-amber-50"
                  >
                    Request Reversal
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>

        {isAdmin && reversals.length > 0 && (
          <div className="mt-6 border-t border-slate-200 pt-4">
            <h3 className="text-sm font-bold text-slate-900">
              Pending &amp; Recent Reversal Approvals (Admin Only)
            </h3>
            <ul className="mt-2 space-y-2 text-xs">
              {reversals.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3"
                >
                  <span>
                    ₦{(r.amount_kobo / 100).toLocaleString()} — {r.reason} (
                    <strong>{r.status}</strong>)
                  </span>
                  {r.status === "pending" && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          postFees(
                            {
                              action: "review_reversal",
                              reversal_id: r.id,
                              decision: "approved",
                            },
                            "Reversal approved."
                          )
                        }
                        className="rounded bg-brand-green-600 px-2.5 py-1 text-white"
                      >
                        Approve Reversal
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          postFees(
                            {
                              action: "review_reversal",
                              reversal_id: r.id,
                              decision: "rejected",
                            },
                            "Reversal rejected."
                          )
                        }
                        className="rounded border border-red-200 px-2.5 py-1 text-red-700"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
