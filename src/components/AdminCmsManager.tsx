"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ContactSettings {
  school_name: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
}

interface CmsRow {
  id: string;
  title?: string;
  question?: string;
  slug?: string;
  event_date?: string;
  is_published: boolean;
}

export function AdminCmsManager({
  settings,
  news,
  events,
  faqs,
}: {
  settings: ContactSettings;
  news: CmsRow[];
  events: CmsRow[];
  faqs: CmsRow[];
}) {
  const router = useRouter();
  const [contact, setContact] = useState(settings);
  const [newsTitle, setNewsTitle] = useState("");
  const [newsBody, setNewsBody] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function callCms(body: Record<string, unknown>, successText: string) {
    setFeedback(null);
    const res = await fetch("/api/admin/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Action failed.");
      return;
    }
    setFeedback(successText);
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

      {/* Contact & School Identity */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          School Contact Details
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            callCms(
              { action: "update_contact", payload: contact },
              "Contact details updated."
            );
          }}
          className="mt-4 grid gap-4 sm:grid-cols-2"
        >
          <input
            type="text"
            value={contact.school_name}
            onChange={(e) =>
              setContact({ ...contact, school_name: e.target.value })
            }
            placeholder="School Name"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="email"
            value={contact.email}
            onChange={(e) => setContact({ ...contact, email: e.target.value })}
            placeholder="Email"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={contact.phone}
            onChange={(e) => setContact({ ...contact, phone: e.target.value })}
            placeholder="Phone"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={contact.whatsapp}
            onChange={(e) =>
              setContact({ ...contact, whatsapp: e.target.value })
            }
            placeholder="WhatsApp"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={contact.address}
            onChange={(e) =>
              setContact({ ...contact, address: e.target.value })
            }
            placeholder="Address"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <button
            type="submit"
            className="w-fit rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-blue-700"
          >
            Save Contact Details
          </button>
        </form>
      </section>

      {/* News Publisher */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">Publish News</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const slug =
              newsTitle
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/(^-|-$)/g, "") +
              "-" +
              Date.now().toString().slice(-4);
            callCms(
              {
                action: "create",
                table: "cms_news",
                payload: {
                  title: newsTitle,
                  slug,
                  summary: newsBody.slice(0, 140),
                  body: newsBody,
                  is_published: true,
                  published_at: new Date().toISOString(),
                },
              },
              "News article published."
            );
            setNewsTitle("");
            setNewsBody("");
          }}
          className="mt-4 space-y-3"
        >
          <input
            type="text"
            required
            value={newsTitle}
            onChange={(e) => setNewsTitle(e.target.value)}
            placeholder="News title"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={3}
            value={newsBody}
            onChange={(e) => setNewsBody(e.target.value)}
            placeholder="Article body"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-brand-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-green-700"
          >
            Publish Article
          </button>
        </form>

        <ul className="mt-5 divide-y divide-slate-100 text-sm">
          {news.map((item) => (
            <li key={item.id} className="flex items-center justify-between py-2">
              <span>{item.title}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    callCms(
                      {
                        action: "toggle_publish",
                        table: "cms_news",
                        id: item.id,
                        is_published: !item.is_published,
                      },
                      "Visibility updated."
                    )
                  }
                  className="rounded-lg border px-2.5 py-1 text-xs"
                >
                  {item.is_published ? "Hide" : "Publish"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    callCms(
                      { action: "delete", table: "cms_news", id: item.id },
                      "Article removed."
                    )
                  }
                  className="rounded-lg border border-red-200 px-2.5 py-1 text-xs text-red-700"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Events & FAQ Quick Add */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">Events</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              callCms(
                {
                  action: "create",
                  table: "cms_events",
                  payload: {
                    title: eventTitle,
                    event_date: eventDate,
                    is_published: true,
                  },
                },
                "Event added."
              );
              setEventTitle("");
              setEventDate("");
            }}
            className="mt-4 space-y-3"
          >
            <input
              type="text"
              required
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="Event title"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Add Event
            </button>
          </form>
          <ul className="mt-4 divide-y divide-slate-100 text-xs">
            {events.map((ev) => (
              <li key={ev.id} className="flex items-center justify-between py-2">
                <span>
                  {ev.title} ({ev.event_date})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    callCms(
                      { action: "delete", table: "cms_events", id: ev.id },
                      "Event removed."
                    )
                  }
                  className="text-red-700 hover:underline"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">FAQs</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              callCms(
                {
                  action: "create",
                  table: "cms_faqs",
                  payload: {
                    question: faqQuestion,
                    answer: faqAnswer,
                    is_published: true,
                  },
                },
                "FAQ added."
              );
              setFaqQuestion("");
              setFaqAnswer("");
            }}
            className="mt-4 space-y-3"
          >
            <input
              type="text"
              required
              value={faqQuestion}
              onChange={(e) => setFaqQuestion(e.target.value)}
              placeholder="Question"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              value={faqAnswer}
              onChange={(e) => setFaqAnswer(e.target.value)}
              placeholder="Answer"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-green-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Add FAQ
            </button>
          </form>
          <ul className="mt-4 divide-y divide-slate-100 text-xs">
            {faqs.map((f) => (
              <li key={f.id} className="flex items-center justify-between py-2">
                <span className="truncate pr-2">{f.question}</span>
                <button
                  type="button"
                  onClick={() =>
                    callCms(
                      { action: "delete", table: "cms_faqs", id: f.id },
                      "FAQ removed."
                    )
                  }
                  className="text-red-700 hover:underline"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
