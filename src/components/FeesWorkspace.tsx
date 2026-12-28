"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SchoolBankDetailsCard } from "@/components/SchoolBankDetailsCard";

interface StudentOption {
  id: string;
  admission_number: string;
  full_name: string;
  classIds?: string[];
  classNames?: string[];
}

interface SectionOption {
  id: string;
  name: string;
}

interface ClassOption {
  id: string;
  name: string;
  section_id?: string;
}

interface FeeStructureRow {
  id: string;
  fee_type: string;
  custom_name: string | null;
  section_id: string | null;
  class_id: string | null;
  sectionName: string;
  className: string;
  amount_kobo: number;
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
  sections = [],
  classes = [],
  feeStructures = [],
  students,
  invoices,
  payments,
  reversals,
}: {
  isAdmin: boolean;
  currentSessionId: string | null;
  currentTermId: string | null;
  sections?: SectionOption[];
  classes?: ClassOption[];
  feeStructures?: FeeStructureRow[];
  students: StudentOption[];
  invoices: InvoiceRow[];
  payments: PaymentRow[];
  reversals: ReversalRow[];
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);

  // Fee structure form (Admin) with Multi-Select Sections & Classes
  const [feeType, setFeeType] = useState("reg_1_section");
  const [customName, setCustomName] = useState("");
  const [feeAmount, setFeeAmount] = useState("");
  const [feeSecIds, setFeeSecIds] = useState<string[]>([]);
  const [feeClassIds, setFeeClassIds] = useState<string[]>([]);

  // Fee schedule filters
  const [filterFeeSec, setFilterFeeSec] = useState("all");
  const [filterFeeClass, setFilterFeeClass] = useState("all");
  const [filterFeeType, setFilterFeeType] = useState("all");

  const visibleFeeStructures = feeStructures.filter((f) => {
    const secOk =
      filterFeeSec === "all" ? true : f.section_id === filterFeeSec;
    const clsOk =
      filterFeeClass === "all" ? true : f.class_id === filterFeeClass;
    const typeOk =
      filterFeeType === "all" ? true : f.fee_type === filterFeeType;
    return secOk && clsOk && typeOk;
  });

  // Bulk Add School Fee / Penalty / Extra Fee (Multi-select Classes & Students)
  const [bulkCategory, setBulkCategory] = useState<
    "school_fee" | "penalty" | "extra" | "book" | "other"
  >("school_fee");
  const [bulkDesc, setBulkDesc] = useState("");
  const [bulkAmount, setBulkAmount] = useState("");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [bulkFilterClass, setBulkFilterClass] = useState("all");
  const [bulkBusy, setBulkBusy] = useState(false);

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
                  section_ids: feeSecIds,
                  class_ids: feeClassIds,
                },
                "Separate fee breakdown(s) saved."
              );
              setCustomName("");
              setFeeAmount("");
              setFeeSecIds([]);
              setFeeClassIds([]);
            }}
            className="mt-4 space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-4">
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
                Add Separate Fee
              </button>
            </div>

            {/* Multi-select Sections & Classes so each gets its own fee */}
            {(sections.length > 0 || classes.length > 0) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {sections.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-700">
                        Separate by Section ({feeSecIds.length} selected)
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setFeeSecIds(sections.map((s) => s.id))
                          }
                          className="font-semibold text-brand-blue-700 hover:underline"
                        >
                          All
                        </button>
                        <button
                          type="button"
                          onClick={() => setFeeSecIds([])}
                          className="text-slate-500 hover:underline"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {sections.map((s) => {
                        const checked = feeSecIds.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className={`flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 text-[11px] ${
                              checked
                                ? "border-brand-blue-400 bg-brand-blue-50 font-semibold text-brand-blue-900"
                                : "border-slate-200 bg-white text-slate-700"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setFeeSecIds((prev) => [...prev, s.id]);
                                } else {
                                  setFeeSecIds((prev) =>
                                    prev.filter((id) => id !== s.id)
                                  );
                                }
                              }}
                            />
                            {s.name}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
                {classes.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-700">
                        Separate by Class ({feeClassIds.length} selected)
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setFeeClassIds(classes.map((c) => c.id))
                          }
                          className="font-semibold text-brand-blue-700 hover:underline"
                        >
                          All
                        </button>
                        <button
                          type="button"
                          onClick={() => setFeeClassIds([])}
                          className="text-slate-500 hover:underline"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                    <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                      {classes.map((c) => {
                        const checked = feeClassIds.includes(c.id);
                        return (
                          <label
                            key={c.id}
                            className={`flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 text-[11px] ${
                              checked
                                ? "border-brand-green-400 bg-brand-green-50 font-semibold text-brand-green-900"
                                : "border-slate-200 bg-white text-slate-700"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setFeeClassIds((prev) => [...prev, c.id]);
                                } else {
                                  setFeeClassIds((prev) =>
                                    prev.filter((id) => id !== c.id)
                                  );
                                }
                              }}
                            />
                            {c.name}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </form>

          {/* Separated Fee Breakdown Table with Section / Class / Type Filters */}
          {feeStructures.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-brand-blue-900">
                  All Fees Separated by Section &amp; Class (
                  {visibleFeeStructures.length})
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  <select
                    value={filterFeeSec}
                    onChange={(e) => {
                      setFilterFeeSec(e.target.value);
                      setFilterFeeClass("all");
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1"
                  >
                    <option value="all">All Sections</option>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterFeeClass}
                    onChange={(e) => setFilterFeeClass(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1"
                  >
                    <option value="all">All Classes</option>
                    {classes
                      .filter((c) =>
                        filterFeeSec === "all"
                          ? true
                          : c.section_id === filterFeeSec
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                  <select
                    value={filterFeeType}
                    onChange={(e) => setFilterFeeType(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1"
                  >
                    <option value="all">All Fee Types</option>
                    <option value="reg_1_section">1-Section Reg</option>
                    <option value="reg_2_sections">2-Section Reg</option>
                    <option value="reg_3_sections">3-Section Reg</option>
                    <option value="returning_student">Returning</option>
                    <option value="western">Western</option>
                    <option value="islamiyya">Islamiyya</option>
                    <option value="tahfiz">Tahfiz</option>
                    <option value="book">Books</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <div className="mt-2 max-h-60 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Section</th>
                      <th className="px-3 py-2">Class</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Label</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleFeeStructures.map((f) => (
                      <tr key={f.id}>
                        <td className="px-3 py-1.5 font-semibold text-brand-blue-900">
                          {f.sectionName}
                        </td>
                        <td className="px-3 py-1.5 text-slate-700">
                          {f.className}
                        </td>
                        <td className="px-3 py-1.5 uppercase text-slate-500">
                          {f.fee_type.replace(/_/g, " ")}
                        </td>
                        <td className="px-3 py-1.5 text-slate-800">
                          {f.custom_name ?? "—"}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono font-bold text-brand-green-800">
                          ₦{(f.amount_kobo / 100).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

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
            <div className="mt-4">
              <SchoolBankDetailsCard compact />
            </div>
          </div>
        </section>
      )}

      {/* Admin: Bulk Add School Fee, Penalty, or Extra Fee (Multi-Select Classes & Students) */}
      {isAdmin && currentSessionId && currentTermId && (
        <section className="rounded-2xl border border-brand-green/30 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-brand-blue-900">
                Add School Fees, Penalties &amp; Extra Fees (Multi-Select)
              </h2>
              <p className="text-xs text-slate-600">
                Select one or multiple classes and/or individual students to add
                school fees, late payment penalties, or extra fees directly to
                their current term invoice.
              </p>
            </div>
            <span className="rounded-full bg-brand-blue-50 px-3 py-1 text-xs font-semibold text-brand-blue-800">
              {selectedClassIds.length} class(es) · {selectedStudentIds.length}{" "}
              student(s) selected
            </span>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!bulkDesc.trim() || !bulkAmount) return;
              if (
                selectedClassIds.length === 0 &&
                selectedStudentIds.length === 0
              ) {
                setFeedback(
                  "Please select at least one class or student before adding the fee."
                );
                return;
              }
              setBulkBusy(true);
              try {
                const res = await fetch("/api/fees", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "add_bulk_fee",
                    session_id: currentSessionId,
                    term_id: currentTermId,
                    category: bulkCategory,
                    description: bulkDesc.trim(),
                    amount_naira: Number(bulkAmount),
                    class_ids: selectedClassIds,
                    student_ids: selectedStudentIds,
                  }),
                });
                const data = await res.json();
                if (!res.ok) {
                  setFeedback(data.error ?? "Failed to add bulk fee.");
                } else {
                  setFeedback(
                    `Added "${bulkDesc.trim()}" (₦${Number(
                      bulkAmount
                    ).toLocaleString()}) to ${data.count} student invoice(s).`
                  );
                  setBulkDesc("");
                  setBulkAmount("");
                  setSelectedClassIds([]);
                  setSelectedStudentIds([]);
                  router.refresh();
                }
              } finally {
                setBulkBusy(false);
              }
            }}
            className="mt-4 space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-4">
              <select
                value={bulkCategory}
                onChange={(e) =>
                  setBulkCategory(
                    e.target.value as
                      | "school_fee"
                      | "penalty"
                      | "extra"
                      | "book"
                      | "other"
                  )
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="school_fee">School Fee</option>
                <option value="penalty">Penalty / Fine</option>
                <option value="extra">Extra Fee</option>
                <option value="book">Book Fee</option>
                <option value="other">Other Fee (Uniform/Exam/etc.)</option>
              </select>
              <input
                type="text"
                required
                value={bulkDesc}
                onChange={(e) => setBulkDesc(e.target.value)}
                placeholder="Fee description (e.g. Late Payment Penalty)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                type="number"
                required
                min={1}
                value={bulkAmount}
                onChange={(e) => setBulkAmount(e.target.value)}
                placeholder="Amount (₦)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {/* Multi-select Classes */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Select Multiple Classes
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedClassIds(classes.map((c) => c.id))
                      }
                      className="text-[11px] font-semibold text-brand-blue-700 hover:underline"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedClassIds([])}
                      className="text-[11px] font-semibold text-slate-500 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                {classes.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No classes created yet.
                  </p>
                ) : (
                  <div className="grid max-h-44 gap-1.5 overflow-y-auto sm:grid-cols-2">
                    {classes.map((c) => {
                      const checked = selectedClassIds.includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                            checked
                              ? "border-brand-green-400 bg-brand-green-50 font-semibold text-brand-green-900"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedClassIds((prev) => [...prev, c.id]);
                              } else {
                                setSelectedClassIds((prev) =>
                                  prev.filter((id) => id !== c.id)
                                );
                              }
                            }}
                          />
                          <span className="truncate">{c.name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Multi-select Students (filterable by class) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    Select Multiple Students
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      value={bulkFilterClass}
                      onChange={(e) => setBulkFilterClass(e.target.value)}
                      className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px]"
                    >
                      <option value="all">All Classes</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const visible = students
                          .filter((s) =>
                            bulkFilterClass === "all"
                              ? true
                              : (s.classIds ?? []).includes(bulkFilterClass)
                          )
                          .map((s) => s.id);
                        setSelectedStudentIds((prev) =>
                          Array.from(new Set([...prev, ...visible]))
                        );
                      }}
                      className="text-[11px] font-semibold text-brand-blue-700 hover:underline"
                    >
                      Select Visible
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedStudentIds([])}
                      className="text-[11px] font-semibold text-slate-500 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="max-h-44 space-y-1 overflow-y-auto">
                  {students
                    .filter((s) =>
                      bulkFilterClass === "all"
                        ? true
                        : (s.classIds ?? []).includes(bulkFilterClass)
                    )
                    .map((s) => {
                      const checked = selectedStudentIds.includes(s.id);
                      return (
                        <label
                          key={s.id}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                            checked
                              ? "border-brand-blue-400 bg-brand-blue-50 font-semibold text-brand-blue-900"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedStudentIds((prev) => [
                                    ...prev,
                                    s.id,
                                  ]);
                                } else {
                                  setSelectedStudentIds((prev) =>
                                    prev.filter((id) => id !== s.id)
                                  );
                                }
                              }}
                            />
                            <span className="truncate">{s.full_name}</span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {s.admission_number}
                            </span>
                          </span>
                          {(s.classNames ?? []).length > 0 && (
                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                              {(s.classNames ?? []).join(", ")}
                            </span>
                          )}
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={bulkBusy}
              className="rounded-xl bg-brand-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-700 disabled:opacity-60"
            >
              {bulkBusy
                ? "Applying Fee..."
                : "Apply Fee / Penalty to Selected Classes & Students"}
            </button>
          </form>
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
