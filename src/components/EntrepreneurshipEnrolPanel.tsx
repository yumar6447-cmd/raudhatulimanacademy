"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface CourseOption {
  id: string;
  title: string;
  fee_kobo: number;
}

interface EnrollmentItem {
  id: string;
  course_id: string;
  courseTitle: string;
  status: string;
  certificate_issued_at: string | null;
}

export function EntrepreneurshipEnrolPanel({
  studentId,
  courses,
  enrollments,
}: {
  studentId: string;
  courses: CourseOption[];
  enrollments: EnrollmentItem[];
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function postAction(body: Record<string, unknown>, msg: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/portal/entrepreneurship", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Action failed.");
      } else {
        setFeedback(
          data.refundRequired
            ? "Course marked for drop — Admin refund/credit approval requested."
            : msg
        );
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 border-t border-slate-100 pt-4">
      <h3 className="text-sm font-bold text-slate-900">
        Entrepreneurship Courses
      </h3>
      {feedback && (
        <p className="mt-2 text-xs font-medium text-brand-green-700">
          {feedback}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {courses.map((c) => {
          const already = enrollments.some(
            (e) =>
              e.course_id === c.id &&
              (e.status === "enrolled" || e.status === "completed")
          );
          if (already) return null;
          return (
            <button
              key={c.id}
              type="button"
              disabled={busy}
              onClick={() =>
                postAction(
                  { action: "enrol", student_id: studentId, course_id: c.id },
                  `Enrolled in ${c.title}. Fee added to school invoice.`
                )
              }
              className="rounded-xl border border-brand-green-300 bg-brand-green-50 px-3 py-1.5 text-xs font-semibold text-brand-green-900 hover:bg-brand-green-100"
            >
              Enrol: {c.title} (₦{(c.fee_kobo / 100).toLocaleString()})
            </button>
          );
        })}
      </div>

      {enrollments.length > 0 && (
        <ul className="mt-3 space-y-2 text-xs">
          {enrollments.map((e) => (
            <li
              key={e.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-2.5"
            >
              <span>
                <strong>{e.courseTitle}</strong> —{" "}
                <span className="uppercase">{e.status}</span>
              </span>
              <div className="flex gap-2">
                {e.status === "enrolled" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      postAction(
                        { action: "drop", enrollment_id: e.id },
                        "Course dropped and fee removed from unpaid invoice."
                      )
                    }
                    className="rounded border border-red-200 px-2 py-0.5 text-red-700"
                  >
                    Drop Course
                  </button>
                )}
                {e.status === "completed" && e.certificate_issued_at && (
                  <Link
                    href={`/portal/certificates/${e.id}`}
                    className="rounded bg-brand-green-600 px-2.5 py-0.5 font-semibold text-white"
                  >
                    View Certificate
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
