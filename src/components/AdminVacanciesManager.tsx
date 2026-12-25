"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ApplicationRow {
  id: string;
  applicant_name: string;
  email: string;
  phone: string;
  status: string;
  vacancyTitle: string;
}

export function AdminVacanciesManager({
  applications,
}: {
  applications: ApplicationRow[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function postVacancy(body: Record<string, unknown>, msg: string) {
    setFeedback(null);
    const res = await fetch("/api/admin/vacancies", {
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

      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Publish Staff Vacancy
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            postVacancy(
              {
                action: "create_vacancy",
                title,
                department,
                description,
                deadline,
              },
              "Vacancy published."
            );
            setTitle("");
            setDepartment("");
            setDescription("");
            setDeadline("");
          }}
          className="mt-4 space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Job Title"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Section / Department"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Role description & requirements"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Publish Vacancy
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Vacancy Applicants
        </h2>
        {applications.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">No applications yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 text-xs">
            {applications.map((app) => (
              <li
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {app.applicant_name} — {app.vacancyTitle}
                  </p>
                  <p className="text-slate-600">
                    {app.email} · {app.phone} · Status:{" "}
                    <strong className="uppercase">{app.status}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    ["shortlisted", "interview", "hired", "rejected"] as const
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        postVacancy(
                          {
                            action: "update_application_status",
                            application_id: app.id,
                            status: st,
                          },
                          `Applicant marked ${st}.`
                        )
                      }
                      className="rounded border border-slate-200 px-2.5 py-1 capitalize hover:bg-brand-blue-50"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
