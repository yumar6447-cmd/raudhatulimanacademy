"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ApplicationOption {
  id: string;
  type: "student" | "staff";
  label: string;
  status: string;
}

interface StaffOption {
  id: string;
  full_name: string;
  role: string;
}

interface InterviewRow {
  id: string;
  application_type: "student" | "staff";
  application_id: string;
  applicant_name: string;
  applicant_email: string;
  parent_email: string | null;
  scheduled_at: string;
  duration_minutes: number;
  venue_or_link: string;
  what_to_bring: string | null;
  contact_info: string | null;
  panel_staff_ids: string[];
  status: string;
  applicant_response: string;
  reschedule_reason: string | null;
  requested_new_time: string | null;
  response_token: string;
  outcome: string | null;
  private_notes: string | null;
}

interface TemplateRow {
  template_key: "scheduled" | "rescheduled" | "reminder_24h" | "reminder_day";
  locale: "en" | "ha" | "ar";
  subject: string;
  body: string;
}

export function InterviewsManager({
  isAdmin,
  applications,
  staffList,
  interviews,
  templates,
  initialSettings,
}: {
  isAdmin: boolean;
  applications: ApplicationOption[];
  staffList: StaffOption[];
  interviews: InterviewRow[];
  templates: TemplateRow[];
  initialSettings: {
    require_student_interview: boolean;
    require_staff_interview: boolean;
  };
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");

  // Settings
  const [reqStudent, setReqStudent] = useState(
    initialSettings.require_student_interview
  );
  const [reqStaff, setReqStaff] = useState(
    initialSettings.require_staff_interview
  );

  // Schedule / Reschedule state
  const [editingInterviewId, setEditingInterviewId] = useState<string | null>(
    null
  );
  const [selectedAppKey, setSelectedAppKey] = useState(
    applications[0] ? `${applications[0].type}:${applications[0].id}` : ""
  );
  const [scheduledAt, setScheduledAt] = useState("");
  const [duration, setDuration] = useState("30");
  const [venueOrLink, setVenueOrLink] = useState("");
  const [whatToBring, setWhatToBring] = useState(
    "Original birth certificate / credentials and 2 passport photos"
  );
  const [contactInfo, setContactInfo] = useState("School Admissions Office");
  const [panelIds, setPanelIds] = useState<string[]>([]);
  const [emailLocale, setEmailLocale] = useState<"en" | "ha" | "ar">("en");

  // Outcome & private notes
  const [outcomeTarget, setOutcomeTarget] = useState<InterviewRow | null>(null);
  const [outcomeVal, setOutcomeVal] = useState<
    "recommended" | "not_recommended" | "needs_followup"
  >("recommended");
  const [privateNotes, setPrivateNotes] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "student" | "staff">(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState("all");
  const [outcomeFilter, setOutcomeFilter] = useState("all");

  // Template editor
  const [tplKey, setTplKey] = useState<TemplateRow["template_key"]>("scheduled");
  const [tplLocale, setTplLocale] = useState<TemplateRow["locale"]>("en");
  const currentTpl = templates.find(
    (t) => t.template_key === tplKey && t.locale === tplLocale
  );
  const [tplSubject, setTplSubject] = useState(currentTpl?.subject ?? "");
  const [tplBody, setTplBody] = useState(currentTpl?.body ?? "");

  const filtered = interviews.filter((iv) => {
    if (typeFilter !== "all" && iv.application_type !== typeFilter) return false;
    if (statusFilter !== "all" && iv.status !== statusFilter) return false;
    if (outcomeFilter !== "all" && (iv.outcome ?? "none") !== outcomeFilter)
      return false;
    if (
      search.trim() &&
      !iv.applicant_name.toLowerCase().includes(search.toLowerCase()) &&
      !iv.applicant_email.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  // Group by date for calendar view
  const groupedByDate = filtered.reduce<Record<string, InterviewRow[]>>(
    (acc, iv) => {
      const dateKey = new Date(iv.scheduled_at).toLocaleDateString();
      acc[dateKey] = acc[dateKey] ?? [];
      acc[dateKey].push(iv);
      return acc;
    },
    {}
  );

  async function postApi(payload: Record<string, unknown>, okMsg: string) {
    setFeedback(null);
    const res = await fetch("/api/admin/interviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Action failed.");
      return null;
    }
    setFeedback(okMsg);
    router.refresh();
    return data;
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

      {/* Admin Settings + Reminder Trigger */}
      {isAdmin && (
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <h2 className="text-base font-bold text-brand-blue-900">
                Interview Requirement Settings
              </h2>
              <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={reqStudent}
                    onChange={(e) => setReqStudent(e.target.checked)}
                  />
                  Interview required before Student approval
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={reqStaff}
                    onChange={(e) => setReqStaff(e.target.checked)}
                  />
                  Interview required before Staff hiring/approval
                </label>
                <button
                  type="button"
                  onClick={() =>
                    postApi(
                      {
                        action: "update_settings",
                        require_student_interview: reqStudent,
                        require_staff_interview: reqStaff,
                      },
                      "Interview requirement settings saved."
                    )
                  }
                  className="rounded-lg bg-brand-blue-600 px-3 py-1 text-white hover:bg-brand-blue-700"
                >
                  Save Settings
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                const res = await postApi(
                  { action: "send_due_reminders" },
                  "Reminder check completed."
                );
                if (res) {
                  setFeedback(
                    `Reminders processed: ${res.sent24h} (24h before), ${res.sentDay} (same day).`
                  );
                }
              }}
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Send Due 24h &amp; Same-Day Reminders
            </button>
          </div>
        </section>
      )}

      {/* Admin: Schedule or Reschedule Interview */}
      {isAdmin && (
        <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-green-900">
            {editingInterviewId
              ? "Reschedule Interview"
              : "Schedule New Interview"}
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const [appType, appId] = selectedAppKey.split(":");
              if (!appType || !appId || !scheduledAt || !venueOrLink.trim()) {
                setFeedback("Select an applicant, date/time, and venue/link.");
                return;
              }
              const res = await postApi(
                {
                  action: editingInterviewId ? "reschedule" : "schedule",
                  interview_id: editingInterviewId ?? undefined,
                  application_type: appType,
                  application_id: appId,
                  scheduled_at: new Date(scheduledAt).toISOString(),
                  duration_minutes: Number(duration),
                  venue_or_link: venueOrLink.trim(),
                  what_to_bring: whatToBring.trim(),
                  contact_info: contactInfo.trim(),
                  panel_staff_ids: panelIds,
                  locale: emailLocale,
                },
                editingInterviewId
                  ? "Interview rescheduled and email sent."
                  : "Interview scheduled and email sent!"
              );
              if (res) {
                setEditingInterviewId(null);
                setScheduledAt("");
                setVenueOrLink("");
                setPanelIds([]);
              }
            }}
            className="mt-4 space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={selectedAppKey}
                disabled={Boolean(editingInterviewId)}
                onChange={(e) => setSelectedAppKey(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
              >
                {applications.map((a) => (
                  <option key={`${a.type}:${a.id}`} value={`${a.type}:${a.id}`}>
                    [{a.type.toUpperCase()}] {a.label} ({a.status})
                  </option>
                ))}
              </select>
              <select
                value={emailLocale}
                onChange={(e) =>
                  setEmailLocale(e.target.value as "en" | "ha" | "ar")
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="en">Email Language: English</option>
                <option value="ha">Email Language: Hausa</option>
                <option value="ar">Email Language: Arabic</option>
              </select>
              <input
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="number"
                min={10}
                max={240}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="Duration (mins)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={venueOrLink}
                onChange={(e) => setVenueOrLink(e.target.value)}
                placeholder="Venue or Online Meeting Link *"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={whatToBring}
                onChange={(e) => setWhatToBring(e.target.value)}
                placeholder="What to bring"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
              />
              <input
                type="text"
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="Who to contact"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            {/* Multi-select Panel Staff */}
            {staffList.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="mb-2 text-xs font-bold text-slate-700">
                  Assign Interview Panel Staff ({panelIds.length} selected)
                </p>
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {staffList.map((st) => {
                    const checked = panelIds.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] ${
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
                              setPanelIds((prev) => [...prev, st.id]);
                            } else {
                              setPanelIds((prev) =>
                                prev.filter((id) => id !== st.id)
                              );
                            }
                          }}
                        />
                        {st.full_name} ({st.role})
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-xl bg-brand-green-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-green-700"
              >
                {editingInterviewId
                  ? "Save Reschedule & Email"
                  : "Schedule & Email Applicant"}
              </button>
              {editingInterviewId && (
                <button
                  type="button"
                  onClick={() => setEditingInterviewId(null)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      {/* List & Calendar View with Search & Filters */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Scheduled Interviews ({filtered.length})
          </h2>
          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                viewMode === "list"
                  ? "bg-brand-blue-600 text-white"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              List View
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                viewMode === "calendar"
                  ? "bg-brand-blue-600 text-white"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              Calendar View
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search applicant..."
            className="rounded-lg border border-slate-300 px-3 py-1.5"
          />
          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as "all" | "student" | "staff")
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="all">All Types</option>
            <option value="student">Student Admissions</option>
            <option value="staff">Staff Vacancies</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="reschedule_requested">Reschedule Requested</option>
            <option value="completed">Completed</option>
          </select>
          <select
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="all">All Outcomes</option>
            <option value="none">No Outcome Yet</option>
            <option value="recommended">Recommended</option>
            <option value="needs_followup">Needs Follow-up</option>
            <option value="not_recommended">Not Recommended</option>
          </select>
          {(search ||
            typeFilter !== "all" ||
            statusFilter !== "all" ||
            outcomeFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setTypeFilter("all");
                setStatusFilter("all");
                setOutcomeFilter("all");
              }}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-50"
            >
              Clear filters
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No interviews match the selected filters.
          </p>
        ) : viewMode === "calendar" ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Object.entries(groupedByDate).map(([dateLabel, items]) => (
              <div
                key={dateLabel}
                className="rounded-xl border border-brand-blue-100 bg-brand-blue-50/30 p-4"
              >
                <p className="border-b border-brand-blue-100 pb-1.5 text-xs font-bold text-brand-blue-900">
                  {dateLabel}
                </p>
                <ul className="mt-2 space-y-2 text-xs">
                  {items.map((iv) => (
                    <li
                      key={iv.id}
                      className="rounded-lg border border-slate-200 bg-white p-2.5"
                    >
                      <p className="font-bold text-slate-900">
                        {new Date(iv.scheduled_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        — {iv.applicant_name}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {iv.venue_or_link} · {iv.status}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 text-xs">
            {filtered.map((iv) => (
              <li
                key={iv.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3"
              >
                <div className="space-y-1">
                  <p className="font-bold text-slate-900">
                    [{iv.application_type.toUpperCase()}] {iv.applicant_name}
                  </p>
                  <p className="text-slate-600">
                    {new Date(iv.scheduled_at).toLocaleString()} (
                    {iv.duration_minutes}m) · {iv.venue_or_link}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Response:{" "}
                    <strong className="uppercase">{iv.applicant_response}</strong>
                    {iv.reschedule_reason
                      ? ` (${iv.reschedule_reason})`
                      : ""}{" "}
                    · Outcome:{" "}
                    <strong className="uppercase text-brand-blue-900">
                      {iv.outcome ?? "Pending"}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setOutcomeTarget(iv);
                      setOutcomeVal(
                        (iv.outcome as
                          | "recommended"
                          | "not_recommended"
                          | "needs_followup") ?? "recommended"
                      );
                      setPrivateNotes(iv.private_notes ?? "");
                    }}
                    className="rounded-lg bg-brand-green-600 px-3 py-1 font-semibold text-white hover:bg-brand-green-700"
                  >
                    Record Outcome &amp; Notes
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingInterviewId(iv.id);
                        setSelectedAppKey(
                          `${iv.application_type}:${iv.application_id}`
                        );
                        setVenueOrLink(iv.venue_or_link);
                        setWhatToBring(iv.what_to_bring ?? "");
                        setContactInfo(iv.contact_info ?? "");
                        setPanelIds(iv.panel_staff_ids ?? []);
                      }}
                      className="rounded-lg border border-brand-blue-200 px-3 py-1 font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
                    >
                      Reschedule
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Private Outcome & Notes Modal/Drawer (Admin & Panel Only) */}
        {outcomeTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await postApi(
                {
                  action: "record_outcome",
                  interview_id: outcomeTarget.id,
                  outcome: outcomeVal,
                  private_notes: privateNotes,
                },
                `Outcome recorded for ${outcomeTarget.applicant_name}.`
              );
              if (res) setOutcomeTarget(null);
            }}
            className="mt-5 space-y-3 rounded-xl border border-brand-green-200 bg-brand-green-50/40 p-4 text-xs"
          >
            <h3 className="text-sm font-bold text-brand-green-900">
              Private Panel Outcome &amp; Notes — {outcomeTarget.applicant_name}
            </h3>
            <p className="text-[11px] text-slate-600">
              Visible ONLY to Admin and assigned panel members. Applicants and
              parents never see this.
            </p>
            <select
              value={outcomeVal}
              onChange={(e) =>
                setOutcomeVal(
                  e.target.value as
                    | "recommended"
                    | "not_recommended"
                    | "needs_followup"
                )
              }
              className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="recommended">Recommended</option>
              <option value="needs_followup">Needs Follow-up</option>
              <option value="not_recommended">Not Recommended</option>
            </select>
            <textarea
              rows={3}
              value={privateNotes}
              onChange={(e) => setPrivateNotes(e.target.value)}
              placeholder="Private panel notes..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-xl bg-brand-green-600 px-4 py-2 font-semibold text-white"
              >
                Save Outcome &amp; Mark Completed
              </button>
              <button
                type="button"
                onClick={() => setOutcomeTarget(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Admin: Editable Multilingual Email Templates (EN / HA / AR) */}
      {isAdmin && templates.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-brand-blue-900">
            Interview Email &amp; Reminder Templates (English, Hausa &amp; Arabic)
          </h2>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <select
              value={tplKey}
              onChange={(e) => {
                const k = e.target.value as TemplateRow["template_key"];
                setTplKey(k);
                const found = templates.find(
                  (t) => t.template_key === k && t.locale === tplLocale
                );
                setTplSubject(found?.subject ?? "");
                setTplBody(found?.body ?? "");
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
            >
              <option value="scheduled">Interview Scheduled</option>
              <option value="rescheduled">Interview Rescheduled</option>
              <option value="reminder_24h">24-Hour Reminder</option>
              <option value="reminder_day">Same-Day Reminder</option>
            </select>
            <select
              value={tplLocale}
              onChange={(e) => {
                const loc = e.target.value as TemplateRow["locale"];
                setTplLocale(loc);
                const found = templates.find(
                  (t) => t.template_key === tplKey && t.locale === loc
                );
                setTplSubject(found?.subject ?? "");
                setTplBody(found?.body ?? "");
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
            >
              <option value="en">English</option>
              <option value="ha">Hausa</option>
              <option value="ar">Arabic</option>
            </select>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              postApi(
                {
                  action: "save_template",
                  template_key: tplKey,
                  locale: tplLocale,
                  subject: tplSubject,
                  body: tplBody,
                },
                `Saved ${tplKey} (${tplLocale}) template.`
              );
            }}
            className="mt-3 space-y-2.5 text-xs"
          >
            <input
              type="text"
              required
              value={tplSubject}
              onChange={(e) => setTplSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
              placeholder="Email Subject"
            />
            <textarea
              rows={5}
              required
              value={tplBody}
              onChange={(e) => setTplBody(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-blue-600 px-4 py-2 font-semibold text-white"
            >
              Save Template
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
