"use client";

import { useState } from "react";

export function VacancyApplyForm({
  vacancies,
}: {
  vacancies: Array<{ id: string; title: string; department: string }>;
}) {
  const [vacancyId, setVacancyId] = useState(vacancies[0]?.id ?? "");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [coverNote, setCoverNote] = useState("");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cvFile) return;
    setSubmitting(true);
    setFeedback(null);

    const formData = new FormData();
    formData.append("vacancy_id", vacancyId);
    formData.append("applicant_name", name);
    formData.append("email", email);
    formData.append("phone", phone);
    formData.append("cover_note", coverNote);
    formData.append("cv", cvFile);

    try {
      const res = await fetch("/api/vacancies/apply", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: data.error ?? "Submission failed." });
      } else {
        setFeedback({
          ok: true,
          text: "Your application and CV have been submitted. Admin will review and contact shortlisted candidates.",
        });
        setName("");
        setEmail("");
        setPhone("");
        setCoverNote("");
        setCvFile(null);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.ok
              ? "border-brand-green-200 bg-brand-green-50 text-brand-green-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-slate-700">
          Position
        </label>
        <select
          value={vacancyId}
          onChange={(e) => setVacancyId(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        >
          {vacancies.map((v) => (
            <option key={v.id} value={v.id}>
              {v.title} ({v.department})
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full Name *"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email Address *"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <input
        type="tel"
        required
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="Phone Number *"
        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
      />

      <div>
        <label className="block text-xs font-semibold text-slate-700">
          Upload CV (PDF, DOC, or DOCX — max 5 MB) *
        </label>
        <input
          type="file"
          required
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => setCvFile(e.target.files?.[0] ?? null)}
          className="mt-1 block w-full text-xs text-slate-700"
        />
      </div>

      <textarea
        rows={3}
        value={coverNote}
        onChange={(e) => setCoverNote(e.target.value)}
        placeholder="Cover note (optional)"
        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
      />

      <button
        type="submit"
        disabled={submitting}
        className="rounded-xl bg-brand-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-700 disabled:opacity-60"
      >
        {submitting ? "Submitting..." : "Submit Application"}
      </button>
    </form>
  );
}
