"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface EnrollmentOption {
  id: string;
  studentName: string;
  courseTitle: string;
}

export function FacilitatorWorkspace({
  enrollments,
}: {
  enrollments: EnrollmentOption[];
}) {
  const router = useRouter();
  const [enrollmentId, setEnrollmentId] = useState(enrollments[0]?.id ?? "");
  const [attendance, setAttendance] = useState<
    "present" | "absent" | "late" | "excused"
  >("present");
  const [activity, setActivity] = useState("");
  const [score, setScore] = useState(80);
  const [remarks, setRemarks] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/facilitator/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enrollment_id: enrollmentId,
        attendance_status: attendance,
        practical_activity: activity,
        performance_score: score,
        remarks,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Failed to record progress.");
      return;
    }
    setFeedback("Attendance, practical activity, and score recorded.");
    setActivity("");
    setRemarks("");
    router.refresh();
  }

  if (enrollments.length === 0) {
    return (
      <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 text-sm text-slate-600">
        No students enrolled in your assigned courses yet.
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-brand-blue-900">
        Record Attendance, Practical Activity &amp; Score (0–100%)
      </h2>

      {feedback && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-brand-green-200 bg-brand-green-50 px-4 py-3 text-sm font-medium text-brand-green-900"
        >
          {feedback}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
        <select
          value={enrollmentId}
          onChange={(e) => setEnrollmentId(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        >
          {enrollments.map((enr) => (
            <option key={enr.id} value={enr.id}>
              {enr.studentName} — {enr.courseTitle}
            </option>
          ))}
        </select>
        <select
          value={attendance}
          onChange={(e) =>
            setAttendance(
              e.target.value as "present" | "absent" | "late" | "excused"
            )
          }
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="present">Present</option>
          <option value="absent">Absent</option>
          <option value="late">Late</option>
          <option value="excused">Excused</option>
        </select>
        <input
          type="text"
          required
          value={activity}
          onChange={(e) => setActivity(e.target.value)}
          placeholder="Practical Activity"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="number"
          required
          min={0}
          max={100}
          value={score}
          onChange={(e) => setScore(Number(e.target.value))}
          placeholder="Performance Score (0-100%)"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Facilitator Remarks"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
        />
        <button
          type="submit"
          className="w-fit rounded-xl bg-brand-green-600 px-5 py-2 text-sm font-semibold text-white"
        >
          Save Progress
        </button>
      </form>
    </section>
  );
}
