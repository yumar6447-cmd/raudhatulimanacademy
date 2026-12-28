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
  // Multi-select classes for posting Lesson Record / Homework / Remark
  const [postClassIds, setPostClassIds] = useState<string[]>(
    assignments[0] ? [assignments[0].id] : []
  );
  // Multi-select students for bulk attendance marking
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [actType, setActType] = useState<
    "lesson" | "activity" | "homework" | "behaviour"
  >("lesson");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [posting, setPosting] = useState(false);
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

  async function handlePostActivity(e: React.FormEvent) {
    e.preventDefault();
    if (postClassIds.length === 0) {
      setFeedback("Please select at least one assigned class to post to.");
      return;
    }
    setPosting(true);
    setFeedback(null);
    try {
      const targets = assignments
        .filter((a) => postClassIds.includes(a.id))
        .map((a) => ({ section_id: a.section_id, class_id: a.class_id }));

      const fd = new FormData();
      fd.append("action", "add_activity");
      fd.append("activity_type", actType);
      fd.append("title", title);
      fd.append("description", description);
      if (dueDate) fd.append("due_date", dueDate);
      fd.append("targets", JSON.stringify(targets));
      if (attachment) fd.append("file", attachment);

      const res = await fetch("/api/teacher/academics", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Failed to post.");
        return;
      }
      setFeedback(
        `Posted to ${data.count} class(es)${
          data.attachment_name ? ` with attachment "${data.attachment_name}"` : ""
        }.`
      );
      setTitle("");
      setDescription("");
      setDueDate("");
      setAttachment(null);
      router.refresh();
    } finally {
      setPosting(false);
    }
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

      {/* Attendance Section */}
      <div className="rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm">
        <label className="block text-xs font-semibold text-slate-600">
          Select Class for Daily Attendance
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          {assignments.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                setSelectedAssignment(a.id);
                setSelectedStudentIds([]);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                selectedAssignment === a.id
                  ? "bg-brand-blue-600 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {a.sectionName} — {a.className}
            </button>
          ))}
        </div>
      </div>

      {/* Student Attendance with Multi-Select Bulk Marking */}
      {current && (
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-brand-blue-900">
              Mark Student Attendance ({current.sectionName} —{" "}
              {current.className})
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
            <>
              {/* Bulk Attendance Bar */}
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-brand-blue-100 bg-brand-blue-50/50 p-3 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-brand-blue-900">
                  <input
                    type="checkbox"
                    checked={
                      classStudents.length > 0 &&
                      classStudents.every((s) =>
                        selectedStudentIds.includes(s.id)
                      )
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedStudentIds(classStudents.map((s) => s.id));
                      } else {
                        setSelectedStudentIds([]);
                      }
                    }}
                  />
                  Select All ({selectedStudentIds.length}/{classStudents.length})
                </label>
                <span className="text-slate-400">|</span>
                <span className="text-slate-600">Mark Selected:</span>
                {(["present", "absent", "late", "excused"] as const).map(
                  (status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={selectedStudentIds.length === 0}
                      onClick={() =>
                        postTeacher(
                          {
                            action: "mark_attendance_bulk",
                            student_ids: selectedStudentIds,
                            section_id: current.section_id,
                            class_id: current.class_id,
                            attendance_date: date,
                            status,
                          },
                          `Marked ${selectedStudentIds.length} student(s) as ${status}.`
                        )
                      }
                      className="rounded-lg border border-brand-blue-200 bg-white px-2.5 py-1 font-semibold capitalize text-brand-blue-800 hover:bg-brand-blue-100 disabled:opacity-50"
                    >
                      {status}
                    </button>
                  )
                )}
              </div>

              <ul className="mt-4 divide-y divide-slate-100 text-sm">
                {classStudents.map((st) => {
                  const checked = selectedStudentIds.includes(st.id);
                  return (
                    <li
                      key={st.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedStudentIds((prev) => [...prev, st.id]);
                            } else {
                              setSelectedStudentIds((prev) =>
                                prev.filter((id) => id !== st.id)
                              );
                            }
                          }}
                        />
                        <span className="font-semibold">{st.full_name}</span>
                        <span className="font-mono text-xs text-slate-500">
                          ({st.admission_number})
                        </span>
                      </label>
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
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}

      {/* Daily Lesson / Homework / Behaviour with Multi-Select Classes & ANY File Format */}
      <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-green-900">
          Post Lesson Record, Homework, or Remark (Word, PDF &amp; Any Format)
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Select one or multiple assigned classes and optionally attach Word
          (.doc/.docx), PDF (.pdf), Excel, PowerPoint, images, or any file
          format (up to 25 MB).
        </p>

        <form onSubmit={handlePostActivity} className="mt-4 space-y-4">
          {/* Multi-select Classes */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Select Multiple Target Classes ({postClassIds.length}/
                {assignments.length})
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPostClassIds(assignments.map((a) => a.id))}
                  className="text-[11px] font-semibold text-brand-blue-700 hover:underline"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setPostClassIds([])}
                  className="text-[11px] font-semibold text-slate-500 hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {assignments.map((a) => {
                const checked = postClassIds.includes(a.id);
                return (
                  <label
                    key={a.id}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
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
                          setPostClassIds((prev) => [...prev, a.id]);
                        } else {
                          setPostClassIds((prev) =>
                            prev.filter((id) => id !== a.id)
                          );
                        }
                      }}
                    />
                    {a.sectionName} — {a.className}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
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
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              placeholder="Optional due date"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. Week 4 Mathematics Homework)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Details / instructions (optional if attaching a file)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <div className="rounded-xl border border-dashed border-brand-green/40 bg-brand-green-light/20 p-3">
            <label className="block text-xs font-semibold text-brand-green-900">
              Attach Document (Word, PDF, Excel, PPT, Image, or Any Format)
            </label>
            <input
              type="file"
              accept="*/*"
              onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
              className="mt-1.5 block w-full text-xs text-slate-700"
            />
            {attachment && (
              <p className="mt-1 text-[11px] font-medium text-brand-green-800">
                Selected: {attachment.name} (
                {(attachment.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={posting}
            className="rounded-xl bg-brand-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-700 disabled:opacity-60"
          >
            {posting
              ? "Posting..."
              : `Post to ${postClassIds.length} Selected Class(es)`}
          </button>
        </form>
      </section>
    </div>
  );
}
