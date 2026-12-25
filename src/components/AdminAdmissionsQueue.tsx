"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ApplicationRow {
  id: string;
  status: "pending" | "approved" | "rejected";
  is_returning_student: boolean;
  existing_admission_number: string | null;
  applicant_data: { full_name?: string; gender?: string; dob?: string };
  parent_data: { email?: string; phone?: string };
  requested_sections: { sections?: string[] };
  created_at: string;
}

export function AdminAdmissionsQueue({
  applications,
}: {
  applications: ApplicationRow[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleReview(
    applicationId: string,
    decision: "approved" | "rejected"
  ) {
    setBusyId(applicationId);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId, decision }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Review failed.");
      } else {
        setFeedback(
          decision === "approved"
            ? `Approved! Assigned Admission No: ${data.admissionNumber}`
            : "Application rejected."
        );
        router.refresh();
      }
    } catch {
      setFeedback("Network error.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-brand-green-200 bg-brand-green-50 px-4 py-3 text-sm font-medium text-brand-green-900"
        >
          {feedback}
        </div>
      )}

      {applications.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No admission applications submitted yet.
        </div>
      ) : (
        applications.map((app) => (
          <div
            key={app.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {app.applicant_data.full_name ?? "Unnamed Applicant"}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                    app.status === "approved"
                      ? "bg-brand-green-100 text-brand-green-800"
                      : app.status === "rejected"
                      ? "bg-red-100 text-red-800"
                      : "bg-brand-blue-100 text-brand-blue-800"
                  }`}
                >
                  {app.status}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Sections:{" "}
                {app.requested_sections.sections?.join(", ") ?? "western"} ·
                Parent: {app.parent_data.email} ({app.parent_data.phone})
              </p>
              {app.is_returning_student && (
                <p className="text-xs font-medium text-brand-blue-700">
                  Returning Student ({app.existing_admission_number ?? "No ID"})
                </p>
              )}
            </div>

            {app.status === "pending" && (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busyId === app.id}
                  onClick={() => handleReview(app.id, "approved")}
                  className="rounded-xl bg-brand-green-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-green-700 disabled:opacity-60"
                >
                  Approve &amp; Create Accounts
                </button>
                <button
                  type="button"
                  disabled={busyId === app.id}
                  onClick={() => handleReview(app.id, "rejected")}
                  className="rounded-xl border border-red-200 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
