"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface CourseRow {
  id: string;
  title: string;
  fee_kobo: number;
  capacity: number | null;
  schedule: string | null;
  is_active: boolean;
}

interface FacilitatorOption {
  id: string;
  full_name: string;
}

interface EnrollmentRow {
  id: string;
  studentName: string;
  courseTitle: string;
  status: string;
}

export function AdminEntrepreneurshipManager({
  courses,
  facilitators,
  enrollments,
}: {
  courses: CourseRow[];
  facilitators: FacilitatorOption[];
  enrollments: EnrollmentRow[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [feeNaira, setFeeNaira] = useState("5000");
  const [schedule, setSchedule] = useState("");
  const [assignCourse, setAssignCourse] = useState(courses[0]?.id ?? "");
  const [assignFac, setAssignFac] = useState(facilitators[0]?.id ?? "");
  const [editCourseId, setEditCourseId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editFee, setEditFee] = useState("5000");
  const [editSchedule, setEditSchedule] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function postEnt(body: Record<string, unknown>, msg: string) {
    setFeedback(null);
    const res = await fetch("/api/admin/entrepreneurship", {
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

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Add Course */}
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Add Entrepreneurship Course
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postEnt(
                {
                  action: "create_course",
                  title,
                  description,
                  fee_naira: feeNaira,
                  schedule,
                },
                "Course added."
              );
              setTitle("");
              setDescription("");
              setSchedule("");
            }}
            className="mt-4 space-y-3"
          >
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Course Title"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="number"
                required
                min={0}
                value={feeNaira}
                onChange={(e) => setFeeNaira(e.target.value)}
                placeholder="Fee (₦)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                placeholder="Schedule (e.g. Saturdays 10am)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Add Course
            </button>
          </form>
        </section>

        {/* Assign Facilitator */}
        <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-green-900">
            Assign Facilitator to Course
          </h2>
          {facilitators.length === 0 ? (
            <p className="mt-3 text-xs text-slate-600">
              No facilitator accounts created yet. Add one in Student &amp;
              Staff Records.
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postEnt(
                  {
                    action: "assign_facilitator",
                    course_id: assignCourse,
                    facilitator_id: assignFac,
                  },
                  "Facilitator assigned."
                );
              }}
              className="mt-4 space-y-3"
            >
              <select
                value={assignCourse}
                onChange={(e) => setAssignCourse(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <select
                value={assignFac}
                onChange={(e) => setAssignFac(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {facilitators.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.full_name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-xl bg-brand-green-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Assign Facilitator
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Existing Courses */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">Courses</h2>
        <ul className="mt-4 divide-y divide-slate-100 text-sm">
          {courses.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5"
            >
              <span>
                <strong>{c.title}</strong> — ₦
                {(c.fee_kobo / 100).toLocaleString()} ({c.is_active ? "Active" : "Inactive"})
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditCourseId(c.id);
                    setEditTitle(c.title);
                    setEditFee(String(c.fee_kobo / 100));
                    setEditSchedule(c.schedule ?? "");
                  }}
                  className="rounded-lg border border-brand-blue-200 px-3 py-1 text-xs text-brand-blue-800"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    postEnt(
                      {
                        action: "toggle_course",
                        course_id: c.id,
                        is_active: !c.is_active,
                      },
                      "Course status updated."
                    )
                  }
                  className="rounded-lg border px-3 py-1 text-xs"
                >
                  {c.is_active ? "Deactivate" : "Activate"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    postEnt(
                      { action: "delete_course", course_id: c.id },
                      "Course removed."
                    )
                  }
                  className="rounded-lg border border-red-200 px-3 py-1 text-xs text-red-700"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
        {editCourseId && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postEnt(
                {
                  action: "edit_course",
                  course_id: editCourseId,
                  title: editTitle,
                  fee_naira: editFee,
                  schedule: editSchedule,
                },
                "Course updated."
              );
              setEditCourseId(null);
            }}
            className="mt-4 grid gap-3 rounded-xl border border-brand-blue-200 bg-brand-blue-50/40 p-4 sm:grid-cols-3"
          >
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="rounded-xl border bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="number"
              required
              min={0}
              value={editFee}
              onChange={(e) => setEditFee(e.target.value)}
              className="rounded-xl border bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={editSchedule}
              onChange={(e) => setEditSchedule(e.target.value)}
              placeholder="Schedule"
              className="rounded-xl border bg-white px-3 py-1.5 text-xs"
            />
            <div className="flex gap-2 sm:col-span-3">
              <button
                type="submit"
                className="rounded-xl bg-brand-blue-600 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Save Course
              </button>
              <button
                type="button"
                onClick={() => setEditCourseId(null)}
                className="rounded-xl border bg-white px-4 py-1.5 text-xs"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Enrollments, Certificates & Refunds */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Student Enrolments, Certificates &amp; Refunds
        </h2>
        {enrollments.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">No enrolments yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 text-xs">
            {enrollments.map((e) => (
              <li
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span>
                  <strong>{e.studentName}</strong> — {e.courseTitle} (
                  <span className="uppercase">{e.status}</span>)
                </span>
                <div className="flex gap-2">
                  {e.status === "enrolled" && (
                    <button
                      type="button"
                      onClick={() =>
                        postEnt(
                          { action: "approve_certificate", enrollment_id: e.id },
                          "Completion certificate approved!"
                        )
                      }
                      className="rounded bg-brand-green-600 px-2.5 py-1 text-white"
                    >
                      Approve Certificate
                    </button>
                  )}
                  {e.status === "refund_requested" && (
                    <button
                      type="button"
                      onClick={() =>
                        postEnt(
                          { action: "approve_refund", enrollment_id: e.id },
                          "Drop refund/credit approved."
                        )
                      }
                      className="rounded bg-amber-600 px-2.5 py-1 text-white"
                    >
                      Approve Refund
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
