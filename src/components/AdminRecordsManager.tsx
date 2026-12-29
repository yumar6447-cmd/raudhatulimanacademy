"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface StudentRow {
  id: string;
  admission_number: string;
  full_name: string;
  gender: string;
  dob?: string | null;
  address?: string | null;
  state?: string | null;
  lga?: string | null;
  status: string;
  archived_at: string | null;
  classIds?: string[];
  classNames?: string[];
  sectionClasses?: Array<{ section_id: string; class_id: string }>;
}

interface SectionOption {
  id: string;
  name: string;
  slug: string;
}

interface ClassOption {
  id: string;
  name: string;
  section_id: string;
}

export function AdminRecordsManager({
  students,
  sections = [],
  classes = [],
}: {
  students: StudentRow[];
  sections?: SectionOption[];
  classes?: ClassOption[];
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [issuedList, setIssuedList] = useState<
    Array<{
      full_name: string;
      admissionNumber?: string;
      studentEmail?: string;
      studentPassword?: string;
      email?: string;
      password?: string;
    }>
  >([]);

  // Direct Student state
  const [sName, setSName] = useState("");
  const [sGender, setSGender] = useState<"male" | "female">("male");
  const [sSections, setSSections] = useState<string[]>(["western"]);
  const [sClasses, setSClasses] = useState<Record<string, string>>({});
  const [sEmail, setSEmail] = useState("");
  const [sPassword, setSPassword] = useState("");
  const [pName, setPName] = useState("");
  const [pEmail, setPEmail] = useState("");
  const [pPhone, setPPhone] = useState("");

  // Quick Add Student Class state
  const [newClassSecId, setNewClassSecId] = useState(sections[0]?.id ?? "");
  const [newClassName, setNewClassName] = useState("");

  // Direct Staff state
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState("teacher");
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [targetSectionId, setTargetSectionId] = useState<string>(
    sections[0]?.id ?? ""
  );
  const [targetClassId, setTargetClassId] = useState<string>(
    classes[0]?.id ?? ""
  );
  const [editStudent, setEditStudent] = useState<StudentRow | null>(null);
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editSectionClasses, setEditSectionClasses] = useState<
    Record<string, string>
  >({});

  const visibleStudents = students.filter((st) => {
    const statusOk =
      statusFilter === "all"
        ? true
        : statusFilter === "archived"
        ? Boolean(st.archived_at)
        : !st.archived_at && st.status === statusFilter;
    const classOk =
      classFilter === "all"
        ? true
        : (st.classIds ?? []).includes(classFilter);
    return statusOk && classOk;
  });

  async function postJson(body: Record<string, unknown>, msg: string) {
    setFeedback(null);
    const res = await fetch("/api/admin/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Action failed.");
      return;
    }
    if (data.credentials) {
      setIssuedList([
        {
          full_name: String(body.full_name ?? "Account"),
          admissionNumber: data.credentials.admissionNumber ?? data.admissionNumber,
          studentEmail: data.credentials.studentEmail ?? data.credentials.email,
          studentPassword:
            data.credentials.studentPassword ?? data.credentials.password,
        },
      ]);
    }
    setFeedback(
      data.admissionNumber ? `${msg} (${data.admissionNumber})` : msg
    );
    router.refresh();
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    if (!bulkFile) {
      setFeedback("Please select an Excel or CSV file first.");
      return;
    }
    setBulkBusy(true);
    setFeedback("Importing Excel/CSV...");

    try {
      const formData = new FormData();
      formData.append("file", bulkFile);

      const res = await fetch("/api/admin/records", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Bulk import failed.");
        return;
      }
      if (data.created?.length) {
        setIssuedList(data.created);
      }
      const errCount = data.errors?.length ?? 0;
      setFeedback(
        `Imported ${data.imported} student(s). Validation errors: ${errCount}.`
      );
      setBulkFile(null);
      router.refresh();
    } finally {
      setBulkBusy(false);
    }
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

      {issuedList.length > 0 && (
        <div className="rounded-2xl border border-brand-blue-200 bg-brand-blue-50 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-brand-blue-900">
              Registration Numbers &amp; Login Details
            </h3>
            <button
              type="button"
              onClick={() => setIssuedList([])}
              className="text-xs font-semibold text-brand-blue-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-brand-blue-200 text-brand-blue-900">
                <tr>
                  <th className="py-1.5 pr-3">Name</th>
                  <th className="py-1.5 pr-3">Reg / Admission No</th>
                  <th className="py-1.5 pr-3">Login Email</th>
                  <th className="py-1.5">Password</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-blue-100">
                {issuedList.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 pr-3 font-sans font-semibold">
                      {item.full_name}
                    </td>
                    <td className="py-1.5 pr-3">
                      {item.admissionNumber ?? "STAFF"}
                    </td>
                    <td className="py-1.5 pr-3">
                      {item.studentEmail ?? item.email}
                    </td>
                    <td className="py-1.5 font-bold">
                      {item.studentPassword ?? item.password}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Direct Student Registration */}
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Register Student Directly
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postJson(
                {
                  action: "direct_student",
                  full_name: sName,
                  gender: sGender,
                  sections: sSections,
                  requested_classes: sClasses,
                  student_email: sEmail,
                  student_password: sPassword,
                  parent_name: pName,
                  parent_email: pEmail,
                  parent_phone: pPhone,
                },
                "Student registered"
              );
              setSName("");
              setSEmail("");
              setSPassword("");
              setPName("");
              setPEmail("");
              setPPhone("");
            }}
            className="mt-4 space-y-3"
          >
            <input
              type="text"
              required
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              placeholder="Student Full Name"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="email"
                value={sEmail}
                onChange={(e) => setSEmail(e.target.value)}
                placeholder="Student Login Email (optional)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={sPassword}
                onChange={(e) => setSPassword(e.target.value)}
                placeholder="Student Password (optional)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <select
              value={sGender}
              onChange={(e) => setSGender(e.target.value as "male" | "female")}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
            <div className="space-y-2 text-xs">
              {["western", "islamiyya", "tahfiz"].map((secSlug) => {
                const secObj = sections.find(
                  (s) => s.slug.toLowerCase() === secSlug
                );
                const secClasses = secObj
                  ? classes.filter((c) => c.section_id === secObj.id)
                  : [];
                const checked = sSections.includes(secSlug);
                return (
                  <div
                    key={secSlug}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5"
                  >
                    <label className="inline-flex items-center gap-1.5 font-semibold capitalize">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSSections((prev) =>
                            prev.includes(secSlug)
                              ? prev.filter((x) => x !== secSlug)
                              : [...prev, secSlug]
                          )
                        }
                      />
                      {secSlug}
                    </label>
                    {checked && (
                      <select
                        value={sClasses[secSlug] ?? ""}
                        onChange={(e) =>
                          setSClasses((prev) => ({
                            ...prev,
                            [secSlug]: e.target.value,
                          }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                      >
                        <option value="">
                          {secClasses.length > 0
                            ? `Select ${secSlug} class...`
                            : "No classes yet"}
                        </option>
                        {secClasses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
            <input
              type="text"
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="Parent/Guardian Name"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              value={pEmail}
              onChange={(e) => setPEmail(e.target.value)}
              placeholder="Parent Email"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="tel"
              required
              value={pPhone}
              onChange={(e) => setPPhone(e.target.value)}
              placeholder="Parent Phone"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-blue-700"
            >
              Register Student
            </button>
          </form>
        </section>

        {/* Direct Staff + Bulk Excel Import */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-brand-green-900">
              Register Staff Account
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postJson(
                  {
                    action: "direct_staff",
                    full_name: staffName,
                    email: staffEmail,
                    password: staffPassword,
                    role: staffRole,
                  },
                  "Staff account created."
                );
                setStaffName("");
                setStaffEmail("");
                setStaffPassword("");
              }}
              className="mt-4 space-y-3"
            >
              <input
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Staff Full Name"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                required
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="Staff Gmail / Login Email *"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                minLength={6}
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder="Staff Password *"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="teacher">Teacher</option>
                <option value="bursar">Bursar (2FA required)</option>
                <option value="staff">Staff</option>
                <option value="facilitator">Entrepreneurship Facilitator</option>
                <option value="admin">Admin (2FA required)</option>
              </select>
              <button
                type="submit"
                className="rounded-xl bg-brand-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-green-700"
              >
                Create Staff Account
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-brand-blue-900">
              Bulk Import Students (Excel / CSV)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Required columns: <code>full_name</code>, <code>gender</code>,{" "}
              <code>sections</code> (comma-separated: western,islamiyya,tahfiz),{" "}
              <code>parent_name</code>, <code>parent_email</code>,{" "}
              <code>parent_phone</code>.
            </p>
            <form onSubmit={handleBulkImport} className="mt-3 space-y-3">
              <input
                type="file"
                required
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setBulkFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-slate-700"
              />
              <button
                type="submit"
                disabled={bulkBusy || !bulkFile}
                className="rounded-xl bg-brand-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-blue-700 disabled:opacity-60"
              >
                {bulkBusy ? "Uploading & Registering..." : "Upload & Register Students"}
              </button>
            </form>
          </section>
        </div>
      </div>

      {/* Student Roster & Lifecycle Actions */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Student Records, Class Filter &amp; Status ({visibleStudents.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Statuses</option>
              <option value="new">New Student</option>
              <option value="active">Active</option>
              <option value="returning">Returning</option>
              <option value="promoted">Promoted</option>
              <option value="transferred">Transferred</option>
              <option value="suspended">Suspended</option>
              <option value="withdrawn">Withdrawn</option>
              <option value="graduated">Graduated</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        {/* Quick Add Student Class */}
        {sections.length > 0 && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newClassName.trim()) return;
              await postJson(
                {
                  action: "quick_add_class",
                  section_id: newClassSecId || sections[0]?.id,
                  name: newClassName.trim(),
                },
                `Class "${newClassName.trim()}" added.`
              );
              setNewClassName("");
            }}
            className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-brand-green-200 bg-brand-green-50/50 p-3 text-xs"
          >
            <span className="font-bold text-brand-green-900">
              Add Student Class:
            </span>
            <select
              value={newClassSecId}
              onChange={(e) => setNewClassSecId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="e.g. JSS 1 / Primary 3 / Halaqah A"
              className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-lg bg-brand-blue-600 px-3.5 py-1.5 font-semibold text-white hover:bg-brand-blue-700"
            >
              + Add Class
            </button>
          </form>
        )}

        {/* Multi-Select Bulk Change Class Bar */}
        {classes.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-brand-blue-200 bg-brand-blue-50/60 p-3 text-xs">
            <span className="font-bold text-brand-blue-900">
              {selectedStudentIds.length} student(s) selected → Change Class:
            </span>
            <select
              value={targetSectionId}
              onChange={(e) => {
                const nextSec = e.target.value;
                setTargetSectionId(nextSec);
                const firstInSec = classes.find((c) => c.section_id === nextSec);
                if (firstInSec) setTargetClassId(firstInSec.id);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>
              ))}
            </select>
            <select
              value={targetClassId}
              onChange={(e) => setTargetClassId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {classes
                .filter((c) =>
                  targetSectionId ? c.section_id === targetSectionId : true
                )
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={selectedStudentIds.length === 0 || !targetClassId}
              onClick={async () => {
                await postJson(
                  {
                    action: "change_class_bulk",
                    student_ids: selectedStudentIds,
                    section_id: targetSectionId,
                    class_id: targetClassId,
                  },
                  `Moved ${selectedStudentIds.length} student(s) to selected class.`
                );
                setSelectedStudentIds([]);
              }}
              className="rounded-lg bg-brand-green-600 px-3 py-1.5 font-semibold text-white hover:bg-brand-green-700 disabled:opacity-50"
            >
              Move Selected to Class
            </button>
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2 pr-2">
                  <input
                    type="checkbox"
                    aria-label="Select all visible students"
                    checked={
                      visibleStudents.length > 0 &&
                      visibleStudents.every((s) =>
                        selectedStudentIds.includes(s.id)
                      )
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedStudentIds(
                          Array.from(
                            new Set([
                              ...selectedStudentIds,
                              ...visibleStudents.map((s) => s.id),
                            ])
                          )
                        );
                      } else {
                        const visSet = new Set(
                          visibleStudents.map((s) => s.id)
                        );
                        setSelectedStudentIds((prev) =>
                          prev.filter((id) => !visSet.has(id))
                        );
                      }
                    }}
                  />
                </th>
                <th className="py-2 pr-3">Admission No</th>
                <th className="py-2 pr-3">Full Name</th>
                <th className="py-2 pr-3">Class(es)</th>
                <th className="py-2 pr-3">Gender</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Change Status / Lifecycle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleStudents.map((st) => (
                <tr key={st.id}>
                  <td className="py-2.5 pr-2">
                    <input
                      type="checkbox"
                      aria-label={`Select ${st.full_name}`}
                      checked={selectedStudentIds.includes(st.id)}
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
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-semibold">
                    {st.admission_number}
                  </td>
                  <td className="py-2.5 pr-3">{st.full_name}</td>
                  <td className="py-2.5 pr-3">
                    {(st.classNames ?? []).length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {(st.classNames ?? []).map((cn) => (
                          <span
                            key={cn}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                          >
                            {cn}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400">
                        Unassigned
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 capitalize">{st.gender}</td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded-full bg-brand-blue-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-brand-blue-900">
                      {st.archived_at ? "archived" : st.status}
                    </span>
                  </td>
                  <td className="py-2.5 flex flex-wrap gap-1.5">
                    <select
                      value={st.status}
                      onChange={(e) =>
                        postJson(
                          {
                            action: "lifecycle",
                            studentId: st.id,
                            lifecycleAction: e.target.value,
                          },
                          `${st.full_name} marked as ${e.target.value}.`
                        )
                      }
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold"
                    >
                      <option value="new">New Student</option>
                      <option value="active">Active</option>
                      <option value="returning">Returning</option>
                      <option value="promoted">Promoted</option>
                      <option value="transferred">Transferred</option>
                      <option value="suspended">Suspended</option>
                      <option value="withdrawn">Withdrawn</option>
                      <option value="graduated">Graduated</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setEditStudent(st);
                        setEditEmail("");
                        setEditPassword("");
                        const mapped: Record<string, string> = {};
                        for (const sc of st.sectionClasses ?? []) {
                          mapped[sc.section_id] = sc.class_id;
                        }
                        setEditSectionClasses(mapped);
                      }}
                      className="rounded-md border border-brand-blue-200 px-2 py-0.5 text-brand-blue-800 hover:bg-brand-blue-50"
                    >
                      Edit Info / Class / Password
                    </button>
                    {!st.archived_at ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            postJson(
                              { action: "archive_student", studentId: st.id },
                              "Student archived."
                            )
                          }
                          className="rounded-md border border-amber-200 px-2 py-0.5 text-amber-800 hover:bg-amber-50"
                        >
                          Archive
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Permanently delete ${st.full_name} (${st.admission_number})? Students with payment history cannot be deleted.`
                              )
                            ) {
                              postJson(
                                { action: "delete_student", studentId: st.id },
                                `${st.full_name} deleted.`
                              );
                            }
                          }}
                          className="rounded-md border border-red-200 px-2 py-0.5 text-red-700 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          postJson(
                            { action: "restore_student", studentId: st.id },
                            `${st.full_name} restored to active.`
                          )
                        }
                        className="rounded-md border border-brand-green-200 px-2 py-0.5 text-brand-green-800 hover:bg-brand-green-50"
                      >
                        Restore
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {editStudent && (
            <form
            onSubmit={async (e) => {
              e.preventDefault();
              await postJson(
                {
                  action: "edit_student",
                  studentId: editStudent.id,
                  full_name: editStudent.full_name,
                  admission_number: editStudent.admission_number,
                  gender: editStudent.gender,
                  dob: editStudent.dob ?? "",
                  address: editStudent.address ?? "",
                  state: editStudent.state ?? "",
                  lga: editStudent.lga ?? "",
                  email: editEmail,
                  new_password: editPassword,
                  enrollments: Object.entries(editSectionClasses)
                    .filter(([, classId]) => Boolean(classId))
                    .map(([section_id, class_id]) => ({
                      section_id,
                      class_id,
                    })),
                },
                `Updated ${editStudent.full_name}'s details & class.`
              );
              setEditStudent(null);
            }}
            className="mt-5 grid gap-3 rounded-xl border border-brand-blue-200 bg-brand-blue-50/40 p-4 sm:grid-cols-3"
          >
            <div className="sm:col-span-3">
              <h3 className="text-sm font-bold text-brand-blue-900">
                Edit Student: {editStudent.full_name} ({editStudent.admission_number})
              </h3>
            </div>
            <input
              type="text"
              required
              value={editStudent.admission_number}
              onChange={(e) =>
                setEditStudent({
                  ...editStudent,
                  admission_number: e.target.value,
                })
              }
              placeholder="Admission Number"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs"
            />
            <input
              type="text"
              required
              value={editStudent.full_name}
              onChange={(e) =>
                setEditStudent({ ...editStudent, full_name: e.target.value })
              }
              placeholder="Full Name"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <select
              value={editStudent.gender}
              onChange={(e) =>
                setEditStudent({ ...editStudent, gender: e.target.value })
              }
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
            <input
              type="date"
              value={editStudent.dob ?? ""}
              onChange={(e) =>
                setEditStudent({ ...editStudent, dob: e.target.value })
              }
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={editStudent.address ?? ""}
              onChange={(e) =>
                setEditStudent({ ...editStudent, address: e.target.value })
              }
              placeholder="Address"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={editStudent.state ?? ""}
              onChange={(e) =>
                setEditStudent({ ...editStudent, state: e.target.value })
              }
              placeholder="State"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={editStudent.lga ?? ""}
              onChange={(e) =>
                setEditStudent({ ...editStudent, lga: e.target.value })
              }
              placeholder="LGA"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="email"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              placeholder="New Login Email (optional)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              minLength={6}
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              placeholder="New Password (optional)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            {sections.length > 0 && (
              <div className="space-y-2 rounded-xl border border-brand-green-200 bg-white p-3 sm:col-span-3">
                <p className="text-xs font-bold text-brand-green-900">
                  Add / Edit / Change Student Class(es)
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {sections.map((sec) => {
                    const secClasses = classes.filter(
                      (c) => c.section_id === sec.id
                    );
                    const currentClsId = editSectionClasses[sec.id] ?? "";
                    return (
                      <div
                        key={sec.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-2 text-xs"
                      >
                        <p className="mb-1 font-semibold text-slate-800">
                          {sec.name}
                        </p>
                        <select
                          value={currentClsId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditSectionClasses((prev) => {
                              const next = { ...prev };
                              if (val) next[sec.id] = val;
                              else delete next[sec.id];
                              return next;
                            });
                          }}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          <option value="">Not enrolled in {sec.name}</option>
                          {secClasses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="flex gap-2 sm:col-span-3">
              <button
                type="submit"
                className="rounded-xl bg-brand-blue-600 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Save Student Changes
              </button>
              <button
                type="button"
                onClick={() => setEditStudent(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-1.5 text-xs"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
