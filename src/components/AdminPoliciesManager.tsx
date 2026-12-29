"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface SectionOption {
  id: string;
  name: string;
}
interface ClassOption {
  id: string;
  name: string;
  section_id: string;
}
interface PolicyRow {
  policy_key: string;
  title: string;
  version: string;
  body: string;
  status: string;
}
interface WindowRow {
  id: string;
  section_id: string | null;
  class_id: string | null;
  is_open: boolean;
  capacity_limit: number | null;
}
interface ProgramRow {
  id: string;
  item_type: string;
  title: string;
  description: string | null;
  status: string;
}
interface ReversedPaymentRow {
  id: string;
  amount_kobo: number;
  provider_reference: string;
  hidden_from_portals?: boolean;
}

export function AdminPoliciesManager({
  agreement,
  sections,
  classes,
  windows,
  programs,
  reversedPayments,
}: {
  agreement: PolicyRow;
  sections: SectionOption[];
  classes: ClassOption[];
  windows: WindowRow[];
  programs: ProgramRow[];
  reversedPayments: ReversedPaymentRow[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(agreement.title);
  const [version, setVersion] = useState(agreement.version);
  const [body, setBody] = useState(agreement.body);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [winSecId, setWinSecId] = useState(sections[0]?.id ?? "");
  const [winClassId, setWinClassId] = useState("");
  const [winOpen, setWinOpen] = useState(true);
  const [winLimit, setWinLimit] = useState("");

  const [progType, setProgType] = useState<"program" | "project">("program");
  const [progTitle, setProgTitle] = useState("");
  const [progDesc, setProgDesc] = useState("");
  const [progStatus, setProgStatus] = useState<"draft" | "published" | "archived">("draft");

  const [search, setSearch] = useState("");
  const [progFilter, setProgFilter] = useState("all");

  const filteredPrograms = programs.filter((p) => {
    if (progFilter !== "all" && p.status !== progFilter) return false;
    if (search.trim() && !p.title.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  async function post(payload: Record<string, unknown>, okMsg: string) {
    setFeedback(null);
    const res = await fetch("/api/admin/policies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Action failed.");
      return;
    }
    setFeedback(okMsg);
    router.refresh();
  }

  const secName = (id: string | null) =>
    sections.find((s) => s.id === id)?.name ?? "All Sections";
  const clsName = (id: string | null) =>
    classes.find((c) => c.id === id)?.name ?? "All Classes";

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

      {/* Editable Registration Agreement */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Registration Agreement Wording (Public Step 0)
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            post(
              { action: "update_agreement", title, version, body },
              `Agreement updated to version ${version}.`
            );
          }}
          className="mt-4 space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              placeholder="Agreement title"
            />
            <input
              type="text"
              required
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
              placeholder="Version (e.g. 1.1)"
            />
          </div>
          <textarea
            rows={7}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-brand-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-blue-700"
          >
            Save &amp; Publish Agreement
          </button>
        </form>
      </section>

      {/* Open/Close Registration Windows & Capacity Limits */}
      <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-green-900">
          Registration Open/Close &amp; Capacity Limits
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            post(
              {
                action: "set_window",
                section_id: winSecId || null,
                class_id: winClassId || null,
                is_open: winOpen,
                capacity_limit: winLimit ? Number(winLimit) : null,
              },
              "Registration window saved."
            );
            setWinLimit("");
          }}
          className="mt-4 grid gap-3 sm:grid-cols-4"
        >
          <select
            value={winSecId}
            onChange={(e) => {
              setWinSecId(e.target.value);
              setWinClassId("");
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="">All Sections</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={winClassId}
            onChange={(e) => setWinClassId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="">All Classes in Section</option>
            {classes
              .filter((c) => (!winSecId ? true : c.section_id === winSecId))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
          <input
            type="number"
            min={0}
            value={winLimit}
            onChange={(e) => setWinLimit(e.target.value)}
            placeholder="Places limit (optional)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <input
                type="checkbox"
                checked={winOpen}
                onChange={(e) => setWinOpen(e.target.checked)}
              />
              Open
            </label>
            <button
              type="submit"
              className="rounded-xl bg-brand-green-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Save
            </button>
          </div>
        </form>

        {windows.length > 0 && (
          <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 text-xs">
            {windows.map((w) => (
              <div
                key={w.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
              >
                <span>
                  <strong>{secName(w.section_id)}</strong> —{" "}
                  {clsName(w.class_id)}
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      w.is_open
                        ? "bg-brand-green-100 text-brand-green-800"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {w.is_open ? "Open" : "Closed"}
                  </span>
                  {w.capacity_limit !== null && (
                    <span className="text-slate-600">
                      Limit: {w.capacity_limit}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Programs & Projects (Draft / Published / Archived) with Search & Clear Filters */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Programs &amp; Projects (Draft / Published / Archived)
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            post(
              {
                action: "save_program",
                item_type: progType,
                title: progTitle,
                description: progDesc,
                status: progStatus,
              },
              "Program/project saved."
            );
            setProgTitle("");
            setProgDesc("");
          }}
          className="mt-4 grid gap-3 sm:grid-cols-4"
        >
          <select
            value={progType}
            onChange={(e) => setProgType(e.target.value as "program" | "project")}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="program">Program</option>
            <option value="project">Project</option>
          </select>
          <input
            type="text"
            required
            value={progTitle}
            onChange={(e) => setProgTitle(e.target.value)}
            placeholder="Title"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
          />
          <select
            value={progStatus}
            onChange={(e) =>
              setProgStatus(e.target.value as "draft" | "published" | "archived")
            }
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
          <input
            type="text"
            value={progDesc}
            onChange={(e) => setProgDesc(e.target.value)}
            placeholder="Short description"
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:col-span-3"
          />
          <button
            type="submit"
            className="rounded-xl bg-brand-blue-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Add Item
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search programs/projects..."
            className="rounded-lg border border-slate-300 px-3 py-1.5"
          />
          <select
            value={progFilter}
            onChange={(e) => setProgFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
          {(search || progFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setProgFilter("all");
              }}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-600"
            >
              Clear filters
            </button>
          )}
        </div>

        <ul className="mt-3 divide-y divide-slate-100 text-xs">
          {filteredPrograms.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <span>
                <strong className="uppercase text-slate-500">
                  [{p.item_type}]
                </strong>{" "}
                <strong>{p.title}</strong>
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase">
                {p.status}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Hide Reversed Payments (Kept in Audit Archive, Balances Unchanged) */}
      <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-amber-900">
          Reversed Payments Visibility (Audit Archive Safe)
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Hiding a reversed payment removes it from user portals while keeping
          the record in the audit archive. Student balances are never altered
          and payment records are never deleted.
        </p>
        {reversedPayments.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            No reversed payments found.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-xs">
            {reversedPayments.map((pay) => (
              <li
                key={pay.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span className="font-mono">
                  {pay.provider_reference} — ₦
                  {(Number(pay.amount_kobo) / 100).toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    post(
                      {
                        action: "hide_reversed_payment",
                        payment_id: pay.id,
                        hidden: !pay.hidden_from_portals,
                      },
                      pay.hidden_from_portals
                        ? "Reversed payment restored to portal view."
                        : "Reversed payment hidden from portals (kept in audit archive)."
                    )
                  }
                  className="rounded-lg border border-amber-300 px-3 py-1 font-semibold text-amber-900 hover:bg-amber-50"
                >
                  {pay.hidden_from_portals ? "Show in Portals" : "Hide from Portals"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
