"use client";

import { useEffect, useState } from "react";

interface ProfileOption {
  id: string;
  full_name: string;
  email: string;
  role: string;
  status: string;
}

interface AppointmentRow {
  id: string;
  user_id: string;
  role: string;
  status: "active" | "ended";
  started_at: string;
  ended_at: string | null;
  notes: string | null;
}

const ROLE_OPTIONS = [
  "admin",
  "bursar",
  "teacher",
  "staff",
  "facilitator",
  "parent",
  "student",
] as const;

export function RoleAppointmentsPanel() {
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [newRole, setNewRole] = useState<string>("facilitator");
  const [notes, setNotes] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "ended">(
    "all"
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/appointments");
      const data = await res.json();
      setProfiles(data.profiles ?? []);
      setAppointments(data.appointments ?? []);
      if (data.error) setFeedback(data.error);
      if (!selectedUserId && data.profiles?.[0]?.id) {
        setSelectedUserId(data.profiles[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const profileMap = new Map(profiles.map((p) => [p.id, p]));

  const filtered = appointments.filter((a) => {
    if (statusFilter !== "all" && a.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const p = profileMap.get(a.user_id);
    const q = search.toLowerCase();
    return (
      (p?.full_name ?? "").toLowerCase().includes(q) ||
      (p?.email ?? "").toLowerCase().includes(q) ||
      a.role.toLowerCase().includes(q)
    );
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId) return;
    setFeedback(null);
    const res = await fetch("/api/admin/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_appointment",
        user_id: selectedUserId,
        role: newRole,
        notes: notes.trim() || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Failed to add appointment.");
      return;
    }
    setNotes("");
    setFeedback("Appointment added! User now has combined portal access.");
    await load();
  }

  async function handleEnd(id: string, label: string) {
    if (
      !window.confirm(
        `End "${label}" appointment? Its tools will be removed from the user's portal, and all history will be kept.`
      )
    ) {
      return;
    }
    const res = await fetch("/api/admin/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "end_appointment", appointment_id: id }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Could not end appointment.");
      return;
    }
    setFeedback("Appointment ended. History preserved.");
    await load();
  }

  return (
    <section className="rounded-2xl border border-brand-green-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-brand-green-900">
        Multi-Role Appointments (One Account, Combined Portal)
      </h2>
      <p className="mt-1 text-xs text-slate-600">
        Assign additional roles (e.g. Teacher + Facilitator) to an existing
        account. Ending an appointment removes only its tools while keeping all
        history.
      </p>

      {feedback && (
        <div
          role="status"
          className="mt-3 rounded-xl border border-brand-blue-200 bg-brand-blue-50 px-4 py-2 text-xs font-medium text-brand-blue-900"
        >
          {feedback}
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="mt-4 grid gap-3 sm:grid-cols-4"
      >
        <select
          value={selectedUserId}
          onChange={(e) => setSelectedUserId(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
        >
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name} ({p.email}) — {p.role}
            </option>
          ))}
        </select>
        <select
          value={newRole}
          onChange={(e) => setNewRole(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs capitalize"
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-xl bg-brand-green-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-green-700"
        >
          Add Appointment
        </button>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional note (e.g. Appointed Tailoring Facilitator)"
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:col-span-4"
        />
      </form>

      <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or role..."
          className="rounded-lg border border-slate-300 px-3 py-1.5"
        />
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | "active" | "ended")
          }
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="ended">Ended (History)</option>
        </select>
        {(search || statusFilter !== "all") && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setStatusFilter("all");
            }}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-50"
          >
            Clear filters
          </button>
        )}
      </div>

      {loading ? (
        <p className="mt-3 text-xs text-slate-500">Loading appointments…</p>
      ) : filtered.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">
          No appointments found.
        </p>
      ) : (
        <div className="mt-3 max-h-72 overflow-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2">User</th>
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Started</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((a) => {
                const p = profileMap.get(a.user_id);
                return (
                  <tr key={a.id}>
                    <td className="px-3 py-2">
                      <p className="font-semibold text-slate-900">
                        {p?.full_name ?? "User"}
                      </p>
                      <p className="text-[11px] text-slate-500">{p?.email}</p>
                    </td>
                    <td className="px-3 py-2 font-semibold uppercase text-brand-blue-900">
                      {a.role}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          a.status === "active"
                            ? "bg-brand-green-100 text-brand-green-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-slate-500">
                      {new Date(a.started_at).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {a.status === "active" ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleEnd(
                              a.id,
                              `${p?.full_name ?? "User"} — ${a.role}`
                            )
                          }
                          className="rounded-lg border border-red-200 px-2.5 py-1 font-semibold text-red-700 hover:bg-red-50"
                        >
                          End
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Ended{" "}
                          {a.ended_at
                            ? new Date(a.ended_at).toLocaleDateString()
                            : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
