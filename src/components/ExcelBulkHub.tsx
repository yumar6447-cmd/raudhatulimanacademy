"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import {
  EXCEL_TEMPLATES,
  type ExcelCategory,
  type ExcelTemplateSpec,
} from "@/lib/excel/templates";

interface PreviewRow {
  rowNumber: number;
  data: Record<string, string>;
  errors: string[];
  isDuplicate: boolean;
}

const CATEGORIES: Array<{ id: ExcelCategory; label: string }> = [
  { id: "student", label: "A. Student Management" },
  { id: "academic", label: "B. Academic Management" },
  { id: "financial", label: "C. Financial Management" },
  { id: "staff", label: "D. Staff Management" },
  { id: "store", label: "E. Store Management" },
];

export function ExcelBulkHub() {
  const [category, setCategory] = useState<ExcelCategory>("student");
  const templatesInCat = EXCEL_TEMPLATES.filter((t) => t.category === category);
  const [selectedKey, setSelectedKey] = useState(templatesInCat[0]?.key ?? "");
  const activeSpec: ExcelTemplateSpec =
    EXCEL_TEMPLATES.find((t) => t.key === selectedKey) ?? templatesInCat[0];

  const [file, setFile] = useState<File | null>(null);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [previewStats, setPreviewStats] = useState<{
    total: number;
    validCount: number;
    errorCount: number;
    duplicateCount: number;
  } | null>(null);
  const [importReport, setImportReport] = useState<{
    total: number;
    imported: number;
    failedCount: number;
    failed: Array<{
      rowNumber: number;
      error: string;
      data: Record<string, string>;
    }>;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  function switchCategory(cat: ExcelCategory) {
    setCategory(cat);
    const first = EXCEL_TEMPLATES.find((t) => t.category === cat);
    if (first) setSelectedKey(first.key);
    setPreviewRows([]);
    setPreviewStats(null);
    setImportReport(null);
    setFeedback(null);
  }

  async function handleValidateUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !activeSpec) return;
    setBusy(true);
    setFeedback(null);
    setImportReport(null);
    try {
      const fd = new FormData();
      fd.append("template", activeSpec.key);
      fd.append("file", file);
      const res = await fetch("/api/admin/excel", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Failed to parse file.");
        return;
      }
      setPreviewRows(data.rows ?? []);
      setPreviewStats({
        total: data.total,
        validCount: data.validCount,
        errorCount: data.errorCount,
        duplicateCount: data.duplicateCount,
      });
    } finally {
      setBusy(false);
    }
  }

  function revalidateCell(rowIndex: number, colKey: string, nextVal: string) {
    setPreviewRows((prev) => {
      const updated = prev.map((r, i) => {
        if (i !== rowIndex) return r;
        const newData = { ...r.data, [colKey]: nextVal };
        const errs: string[] = [];
        for (const col of activeSpec.columns) {
          const val = (newData[col.key] ?? "").trim();
          if (col.required && !val) errs.push(`Missing ${col.label}`);
          if (
            val &&
            col.allowedValues &&
            !col.allowedValues.includes(val.toLowerCase()) &&
            !col.allowedValues.includes(val)
          ) {
            errs.push(`Invalid ${col.label}`);
          }
        }
        return { ...r, data: newData, errors: errs };
      });
      setPreviewStats({
        total: updated.length,
        validCount: updated.filter((r) => r.errors.length === 0).length,
        errorCount: updated.filter((r) => r.errors.length > 0).length,
        duplicateCount: updated.filter((r) => r.isDuplicate).length,
      });
      return updated;
    });
  }

  async function handleImportAll() {
    const validRows = previewRows.filter((r) => r.errors.length === 0);
    if (validRows.length === 0) {
      setFeedback("Fix highlighted errors first so at least one row is valid.");
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/excel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template: activeSpec.key,
          rows: validRows.map((r) => ({
            rowNumber: r.rowNumber,
            data: r.data,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Import failed.");
        return;
      }
      setImportReport(data);
      setFeedback(
        `Import complete: ${data.imported} imported, ${data.failedCount} failed.`
      );
    } finally {
      setBusy(false);
    }
  }

  function downloadErrorReport() {
    const errRows = [
      ...previewRows
        .filter((r) => r.errors.length > 0)
        .map((r) => ({
          Row: r.rowNumber,
          Error: r.errors.join("; "),
          ...r.data,
        })),
      ...(importReport?.failed ?? []).map((f) => ({
        Row: f.rowNumber,
        Error: f.error,
        ...f.data,
      })),
    ];
    if (errRows.length === 0) return;
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(errRows);
    XLSX.utils.book_append_sheet(wb, ws, "Errors");
    XLSX.writeFile(wb, `RIA_${activeSpec.key}_error_report.xlsx`);
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-brand-green-200 bg-brand-green-50 px-4 py-3 text-sm font-medium text-brand-green-900"
        >
          {feedback}
        </div>
      )}

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => switchCategory(c.id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              category === c.id
                ? "bg-brand-green-700 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-brand-blue-50"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Template Selector + Download & Upload Controls */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600">
              Select Template ({templatesInCat.length})
            </label>
            <select
              value={activeSpec.key}
              onChange={(e) => {
                setSelectedKey(e.target.value);
                setPreviewRows([]);
                setPreviewStats(null);
                setImportReport(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold"
            >
              {templatesInCat.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.title}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-slate-600">
              {activeSpec.description}
            </p>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-xl border border-brand-green-100 bg-brand-green-50/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-brand-green-900">
                1. Download Structured Excel Template
              </span>
              <a
                href={`/api/admin/excel?template=${activeSpec.key}`}
                className="rounded-lg bg-brand-green-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-green-700"
              >
                Download Excel Template (.xlsx)
              </a>
            </div>

            <form
              onSubmit={handleValidateUpload}
              className="flex flex-wrap items-center gap-2 border-t border-brand-green-100 pt-3"
            >
              <input
                type="file"
                required
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="flex-1 text-xs text-slate-700"
              />
              <button
                type="submit"
                disabled={busy || !file}
                className="rounded-lg bg-brand-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-blue-700 disabled:opacity-50"
              >
                {busy ? "Validating..." : "2. Upload & Preview"}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Preview & Inline Error Correction Table */}
      {previewStats && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-800">
                Total: {previewStats.total}
              </span>
              <span className="rounded-full bg-brand-green-100 px-3 py-1 text-brand-green-900">
                Valid: {previewStats.validCount}
              </span>
              <span className="rounded-full bg-red-100 px-3 py-1 text-red-800">
                Errors: {previewStats.errorCount}
              </span>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-900">
                Duplicates: {previewStats.duplicateCount}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {previewStats.errorCount > 0 && (
                <button
                  type="button"
                  onClick={downloadErrorReport}
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-800 hover:bg-red-100"
                >
                  Download Error Report (.xlsx)
                </button>
              )}
              <button
                type="button"
                disabled={busy || previewStats.validCount === 0}
                onClick={handleImportAll}
                className="rounded-xl bg-brand-green-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-green-700 disabled:opacity-50"
              >
                {busy
                  ? "Importing..."
                  : `3. Import All Valid (${previewStats.validCount})`}
              </button>
            </div>
          </div>

          <div className="mt-4 max-h-96 overflow-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-2.5 py-2">Row</th>
                  <th className="px-2.5 py-2">Status / Issues</th>
                  {activeSpec.columns.map((c) => (
                    <th key={c.key} className="px-2.5 py-2 whitespace-nowrap">
                      {c.label} {c.required ? "*" : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewRows.map((row, idx) => (
                  <tr
                    key={row.rowNumber}
                    className={
                      row.isDuplicate
                        ? "bg-amber-50/70"
                        : row.errors.length > 0
                        ? "bg-red-50/60"
                        : "bg-white"
                    }
                  >
                    <td className="px-2.5 py-2 font-mono">{row.rowNumber}</td>
                    <td className="px-2.5 py-2">
                      {row.errors.length === 0 ? (
                        <span className="rounded bg-brand-green-100 px-2 py-0.5 text-[10px] font-bold text-brand-green-900">
                          Ready
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-red-700">
                          {row.errors.join("; ")}
                        </span>
                      )}
                    </td>
                    {activeSpec.columns.map((col) => (
                      <td key={col.key} className="px-2 py-1.5">
                        <input
                          type="text"
                          value={row.data[col.key] ?? ""}
                          onChange={(e) =>
                            revalidateCell(idx, col.key, e.target.value)
                          }
                          className="w-36 rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Post-Import Report */}
      {importReport && (
        <section className="rounded-2xl border border-brand-green-200 bg-brand-green-50/40 p-5 shadow-sm">
          <h3 className="text-base font-bold text-brand-green-900">
            Import Report
          </h3>
          <p className="mt-1 text-xs text-slate-700">
            Uploaded: <strong>{importReport.total}</strong> · Imported:{" "}
            <strong className="text-brand-green-800">
              {importReport.imported}
            </strong>{" "}
            · Failed:{" "}
            <strong className="text-red-700">{importReport.failedCount}</strong>
          </p>
          {importReport.failedCount > 0 && (
            <button
              type="button"
              onClick={downloadErrorReport}
              className="mt-3 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              Download Failed Rows Report (.xlsx)
            </button>
          )}
        </section>
      )}
    </div>
  );
}
