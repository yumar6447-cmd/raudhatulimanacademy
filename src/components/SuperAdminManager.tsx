"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  created_at: string;
}

interface SectionRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

interface SessionRow {
  id: string;
  name: string;
  is_current: boolean;
}

interface RegRequestRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  requested_role: string;
  status: string;
  created_at: string;
}

const ROLE_TABS = [
  { key: "student", label: "Students" },
  { key: "parent", label: "Parents" },
  { key: "teacher", label: "Teachers" },
  { key: "bursar", label: "Bursars" },
  { key: "staff", label: "Staff" },
  { key: "facilitator", label: "Facilitators" },
  { key: "admin", label: "Admins" },
] as const;

function clientStrongPassword(len = 14) {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const syms = "@#$%&*!";
  const all = upper + lower + digits + syms;
  const arr = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
    syms[Math.floor(Math.random() * syms.length)],
  ];
  for (let i = arr.length; i < len; i++) {
    arr.push(all[Math.floor(Math.random() * all.length)]);
  }
  return arr.sort(() => Math.random() - 0.5).join("");
}

function clientSchoolEmail(name: string, role: string) {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .join(".") || "user";
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${slug}.${role}.${num}@raudhatulimanacademy.edu.ng`;
}

export function SuperAdminManager({
  profiles,
  sections,
  sessions,
  regRequests,
}: {
  profiles: ProfileRow[];
  sections: SectionRow[];
  sessions: SessionRow[];
  regRequests: RegRequestRow[];
}) {
  const router = useRouter();
  const [localProfiles, setLocalProfiles] = useState<ProfileRow[]>(profiles);
  const [localRequests, setLocalRequests] =
    useState<RegRequestRow[]>(regRequests);
  const [activeTab, setActiveTab] = useState<string>("student");

  useEffect(() => {
    setLocalProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    setLocalRequests(regRequests);
  }, [regRequests]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [issuedCredentials, setIssuedCredentials] = useState<
    Array<{ full_name: string; role: string; email: string; password: string }>
  >([]);

  // Create Login
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [role, setRole] = useState("student");

  // Edit Modal/Inline State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editRole, setEditRole] = useState("student");
  const [editStatus, setEditStatus] = useState("active");
  const [editPassword, setEditPassword] = useState("");

  // Bulk import role
  const [bulkRole, setBulkRole] = useState("student");
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [busyReqId, setBusyReqId] = useState<string | null>(null);

  // Create Session
  const [sessionName, setSessionName] = useState("");

  const filteredProfiles = localProfiles.filter((p) => p.role === activeTab);

  async function postSuper(body: Record<string, unknown>, msg: string) {
    setFeedback(null);
    const res = await fetch("/api/admin/super", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Action failed.");
      return null;
    }
    if (data.credentials) {
      setIssuedCredentials([
        {
          full_name: body.full_name ? String(body.full_name) : "Account",
          role: body.role ? String(body.role) : "user",
          email: data.credentials.email,
          password: data.credentials.password,
        },
      ]);
    }
    if (data.generatedPassword) {
      setFeedback(`${msg} New generated password: ${data.generatedPassword}`);
    } else {
      setFeedback(msg);
    }
    router.refresh();
    return data;
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    if (!bulkFile) {
      setFeedback("Please select an Excel or CSV file first.");
      return;
    }
    setBulkBusy(true);
    setFeedback("Importing accounts...");
    try {
      const formData = new FormData();
      formData.append("file", bulkFile);
      formData.append("default_role", bulkRole);

      const res = await fetch("/api/admin/super", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Bulk import failed.");
        return;
      }
      if (data.created?.length) {
        setIssuedCredentials(data.created);
      }
      setFeedback(
        `Imported ${data.imported} account(s). Errors: ${data.errors?.length ?? 0}.`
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

      {issuedCredentials.length > 0 && (
        <div className="rounded-2xl border border-brand-blue-200 bg-brand-blue-50 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-brand-blue-900">
              Generated Login Credentials (Save or Share Now)
            </h3>
            <button
              type="button"
              onClick={() => setIssuedCredentials([])}
              className="text-xs font-semibold text-brand-blue-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
          <ul className="mt-3 space-y-1.5 font-mono text-xs text-slate-800">
            {issuedCredentials.map((c, idx) => (
              <li key={idx}>
                [{c.role.toUpperCase()}] {c.full_name} → Email:{" "}
                <strong>{c.email}</strong> | Password:{" "}
                <strong>{c.password}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Create Single Login + Auto-Generate Email & Strong Password */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Add Account (Student, Teacher, Bursar, Staff, Facilitator, Admin)
          </h2>
          <button
            type="button"
            onClick={() => {
              setEmail(clientSchoolEmail(fullName || "user", role));
              setPassword(clientStrongPassword());
            }}
            className="rounded-xl border border-brand-green-300 bg-brand-green-50 px-3 py-1.5 text-xs font-semibold text-brand-green-900 hover:bg-brand-green-100"
          >
            Generate Login Email &amp; Strong Password
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            postSuper(
              {
                action: "create_login",
                full_name: fullName,
                email,
                password,
                phone,
                gender,
                role,
              },
              "Account created successfully."
            );
            setFullName("");
            setEmail("");
            setPassword("");
            setPhone("");
          }}
          className="mt-4 grid gap-3 sm:grid-cols-3"
        >
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name *"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="student">Student</option>
            <option value="parent">Parent</option>
            <option value="teacher">Teacher</option>
            <option value="bursar">Bursar (2FA)</option>
            <option value="staff">Staff</option>
            <option value="facilitator">Entrepreneurship Facilitator</option>
            <option value="admin">Super Admin (2FA)</option>
          </select>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone (Optional)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
            <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Login Email / Gmail *"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Strong Password * (click Generate above)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          {role === "student" && (
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as "male" | "female")}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          )}
          <button
            type="submit"
            className="rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-blue-700 sm:col-span-3 sm:w-fit"
          >
            Create Account
          </button>
        </form>
      </section>

      {/* Bulk Import Accounts for Any Role */}
      <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-green-900">
          Bulk Import Accounts (Excel / CSV)
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Columns: <code>full_name</code>, <code>role</code>,{" "}
          <code>email</code> (Gmail), <code>password</code>,{" "}
          <code>phone</code>, <code>gender</code>.
        </p>
        <form
          onSubmit={handleBulkImport}
          className="mt-3 flex flex-wrap items-center gap-3"
        >
          <select
            value={bulkRole}
            onChange={(e) => setBulkRole(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="student">Default Role: Student</option>
            <option value="teacher">Default Role: Teacher</option>
            <option value="bursar">Default Role: Bursar</option>
            <option value="staff">Default Role: Staff</option>
            <option value="facilitator">Default Role: Facilitator</option>
            <option value="parent">Default Role: Parent</option>
            <option value="admin">Default Role: Admin</option>
          </select>
          <input
            type="file"
            required
            accept=".xlsx,.xls,.csv"
            onChange={(e) => setBulkFile(e.target.files?.[0] ?? null)}
            className="text-xs text-slate-700"
          />
          <button
            type="submit"
            disabled={bulkBusy || !bulkFile}
            className="rounded-xl bg-brand-green-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-green-700 disabled:opacity-60"
          >
            {bulkBusy ? "Uploading & Registering..." : "Upload & Register Accounts"}
          </button>
        </form>
      </section>

      {/* Separate Account Lists by Role (Never Mixed) */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Account Directory (Separated by Role)
        </h2>
        <div className="mt-4 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {ROLE_TABS.map((tab) => {
            const count = localProfiles.filter((p) => p.role === tab.key).length;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                  activeTab === tab.key
                    ? "bg-brand-blue-600 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-brand-blue-50"
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="mt-4 overflow-x-auto">
          {filteredProfiles.length === 0 ? (
            <p className="text-xs text-slate-600">
              No {activeTab} accounts found.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 pr-3">Full Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Phone</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Password</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProfiles.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-semibold">{p.full_name}</td>
                    <td className="py-2.5 pr-3">{p.email}</td>
                    <td className="py-2.5 pr-3">{p.phone ?? "—"}</td>
                    <td className="py-2.5 pr-3 uppercase">{p.status}</td>
                    <td className="py-2.5 pr-3 text-slate-500">
                      Encrypted (use Reset to generate new)
                    </td>
                    <td className="py-2.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(p.id);
                          setEditName(p.full_name);
                          setEditEmail(p.email);
                          setEditPhone(p.phone ?? "");
                          setEditRole(p.role);
                          setEditStatus(p.status);
                          setEditPassword("");
                        }}
                        className="rounded border border-brand-blue-200 px-2 py-0.5 text-brand-blue-800 hover:bg-brand-blue-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          postSuper(
                            {
                              action: "update_login",
                              user_id: p.id,
                              role: p.role,
                              status: p.status,
                              generate_new_password: true,
                            },
                            `Password reset for ${p.email}.`
                          )
                        }
                        className="rounded border border-brand-green-200 px-2 py-0.5 text-brand-green-800 hover:bg-brand-green-50"
                      >
                        Reset Password
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          postSuper(
                            { action: "delete_login", user_id: p.id },
                            `Removed ${p.email}.`
                          )
                        }
                        className="rounded border border-red-200 px-2 py-0.5 text-red-700 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {editingId && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postSuper(
                {
                  action: "update_login",
                  user_id: editingId,
                  full_name: editName,
                  email: editEmail,
                  phone: editPhone,
                  role: editRole,
                  status: editStatus,
                  new_password: editPassword,
                },
                "Account updated."
              );
              setEditingId(null);
            }}
            className="mt-5 grid gap-3 rounded-xl border border-brand-blue-200 bg-brand-blue-50/40 p-4 sm:grid-cols-3"
          >
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Full Name"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="email"
              required
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              placeholder="Email"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              placeholder="Phone"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <select
              value={editRole}
              onChange={(e) => setEditRole(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              {ROLE_TABS.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="archived">Archived</option>
            </select>
            <input
              type="text"
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              placeholder="New Password (optional)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <div className="flex gap-2 sm:col-span-3">
              <button
                type="submit"
                className="rounded-xl bg-brand-blue-600 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-1.5 text-xs"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Pending Self-Registration Requests */}
      {localRequests.length > 0 && (
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Role Registration Requests
          </h2>
          <ul className="mt-4 divide-y divide-slate-100 text-xs">
            {localRequests.map((req) => (
              <li
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span>
                  <strong>{req.full_name}</strong> ({req.requested_role}) —{" "}
                  {req.email} · <span className="uppercase">{req.status}</span>
                </span>
                {req.status === "pending" && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyReqId === req.id}
                      onClick={async () => {
                        setBusyReqId(req.id);
                        try {
                          const res = await postSuper(
                            {
                              action: "review_registration_request",
                              request_id: req.id,
                              decision: "approved",
                              full_name: req.full_name,
                              role: req.requested_role,
                            },
                            `Approved ${req.full_name} (${req.requested_role}). Moved to ${req.requested_role} directory.`
                          );
                          if (res?.ok) {
                            setLocalRequests((prev) =>
                              prev.map((r) =>
                                r.id === req.id ? { ...r, status: "approved" } : r
                              )
                            );
                            if (res.approvedProfile) {
                              setLocalProfiles((prev) => [
                                res.approvedProfile,
                                ...prev.filter(
                                  (p) => p.id !== res.approvedProfile.id
                                ),
                              ]);
                            }
                            setActiveTab(req.requested_role);
                          }
                        } finally {
                          setBusyReqId(null);
                        }
                      }}
                      className="rounded bg-brand-green-600 px-2.5 py-1 text-white disabled:opacity-60"
                    >
                      {busyReqId === req.id ? "Approving..." : "Approve"}
                    </button>
                    <button
                      type="button"
                      disabled={busyReqId === req.id}
                      onClick={async () => {
                        setBusyReqId(req.id);
                        try {
                          const res = await postSuper(
                            {
                              action: "review_registration_request",
                              request_id: req.id,
                              decision: "rejected",
                            },
                            "Registration rejected."
                          );
                          if (res?.ok) {
                            setLocalRequests((prev) =>
                              prev.map((r) =>
                                r.id === req.id ? { ...r, status: "rejected" } : r
                              )
                            );
                          }
                        } finally {
                          setBusyReqId(null);
                        }
                      }}
                      className="rounded border border-red-200 px-2.5 py-1 text-red-700 disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Sections & Academic Sessions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-green-900">
            School Sections
          </h2>
          <ul className="mt-4 space-y-3 text-xs">
            {sections.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between border-b border-slate-100 pb-2"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {s.name} ({s.slug})
                  </p>
                  <p className="text-slate-600">{s.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    postSuper(
                      {
                        action: "upsert_section",
                        id: s.id,
                        name: s.name,
                        description: s.description ?? "",
                        is_active: !s.is_active,
                      },
                      `Section ${s.name} updated.`
                    )
                  }
                  className="rounded border px-2.5 py-1"
                >
                  {s.is_active ? "Active" : "Inactive"}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Academic Sessions (3 Terms Each)
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postSuper(
                {
                  action: "create_session",
                  name: sessionName,
                  set_current: true,
                },
                "Session & 3 terms created."
              );
              setSessionName("");
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              required
              value={sessionName}
              onChange={(e) => setSessionName(e.target.value)}
              placeholder="e.g. 2027/2028"
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-green-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Add Session
            </button>
          </form>
          <ul className="mt-4 space-y-2 text-xs">
            {sessions.map((ses) => (
              <li
                key={ses.id}
                className="flex justify-between border-b border-slate-100 py-1.5"
              >
                <span className="font-semibold">{ses.name}</span>
                <span className="uppercase text-brand-green-700">
                  {ses.is_current ? "Current" : "Archived"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
