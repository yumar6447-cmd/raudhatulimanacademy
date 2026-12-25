"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Section {
  id: string;
  name: string;
}

interface ResultRow {
  id: string;
  studentName: string;
  subjectName: string;
  total: number;
  grade: string;
  status: string;
}

export function AdminResultsManager({
  sections,
  currentSessionId,
  restrictUnpaidResults,
  results,
}: {
  sections: Section[];
  currentSessionId: string | null;
  restrictUnpaidResults: boolean;
  results: ResultRow[];
}) {
  const router = useRouter();
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [ca1, setCa1] = useState(20);
  const [ca2, setCa2] = useState(20);
  const [exam, setExam] = useState(60);
  const [showPositions, setShowPositions] = useState(true);
  const [restrict, setRestrict] = useState(restrictUnpaidResults);
  const [feedback, setFeedback] = useState<string | null>(null);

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

      {/* Result Approval & Publishing Queue */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Results Review &amp; Publishing
        </h2>
        {results.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">
            No results entered by teachers yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 text-xs">
            {results.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span>
                  <strong>{r.studentName}</strong> — {r.subjectName}:{" "}
                  <strong>{r.total}</strong> ({r.grade}) ·{" "}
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
