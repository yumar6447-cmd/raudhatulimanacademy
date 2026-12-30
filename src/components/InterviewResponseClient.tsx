"use client";

import { useState } from "react";

export function InterviewResponseClient({
  token,
  initialResponse,
}: {
  token: string;
  initialResponse: string;
}) {
  const [response, setResponse] = useState(initialResponse);
  const [reason, setReason] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function submit(decision: "confirmed" | "reschedule_requested") {
    setFeedback(null);
    if (decision === "reschedule_requested" && !reason.trim()) {
      setFeedback("Please enter a reason for requesting a new time.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/interviews/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          decision,
          reason: reason.trim() || undefined,
          requested_new_time: preferredTime.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Could not submit response.");
        return;
      }
      setResponse(decision);
      setFeedback(
        decision === "confirmed"
          ? "Attendance confirmed! We look forward to seeing you."
          : "Reschedule request sent to the school Admin."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
      <p className="text-xs font-semibold text-slate-600">
        Current Response:{" "}
        <span className="rounded-full bg-brand-blue-50 px-2.5 py-0.5 uppercase text-brand-blue-900">
          {response.replace("_", " ")}
        </span>
      </p>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-brand-green-200 bg-brand-green-50 px-4 py-2.5 text-xs font-medium text-brand-green-900"
        >
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => submit("confirmed")}
          className="rounded-xl bg-brand-green-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-green-700 disabled:opacity-50"
        >
          Confirm Attendance
        </button>
      </div>

      <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
        <p className="text-xs font-bold text-amber-900">
          Need a Different Time? Request Reschedule
        </p>
        <input
          type="text"
          value={preferredTime}
          onChange={(e) => setPreferredTime(e.target.value)}
          placeholder="Preferred date & time (optional)"
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
        />
        <textarea
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for requesting a new time *"
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => submit("reschedule_requested")}
          className="rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
        >
          Request New Time
        </button>
      </div>
    </div>
  );
}
