"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Section {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  is_active: boolean;
}
interface ClassRow {
  id: string;
  name: string;
  section_id: string;
}
interface SubjectRow {
  id: string;
  name: string;
  code: string | null;
  section_id: string;
  class_id: string | null;
}
interface AssignmentRow {
  id: string;
  teacher_id: string;
  section_id: string;
  class_id: string;
}
interface Teacher {
  id: string;
  full_name: string;
}
interface LeaveRow {
  id: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
}

export function AdminAcademicsManager({
  sections,
  classes,
  subjects,
  assignments,
  teachers,
  leaves,
  currentSessionId,
  currentTermId,
}: {
  sections: Section[];
  classes: ClassRow[];
  subjects: SubjectRow[];
  assignments: AssignmentRow[];
  teachers: Teacher[];
  leaves: LeaveRow[];
  currentSessionId: string | null;
  currentTermId: string | null;
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);

  const [classSec, setClassSec] = useState(sections[0]?.id ?? "");
  const [className, setClassName] = useState("");

  const [subjSec, setSubjSec] = useState(sections[0]?.id ?? "");
  const [subjClass, setSubjClass] = useState("");
  const [subjName, setSubjName] = useState("");

  const [assignTeacher, setAssignTeacher] = useState(teachers[0]?.id ?? "");
  const [assignSec, setAssignSec] = useState(sections[0]?.id ?? "");
  const [assignClass, setAssignClass] = useState(classes[0]?.id ?? "");

  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [acadImportType, setAcadImportType] = useState<
    "sections" | "classes" | "subjects" | "assignments"
  >("classes");
  const [acadFile, setAcadFile] = useState<File | null>(null);
  const [acadBusy, setAcadBusy] = useState(false);

  // Edit Class / Subject state
  const [editClassId, setEditClassId] = useState<string | null>(null);
  const [editClassName, setEditClassName] = useState("");
  const [editClassSec, setEditClassSec] = useState("");
  const [editSubjId, setEditSubjId] = useState<string | null>(null);
  const [editSubjName, setEditSubjName] = useState("");
  const [editSubjSec, setEditSubjSec] = useState("");
  const [editSubjClass, setEditSubjClass] = useState("");

  // Filters for Classes & Subjects
  const [filterClassSec, setFilterClassSec] = useState("all");
  const [filterSubjSec, setFilterSubjSec] = useState("all");
  const [filterSubjClass, setFilterSubjClass] = useState("all");

  const visibleClasses = classes.filter((c) =>
    filterClassSec === "all" ? true : c.section_id === filterClassSec
  );
  const visibleSubjects = subjects.filter((sb) => {
    if (filterSubjSec !== "all" && sb.section_id !== filterSubjSec) return false;
    if (filterSubjClass !== "all" && sb.class_id !== filterSubjClass) return false;
    return true;
  });

  const secName = (id: string) => sections.find((s) => s.id === id)?.name ?? "Section";
  const clsName = (id: string) => classes.find((c) => c.id === id)?.name ?? "Class";
  const teacherName = (id: string) =>
    teachers.find((t) => t.id === id)?.full_name ?? "Teacher";

  async function postAction(body: Record<string, unknown>, msg: string) {
    setFeedback(null);
    const res = await fetch("/api/admin/academics", {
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

  async function handleBulkImport(
    importType: "sections" | "classes" | "subjects" | "assignments",
    file: File | undefined
  ) {
    if (!file) return;
    setFeedback(`Importing ${importType}...`);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("import_type", importType);
    const res = await fetch("/api/admin/academics", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Bulk import failed.");
      return;
    }
    setFeedback(
      `Imported ${data.imported} ${importType} row(s). Errors: ${
        data.errors?.length ?? 0
      }.`
    );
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

      {/* Bulk Import Sections, Classes, Subjects, Assignments */}
      <section className="rounded-2xl border border-brand-green-200 bg-brand-green-50/40 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-green-900">
          Bulk Import (Sections, Classes, Subjects &amp; Teacher Assignments)
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Columns: Sections (<code>slug, name, description</code>) · Classes (
          <code>section, name, level_order</code>) · Subjects (
          <code>section, name, code</code>) · Assignments (
          <code>teacher_email, section, class</code>)
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!acadFile) return;
            setAcadBusy(true);
            try {
              await handleBulkImport(acadImportType, acadFile);
              setAcadFile(null);
            } finally {
              setAcadBusy(false);
            }
          }}
          className="mt-3 flex flex-wrap items-center gap-3 text-xs"
        >
          <select
            value={acadImportType}
            onChange={(e) =>
              setAcadImportType(
                e.target.value as
                  | "sections"
                  | "classes"
                  | "subjects"
                  | "assignments"
              )
            }
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="sections">1. Sections</option>
            <option value="classes">2. Classes</option>
            <option value="subjects">3. Subjects</option>
            <option value="assignments">4. Teacher Assignments</option>
          </select>
          <input
            type="file"
            required
            accept=".xlsx,.xls,.csv"
            onChange={(e) => setAcadFile(e.target.files?.[0] ?? null)}
            className="text-xs text-slate-700"
          />
          <button
            type="submit"
            disabled={acadBusy || !acadFile}
            className="rounded-xl bg-brand-green-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-green-700 disabled:opacity-60"
          >
            {acadBusy ? "Uploading..." : "Upload & Import Excel/CSV"}
          </button>
        </form>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">Add Class</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAction(
                { action: "add_class", section_id: classSec, name: className },
                "Class added."
              );
              setClassName("");
            }}
            className="mt-4 space-y-3"
          >
            <select
              value={classSec}
              onChange={(e) => setClassSec(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="e.g. Primary 2 / Halaqah B"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Add Class
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">Add Subject</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAction(
                {
                  action: "add_subject",
                  section_id: subjSec,
                  class_id: subjClass || undefined,
                  name: subjName,
                },
                "Subject added."
              );
              setSubjName("");
            }}
            className="mt-4 space-y-3"
          >
            <select
              value={subjSec}
              onChange={(e) => {
                setSubjSec(e.target.value);
                setSubjClass("");
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={subjClass}
              onChange={(e) => setSubjClass(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All Classes in Section (or pick specific class)</option>
              {classes
                .filter((c) => c.section_id === subjSec)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <input
              type="text"
              required
              value={subjName}
              onChange={(e) => setSubjName(e.target.value)}
              placeholder="e.g. Mathematics / Fiqh / Tajweed"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-green-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Add Subject
            </button>
          </form>
        </section>
      </div>

      {/* Teacher Assignment */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Assign Teacher to Section &amp; Class
        </h2>
        {!currentSessionId || !currentTermId ? (
          <p className="mt-2 text-xs text-amber-700">
            Seed or create an active session and term first.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAction(
                {
                  action: "assign_teacher",
                  teacher_id: assignTeacher,
                  section_id: assignSec,
                  class_id: assignClass,
                  session_id: currentSessionId,
                  term_id: currentTermId,
                },
                "Teacher assigned."
              );
            }}
            className="mt-4 grid gap-3 sm:grid-cols-4"
          >
            <select
              value={assignTeacher}
              onChange={(e) => setAssignTeacher(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </select>
            <select
              value={assignSec}
              onChange={(e) => setAssignSec(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={assignClass}
              onChange={(e) => setAssignClass(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {classes
                .filter((c) => c.section_id === assignSec)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <button
              type="submit"
              className="rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Assign Teacher
            </button>
          </form>
        )}
      </section>

      {/* Existing Lists: Sections, Classes, Subjects & Teacher Assignments (Edit / Change / Remove) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Sections ({sections.length})
          </h2>
          <ul className="mt-3 divide-y divide-slate-100 text-xs">
            {sections.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2">
                <span>
                  <strong>{s.name}</strong> ({s.slug}) ·{" "}
                  {s.is_active ? "Active" : "Inactive"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    postAction(
                      {
                        action: "edit_section",
                        id: s.id,
                        name: s.name,
                        description: s.description ?? "",
                        is_active: !s.is_active,
                      },
                      `Section ${s.name} updated.`
                    )
                  }
                  className="rounded border px-2.5 py-0.5"
                >
                  {s.is_active ? "Deactivate" : "Activate"}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Classes ({classes.length})
          </h2>
          <ul className="mt-3 max-h-64 divide-y divide-slate-100 overflow-y-auto text-xs">
            <div className="mb-2 flex items-center justify-end gap-2 text-xs">
              <select
                value={filterClassSec}
                onChange={(e) => setFilterClassSec(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1"
              >
                <option value="all">All Sections</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            {visibleClasses.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span>
                  <strong>{c.name}</strong> · {secName(c.section_id)}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditClassId(c.id);
                      setEditClassName(c.name);
                      setEditClassSec(c.section_id);
                    }}
                    className="rounded border border-brand-blue-200 px-2 py-0.5 text-brand-blue-800"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      postAction(
                        { action: "delete_class", id: c.id },
                        "Class removed."
                      )
                    }
                    className="rounded border border-red-200 px-2 py-0.5 text-red-700"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {editClassId && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postAction(
                  {
                    action: "edit_class",
                    id: editClassId,
                    name: editClassName,
                    section_id: editClassSec,
                  },
                  "Class updated."
                );
                setEditClassId(null);
              }}
              className="mt-3 flex flex-wrap gap-2 border-t pt-3 text-xs"
            >
              <input
                type="text"
                required
                value={editClassName}
                onChange={(e) => setEditClassName(e.target.value)}
                className="rounded border px-2 py-1"
              />
              <select
                value={editClassSec}
                onChange={(e) => setEditClassSec(e.target.value)}
                className="rounded border px-2 py-1"
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded bg-brand-blue-600 px-3 py-1 text-white"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditClassId(null)}
                className="rounded border px-3 py-1"
              >
                Cancel
              </button>
            </form>
          )}
        </section>

        <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-brand-green-900">
              Subjects ({visibleSubjects.length})
            </h2>
            <div className="flex flex-wrap gap-2 text-xs">
              <select
                value={filterSubjSec}
                onChange={(e) => {
                  setFilterSubjSec(e.target.value);
                  setFilterSubjClass("all");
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
                value={filterSubjClass}
                onChange={(e) => setFilterSubjClass(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1"
              >
                <option value="all">All Classes</option>
                {classes
                  .filter((c) =>
                    filterSubjSec === "all"
                      ? true
                      : c.section_id === filterSubjSec
                  )
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <ul className="mt-3 max-h-64 divide-y divide-slate-100 overflow-y-auto text-xs">
            {visibleSubjects.map((sb) => (
              <li key={sb.id} className="flex items-center justify-between py-2">
                <span>
                  <strong>{sb.name}</strong> · {secName(sb.section_id)}
                  {sb.class_id ? ` · ${clsName(sb.class_id)}` : " · All Classes"}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditSubjId(sb.id);
                      setEditSubjName(sb.name);
                      setEditSubjSec(sb.section_id);
                      setEditSubjClass(sb.class_id ?? "");
                    }}
                    className="rounded border border-brand-blue-200 px-2 py-0.5 text-brand-blue-800"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      postAction(
                        { action: "delete_subject", id: sb.id },
                        "Subject removed."
                      )
                    }
                    className="rounded border border-red-200 px-2 py-0.5 text-red-700"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {editSubjId && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postAction(
                  {
                    action: "edit_subject",
                    id: editSubjId,
                    name: editSubjName,
                    section_id: editSubjSec,
                    class_id: editSubjClass,
                  },
                  "Subject updated."
                );
                setEditSubjId(null);
              }}
              className="mt-3 flex flex-wrap gap-2 border-t pt-3 text-xs"
            >
              <input
                type="text"
                required
                value={editSubjName}
                onChange={(e) => setEditSubjName(e.target.value)}
                className="rounded border px-2 py-1"
              />
              <select
                value={editSubjSec}
                onChange={(e) => {
                  setEditSubjSec(e.target.value);
                  setEditSubjClass("");
                }}
                className="rounded border px-2 py-1"
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={editSubjClass}
                onChange={(e) => setEditSubjClass(e.target.value)}
                className="rounded border px-2 py-1"
              >
                <option value="">All Classes</option>
                {classes
                  .filter((c) => c.section_id === editSubjSec)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <button
                type="submit"
                className="rounded bg-brand-green-600 px-3 py-1 text-white"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditSubjId(null)}
                className="rounded border px-3 py-1"
              >
                Cancel
              </button>
            </form>
          )}
        </section>

        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Teacher Assignments ({assignments.length})
          </h2>
          <ul className="mt-3 max-h-64 divide-y divide-slate-100 overflow-y-auto text-xs">
            {assignments.map((a) => (
              <li key={a.id} className="flex items-center justify-between py-2">
                <span>
                  <strong>{teacherName(a.teacher_id)}</strong> →{" "}
                  {secName(a.section_id)} / {clsName(a.class_id)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    postAction(
                      { action: "delete_assignment", id: a.id },
                      "Assignment removed."
                    )
                  }
                  className="rounded border border-red-200 px-2 py-0.5 text-red-700"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Announcements & Leave Requests */}
      {/* Bulk Import Sections, Classes, Subjects, Assignments */}
      <section className="rounded-2xl border border-brand-green-200 bg-brand-green-50/40 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-green-900">
          Bulk Import (Sections, Classes, Subjects &amp; Teacher Assignments)
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Columns: Sections (<code>slug, name, description</code>) · Classes (
          <code>section, name, level_order</code>) · Subjects (
          <code>section, name, code</code>) · Assignments (
          <code>teacher_email, section, class</code>)
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!acadFile) return;
            setAcadBusy(true);
            try {
              await handleBulkImport(acadImportType, acadFile);
              setAcadFile(null);
            } finally {
              setAcadBusy(false);
            }
          }}
          className="mt-3 flex flex-wrap items-center gap-3 text-xs"
        >
          <select
            value={acadImportType}
            onChange={(e) =>
              setAcadImportType(
                e.target.value as
                  | "sections"
                  | "classes"
                  | "subjects"
                  | "assignments"
              )
            }
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="sections">1. Sections</option>
            <option value="classes">2. Classes</option>
            <option value="subjects">3. Subjects</option>
            <option value="assignments">4. Teacher Assignments</option>
          </select>
          <input
            type="file"
            required
            accept=".xlsx,.xls,.csv"
            onChange={(e) => setAcadFile(e.target.files?.[0] ?? null)}
            className="text-xs text-slate-700"
          />
          <button
            type="submit"
            disabled={acadBusy || !acadFile}
            className="rounded-xl bg-brand-green-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-green-700 disabled:opacity-60"
          >
            {acadBusy ? "Uploading..." : "Upload & Import Excel/CSV"}
          </button>
        </form>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Post Announcement
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAction(
                { action: "add_announcement", title: annTitle, body: annBody },
                "Announcement posted."
              );
              setAnnTitle("");
              setAnnBody("");
            }}
            className="mt-4 space-y-3"
          >
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Title"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Announcement text"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-green-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Post
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Staff Leave Requests
          </h2>
          <ul className="mt-4 space-y-3 text-xs">
            {leaves.map((l) => (
              <li
                key={l.id}
                className="flex items-center justify-between border-b border-slate-100 pb-2"
              >
                <div>
                  <p className="font-semibold">
                    {l.start_date} → {l.end_date} ({l.status})
                  </p>
                  <p className="text-slate-600">{l.reason}</p>
                </div>
                {l.status === "pending" && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        postAction(
                          { action: "review_leave", leaveId: l.id, status: "approved" },
                          "Leave approved."
                        )
                      }
                      className="rounded bg-brand-green-600 px-2 py-1 text-white"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        postAction(
                          { action: "review_leave", leaveId: l.id, status: "rejected" },
                          "Leave rejected."
                        )
                      }
                      className="rounded border border-red-200 px-2 py-1 text-red-700"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
