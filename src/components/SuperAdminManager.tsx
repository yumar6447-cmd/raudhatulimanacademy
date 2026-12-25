"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  role: string;
  status: string;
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

export function SuperAdminManager({
  profiles,
  sections,
  sessions,
}: {
  profiles: ProfileRow[];
  sections: SectionRow[];
  sessions: SessionRow[];
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Login
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("@BabaAliEditor");
  const [role, setRole] = useState("teacher");

  // Create Session
  const [sessionName, setSessionName] = useState("");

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

      {/* Create Any Login */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Add Login Account (All Roles)
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            postSuper(
              {
                action: "create_login",
                full_name: fullName,
                email: yumar6447@gmail.com,
                password: @BabaAliEditor,
                role,
              },
              "Login account created."
            );
            setFullName("Yusuf");
            setEmail("yumar6447@gmail.com");
            setPassword("@BabaAliEditor");
          }}
          className="mt-4 grid gap-3 sm:grid-cols-5"
        >
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="admin">Super Admin</option>
            <option value="bursar">Bursar</option>
            <option value="teacher">Teacher</option>
            <option value="staff">Staff</option>
            <option value="facilitator">Facilitator</option>
            <option value="parent">Parent</option>
            <option value="student">Student</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-blue-700"
          >
            Create Login
          </button>
        </form>
      </section>

      {/* Manage All Logins */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Manage All Logins (Edit Role / Suspend / Remove)
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profiles.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 pr-3 font-semibold">{p.full_name}</td>
                  <td className="py-2 pr-3">{p.email}</td>
                  <td className="py-2 pr-3 uppercase">{p.role}</td>
                  <td className="py-2 pr-3 uppercase">{p.status}</td>
                  <td className="py-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        postSuper(
                          {
                            action: "update_login",
                            user_id: p.id,
                            role: p.role,
                            status:
                              p.status === "active" ? "suspended" : "active",
                          },
                          `Updated ${p.email} status.`
                        )
                      }
                      className="rounded border border-slate-200 px-2 py-0.5 hover:bg-brand-blue-50"
                    >
                      {p.status === "active" ? "Suspend" : "Activate"}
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
        </div>
      </section>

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
