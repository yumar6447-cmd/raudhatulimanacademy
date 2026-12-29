"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type {
  SchoolLeader,
  StudentDashboardConfig,
} from "@/lib/portal/config";

export function AdminPortalSettingsManager({
  initialConfig,
  initialLeaders,
}: {
  initialConfig: StudentDashboardConfig;
  initialLeaders: SchoolLeader[];
}) {
  const router = useRouter();
  const [config, setConfig] = useState(initialConfig);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add leader state
  const [lName, setLName] = useState("");
  const [lRank, setLRank] = useState("");
  const [lDept, setLDept] = useState("");
  const [lPhoto, setLPhoto] = useState("");
  const [lBio, setLBio] = useState("");
  const [lOrder, setLOrder] = useState(initialLeaders.length + 1);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  async function uploadLeaderPhoto(
    file: File,
    onDone: (url: string) => void
  ) {
    setFeedback(null);
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/portal-settings", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Photo upload failed.");
        return;
      }
      onDone(data.photo_url);
      setFeedback("Leadership photo uploaded! Click Save/Add to apply.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  // Edit leader state
  const [editing, setEditing] = useState<SchoolLeader | null>(null);

  async function postSettings(body: Record<string, unknown>, msg: string) {
    setFeedback(null);
    const res = await fetch("/api/admin/portal-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Failed to save.");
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

      {/* 1. Edit Student Dashboard */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Edit Student Dashboard
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Customize the title, welcome message, guide/handbook download links,
          and visible sections on the Student Portal.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            postSettings(
              { action: "update_student_dashboard", ...config },
              "Student Dashboard settings saved."
            );
          }}
          className="mt-4 grid gap-4 sm:grid-cols-2"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Dashboard Title
            </label>
            <input
              type="text"
              required
              value={config.dashboard_title}
              onChange={(e) =>
                setConfig({ ...config, dashboard_title: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Welcome Note
            </label>
            <input
              type="text"
              required
              value={config.welcome_note}
              onChange={(e) =>
                setConfig({ ...config, welcome_note: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Registration Guide URL
            </label>
            <input
              type="url"
              value={config.registration_guide_url ?? ""}
              onChange={(e) =>
                setConfig({ ...config, registration_guide_url: e.target.value })
              }
              placeholder="https://..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Clearance Guide URL
            </label>
            <input
              type="url"
              value={config.clearance_guide_url ?? ""}
              onChange={(e) =>
                setConfig({ ...config, clearance_guide_url: e.target.value })
              }
              placeholder="https://..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Student Handbook Download URL
            </label>
            <input
              type="url"
              value={config.handbook_url ?? ""}
              onChange={(e) =>
                setConfig({ ...config, handbook_url: e.target.value })
              }
              placeholder="https://..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Exam Regulation Download URL
            </label>
            <input
              type="url"
              value={config.exam_regulation_url ?? ""}
              onChange={(e) =>
                setConfig({ ...config, exam_regulation_url: e.target.value })
              }
              placeholder="https://..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-4 text-xs sm:col-span-2">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.show_report_card}
                onChange={(e) =>
                  setConfig({ ...config, show_report_card: e.target.checked })
                }
              />
              Show Report Cards &amp; Score Sheets
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.show_entrepreneurship}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    show_entrepreneurship: e.target.checked,
                  })
                }
              />
              Show Entrepreneurship
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.show_attendance}
                onChange={(e) =>
                  setConfig({ ...config, show_attendance: e.target.checked })
                }
              />
              Show Attendance
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.show_activities}
                onChange={(e) =>
                  setConfig({ ...config, show_activities: e.target.checked })
                }
              />
              Show Class Activities &amp; Homework
            </label>
          </div>

          <button
            type="submit"
            className="w-fit rounded-xl bg-brand-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-blue-700 sm:col-span-2"
          >
            Save Student Dashboard
          </button>
        </form>
      </section>

      {/* 2. School Leadership & Ranks Portfolio */}
      <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-green-900">
          School Leadership &amp; Ranks Portfolio (Home Page)
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Manage portfolios for Head Mistress, Bursar, Examination Officer,
          Directors, and all school ranks shown on the Home page.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            postSettings(
              {
                action: "create_leader",
                full_name: lName,
                rank_title: lRank,
                department: lDept,
                photo_url: lPhoto,
                bio: lBio,
                sort_order: lOrder,
              },
              "Leadership portfolio added."
            );
            setLName("");
            setLRank("");
            setLDept("");
            setLPhoto("");
            setLBio("");
          }}
          className="mt-4 grid gap-3 sm:grid-cols-3"
        >
          <input
            type="text"
            required
            value={lName}
            onChange={(e) => setLName(e.target.value)}
            placeholder="Full Name *"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            value={lRank}
            onChange={(e) => setLRank(e.target.value)}
            placeholder="Rank / Title (e.g. Head Mistress) *"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={lDept}
            onChange={(e) => setLDept(e.target.value)}
            placeholder="Office / Department"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="space-y-1 sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-700">
              Upload Picture (PNG or JPG, max 5 MB)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingPhoto}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadLeaderPhoto(f, (url) => setLPhoto(url));
                }}
                className="text-xs text-slate-700"
              />
              {lPhoto && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lPhoto}
                  alt="Preview"
                  className="h-9 w-9 rounded-full border object-cover"
                />
              )}
            </div>
          </div>
          <input
            type="number"
            min={1}
            value={lOrder}
            onChange={(e) => setLOrder(Number(e.target.value))}
            placeholder="Order"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={lBio}
            onChange={(e) => setLBio(e.target.value)}
            placeholder="Short bio / responsibilities"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-fit rounded-xl bg-brand-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-green-700 sm:col-span-3"
          >
            Add Rank / Portfolio
          </button>
        </form>

        <ul className="mt-6 divide-y divide-slate-100 text-xs">
          {initialLeaders.map((leader) => (
            <li
              key={leader.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="font-bold text-slate-900">
                  {leader.rank_title} — {leader.full_name}
                </p>
                <p className="text-slate-600">
                  {leader.department ?? "School"} · Order #{leader.sort_order} ·{" "}
                  {leader.is_published ? "Published" : "Hidden"}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(leader)}
                  className="rounded border border-brand-blue-200 px-2.5 py-1 text-brand-blue-800 hover:bg-brand-blue-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    postSettings(
                      { action: "delete_leader", id: leader.id },
                      "Portfolio removed."
                    )
                  }
                  className="rounded border border-red-200 px-2.5 py-1 text-red-700 hover:bg-red-50"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>

        {editing && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postSettings(
                { action: "edit_leader", ...editing },
                "Portfolio updated."
              );
              setEditing(null);
            }}
            className="mt-5 grid gap-3 rounded-xl border border-brand-blue-200 bg-brand-blue-50/40 p-4 sm:grid-cols-3"
          >
            <input
              type="text"
              required
              value={editing.full_name}
              onChange={(e) =>
                setEditing({ ...editing, full_name: e.target.value })
              }
              placeholder="Full Name"
              className="rounded-xl border bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              value={editing.rank_title}
              onChange={(e) =>
                setEditing({ ...editing, rank_title: e.target.value })
              }
              placeholder="Rank / Title"
              className="rounded-xl border bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={editing.department ?? ""}
              onChange={(e) =>
                setEditing({ ...editing, department: e.target.value })
              }
              placeholder="Department"
              className="rounded-xl border bg-white px-3 py-1.5 text-xs"
            />
            <div className="space-y-1 sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700">
                Change Picture (PNG or JPG)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingPhoto}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      uploadLeaderPhoto(f, (url) =>
                        setEditing((prev) =>
                          prev ? { ...prev, photo_url: url } : prev
                        )
                      );
                    }
                  }}
                  className="text-xs text-slate-700"
                />
                {editing.photo_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={editing.photo_url}
                    alt={editing.full_name}
                    className="h-9 w-9 rounded-full border object-cover"
                  />
                )}
              </div>
            </div>
            <input
              type="number"
              value={editing.sort_order}
              onChange={(e) =>
                setEditing({ ...editing, sort_order: Number(e.target.value) })
              }
              className="rounded-xl border bg-white px-3 py-1.5 text-xs"
            />
            <label className="inline-flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={editing.is_published}
                onChange={(e) =>
                  setEditing({ ...editing, is_published: e.target.checked })
                }
              />
              Published
            </label>
            <input
              type="text"
              value={editing.bio ?? ""}
              onChange={(e) => setEditing({ ...editing, bio: e.target.value })}
              placeholder="Bio"
              className="rounded-xl border bg-white px-3 py-1.5 text-xs sm:col-span-3"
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
                onClick={() => setEditing(null)}
                className="rounded-xl border bg-white px-4 py-1.5 text-xs"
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
