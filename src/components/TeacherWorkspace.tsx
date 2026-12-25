"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Assignment {
  id: string;
  section_id: string;
  class_id: string;
  sectionName: string;
  className: string;
}

interface StudentItem {
  id: string;
  full_name: string;
  admission_number: string;
  section_id: string;
  class_id: string;
}

export function TeacherWorkspace({
  assignments,
  students,
}: {
  assignments: Assignment[];
  students: StudentItem[];
}) {
  const router = useRouter();
  const [selectedAssignment, setSelectedAssignment] = useState(
    assignments[0]?.id ?? ""
  );
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [actType, setActType] = useState<
    "lesson" | "activity" | "homework" | "behaviour"
  >("lesson");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const current = assignments.find((a) => a.id === selectedAssignment);
  const classStudents = current
    ? students.filter(
        (s) =>
          s.section_id === current.section_id && s.class_id === current.class_id
      )
    : [];

  async function postTeacher(body: Record<string, unknown>, msg: string) {
    setFeedback(null);
    const res = await fetch("/api/teacher/academics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Failed.");
      return;
    }
    setFeedback(msg);
    router.refresh();
  }

  if (assignments.length === 0) {
    return (
      <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 text-sm text-slate-600">
        No classes are assigned to you yet. Please contact the school Admin.
      </div>
    );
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

      <div className="rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm">
        <label className="block text-xs font-semibold text-slate-600">
          Select Assigned Class
        </label>
        <select
          value={selectedAssignment}
          onChange={(e) => setSelectedAssignment(e.target.value)}
          className="mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
        >
          {assignments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.sectionName} — {a.className}
            </option>
          ))}
        </select>
      </div>

      {/* Student Attendance */}
      {current && (
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-brand-blue-900">
              Mark Student Attendance
            </h2>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          {classStudents.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              No students enrolled in this class yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {classStudents.map((st) => (
                <li
                  key={st.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <span className="font-semibold">{st.full_name}</span>{" "}
                    <span className="font-mono text-xs text-slate-500">
                      ({st.admission_number})
                    </span>
                  </div>
                  <div className="flex gap-1.5 text-xs">
                    {(["present", "absent", "late", "excused"] as const).map(
                      (status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() =>
                            postTeacher(
                              {
                                action: "mark_attendance",
                                student_id: st.id,
                                section_id: current.section_id,
                                class_id: current.class_id,
                                attendance_date: date,
                                status,
                              },
                              `Marked ${st.full_name} as ${status}.`
                            )
                          }
                          className="rounded-lg border border-slate-200 px-2.5 py-1 capitalize hover:bg-brand-blue-50"
                        >
                          {status}
                        </button>
                      )
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Daily Lesson / Homework / Behaviour */}
      {current && (
        <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-green-900">
            Post Lesson Record, Homework, or Remark
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postTeacher(
                {
                  action: "add_activity",
                  section_id: current.section_id,
                  class_id: current.class_id,
                  activity_type: actType,
                  title,
                  description,
                },
                "Posted to class."
              );
              setTitle("");
              setDescription("");
            }}
            className="mt-4 space-y-3"
          >
            <select
              value={actType}
              onChange={(e) =>
                setActType(
                  e.target.value as
                    | "lesson"
                    | "activity"
                    | "homework"
                    | "behaviour"
                )
              }
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="lesson">Daily Lesson Record</option>
              <option value="activity">Class Activity</option>
              <option value="homework">Assignment / Homework</option>
              <option value="behaviour">Performance / Behaviour Remark</option>
            </select>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Details / instructions"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-green-700"
            >
              Post
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
