"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Section {
  id: string;
  name: string;
}

interface ClassOption {
  id: string;
  name: string;
  section_id: string;
}

interface ResultRow {
  id: string;
  studentName: string;
  subjectName: string;
  sectionName?: string;
  className?: string;
  section_id?: string;
  class_id?: string;
  total: number;
  grade: string;
  status: string;
}

export function AdminResultsManager({
  sections,
  classes,
  currentSessionId,
  restrictUnpaidResults,
  results,
}: {
  sections: Section[];
  classes: ClassOption[];
  currentSessionId: string | null;
  restrictUnpaidResults: boolean;
  results: ResultRow[];
}) {
  const router = useRouter();
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [bulkSectionId, setBulkSectionId] = useState(sections[0]?.id ?? "");
  const [bulkClassId, setBulkClassId] = useState(classes[0]?.id ?? "");
  // Results table filters (Section, Class, Subject, Grade, Status)
  const [filterResSec, setFilterResSec] = useState("all");
  const [filterResClass, setFilterResClass] = useState("all");
  const [filterResSubj, setFilterResSubj] = useState("all");
  const [filterResGrade, setFilterResGrade] = useState("all");
  const [filterResStatus, setFilterResStatus] = useState("all");

  const uniqueSubjects = Array.from(
    new Set(results.map((r) => r.subjectName))
  ).sort();
  const uniqueGrades = Array.from(
    new Set(results.map((r) => r.grade))
  ).sort();
  const visibleResults = results.filter((r) => {
    if (filterResSec !== "all" && r.section_id !== filterResSec) return false;
    if (filterResClass !== "all" && r.class_id !== filterResClass) return false;
    if (filterResSubj !== "all" && r.subjectName !== filterResSubj) return false;
    if (filterResGrade !== "all" && r.grade !== filterResGrade) return false;
    if (filterResStatus !== "all" && r.status !== filterResStatus) return false;
    return true;
  });
  const [ca1, setCa1] = useState(20);
  const [ca2, setCa2] = useState(20);
  const [exam, setExam] = useState(60);
  const [showPositions, setShowPositions] = useState(true);
  const [restrict, setRestrict] = useState(restrictUnpaidResults);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [scoreFile, setScoreFile] = useState<File | null>(null);
  const [scoreBusy, setScoreBusy] = useState(false);

  async function postAdmin(body: Record<string, unknown>, msg: string) {
    setFeedback(null);
    const res = await fetch("/api/admin/results", {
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

      {/* Unpaid Fee Result Viewing Switch (off by default) */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-brand-blue-900">
            Restrict Result Viewing for Unpaid Fees
          </h2>
          <p className="text-xs text-slate-600">
            Off by default. When enabled, students with an unpaid/partial
            current-term invoice cannot view report cards.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const next = !restrict;
            setRestrict(next);
            postAdmin(
              { action: "toggle_unpaid_restriction", restrict: next },
              `Unpaid result restriction turned ${next ? "ON" : "OFF"}.`
            );
          }}
          className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
            restrict ? "bg-amber-600" : "bg-brand-green-600"
          }`}
        >
          {restrict ? "Restriction: ON" : "Restriction: OFF"}
        </button>
      </section>

      {/* Assessment Weights per Section */}
      {currentSessionId && (
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Section Assessment Weights &amp; Report Card Options
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAdmin(
                {
                  action: "save_grading_config",
                  section_id: sectionId,
                  session_id: currentSessionId,
                  ca1_weight: ca1,
                  ca2_weight: ca2,
                  exam_weight: exam,
                  show_positions: showPositions,
                },
                "Grading configuration saved."
              );
            }}
            className="mt-4 grid gap-3 sm:grid-cols-5"
          >
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={ca1}
              onChange={(e) => setCa1(Number(e.target.value))}
              placeholder="CA1 %"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={ca2}
              onChange={(e) => setCa2(Number(e.target.value))}
              placeholder="CA2 %"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={exam}
              onChange={(e) => setExam(Number(e.target.value))}
              placeholder="Exam %"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Save Weights
            </button>
          </form>
          <label className="mt-3 inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={showPositions}
              onChange={(e) => setShowPositions(e.target.checked)}
            />
            Show class positions on report cards
          </label>
        </section>
      )}

      {/* Bulk Import Scores (First Term, Second Term, Examination) */}
      <section className="rounded-2xl border border-brand-green-200 bg-brand-green-50/40 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-green-900">
          Bulk Import Scores (First Term, Second Term &amp; Examination)
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Supports <strong>Multi-Subject Result Sheet (.xlsx)</strong> (Row 2:
          STUDENT NAME + Subjects, Row 3: 1st CA, 2nd CA, Exam, Total) OR flat
          CSV/XLSX (<code>admission_number</code>, <code>subject</code>,{" "}
          <code>first_term</code>, <code>second_term</code>, <code>exam</code>).
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <select
            value={bulkSectionId}
            onChange={(e) => setBulkSectionId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={bulkClassId}
            onChange={(e) => setBulkClassId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {classes
              .filter((c) => c.section_id === bulkSectionId)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => setScoreFile(e.target.files?.[0] ?? null)}
            className="text-xs text-slate-700"
          />
          <button
            type="button"
            disabled={scoreBusy || !scoreFile}
            onClick={async () => {
              if (!scoreFile) return;
              setScoreBusy(true);
              setFeedback("Importing scores...");
              try {
                const fd = new FormData();
                fd.append("file", scoreFile);
                fd.append("section_id", bulkSectionId);
                fd.append("class_id", bulkClassId);
                const res = await fetch("/api/admin/results", {
                  method: "POST",
                  body: fd,
                });
                const data = await res.json();
                setFeedback(
                  res.ok
                    ? `Imported ${data.imported} score(s). Errors: ${
                        data.errors?.length ?? 0
                      }.`
                    : data.error ?? "Bulk import failed."
                );
                setScoreFile(null);
                router.refresh();
              } finally {
                setScoreBusy(false);
              }
            }}
            className="rounded-xl bg-brand-green-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-green-700 disabled:opacity-60"
          >
            {scoreBusy ? "Uploading..." : "Upload & Import Scores"}
          </button>
        </div>
      </section>

      {/* Result Approval & Publishing Queue with Section / Class / Subject / Grade / Status Filters */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Results Review &amp; Publishing ({visibleResults.length})
          </h2>
          <div className="flex flex-wrap gap-2 text-xs">
            <select
              value={filterResSec}
              onChange={(e) => {
                setFilterResSec(e.target.value);
                setFilterResClass("all");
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
              value={filterResClass}
              onChange={(e) => setFilterResClass(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1"
            >
              <option value="all">All Classes</option>
              {classes
                .filter((c) =>
                  filterResSec === "all" ? true : c.section_id === filterResSec
                )
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <select
              value={filterResSubj}
              onChange={(e) => setFilterResSubj(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1"
            >
              <option value="all">All Subjects</option>
              {uniqueSubjects.map((sb) => (
                <option key={sb} value={sb}>
                  {sb}
                </option>
              ))}
            </select>
            <select
              value={filterResGrade}
              onChange={(e) => setFilterResGrade(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1"
            >
              <option value="all">All Grades</option>
              {uniqueGrades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <select
              value={filterResStatus}
              onChange={(e) => setFilterResStatus(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="submitted">Submitted</option>
              <option value="approved">Approved</option>
              <option value="published">Published</option>
            </select>
          </div>
        </div>
        {visibleResults.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">
            No results match the selected filters.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 text-xs">
            {visibleResults.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span>
                  <strong>{r.studentName}</strong>
                  {r.sectionName || r.className ? (
                    <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {r.sectionName ?? ""} {r.className ? `— ${r.className}` : ""}
                    </span>
                  ) : null}{" "}
                  — {r.subjectName}: <strong>{r.total}</strong> ({r.grade}) ·{" "}
                  <span className="uppercase">{r.status}</span>
                </span>
                <div className="flex gap-1.5">
                  {r.status !== "approved" && r.status !== "published" && (
                    <button
                      type="button"
                      onClick={() =>
                        postAdmin(
                          {
                            action: "review_result",
                            result_id: r.id,
                            status: "approved",
                          },
                          "Result approved."
                        )
                      }
                      className="rounded border border-brand-blue-200 px-2.5 py-1 text-brand-blue-800"
                    >
                      Approve
                    </button>
                  )}
                  {r.status !== "published" && (
                    <button
                      type="button"
                      onClick={() =>
                        postAdmin(
                          {
                            action: "review_result",
                            result_id: r.id,
                            status: "published",
                          },
                          "Result published to student & parent."
                        )
                      }
                      className="rounded bg-brand-green-600 px-2.5 py-1 text-white"
                    >
                      Publish
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
