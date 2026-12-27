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

interface CmsPageRow {
  id: string;
  slug: string;
  title: string;
  body: string;
  is_published: boolean;
}

interface CmsMediaRow {
  id: string;
  title: string;
  media_type: string;
  url: string;
  contains_pupil: boolean;
  has_parent_consent: boolean;
  is_published: boolean;
}

export function AdminCmsManager({
  settings,
  pages,
  media,
  news,
  events,
  faqs,
}: {
  settings: ContactSettings;
  pages: CmsPageRow[];
  media: CmsMediaRow[];
  news: CmsRow[];
  events: CmsRow[];
  faqs: CmsRow[];
}) {
  const router = useRouter();
  const [contact, setContact] = useState(settings);
  const [pageSlug, setPageSlug] = useState("about");
  const [pageTitle, setPageTitle] = useState(
    pages.find((p) => p.slug === "about")?.title ?? ""
  );
  const [pageBody, setPageBody] = useState(
    pages.find((p) => p.slug === "about")?.body ?? ""
  );
  const [mediaTitle, setMediaTitle] = useState("");
  const [mediaType, setMediaType] = useState<"photo" | "video">("photo");
  const [mediaUrl, setMediaUrl] = useState("");
  const [hasConsent, setHasConsent] = useState(true);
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

      {/* Public Pages Editor (About, Western, Islamiyya, Tahfiz, Custom Pages) */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Public Pages Editor (About, Western, Islamiyya, Tahfiz &amp; Custom)
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            callCms(
              {
                action: "upsert_page",
                payload: {
                  slug: pageSlug,
                  title: pageTitle,
                  body: pageBody,
                  is_published: true,
                },
              },
              `Page "${pageSlug}" saved.`
            );
          }}
          className="mt-4 space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={pageSlug}
              onChange={(e) => {
                const nextSlug = e.target.value;
                setPageSlug(nextSlug);
                const found = pages.find((p) => p.slug === nextSlug);
                setPageTitle(found?.title ?? "");
                setPageBody(found?.body ?? "");
              }}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="about">About Page (/about)</option>
              <option value="section-western">Western Section (/sections/western)</option>
              <option value="section-islamiyya">Islamiyya Section (/sections/islamiyya)</option>
              <option value="section-tahfiz">Tahfiz Section (/sections/tahfiz)</option>
              {pages
                .filter(
                  (p) =>
                    ![
                      "about",
                      "section-western",
                      "section-islamiyya",
                      "section-tahfiz",
                    ].includes(p.slug)
                )
                .map((p) => (
                  <option key={p.id} value={p.slug}>
                    Custom: /p/{p.slug}
                  </option>
                ))}
            </select>
            <input
              type="text"
              required
              value={pageTitle}
              onChange={(e) => setPageTitle(e.target.value)}
              placeholder="Page Title"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <textarea
            required
            rows={4}
            value={pageBody}
            onChange={(e) => setPageBody(e.target.value)}
            placeholder="Page content..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Save Public Page
          </button>
        </form>
      </section>

      {/* Media Gallery Manager */}
      <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-green-900">
          Media Gallery (/gallery)
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            callCms(
              {
                action: "create",
                table: "cms_media",
                payload: {
                  title: mediaTitle,
                  media_type: mediaType,
                  url: mediaUrl,
                  contains_pupil: true,
                  has_parent_consent: hasConsent,
                  is_published: true,
                },
              },
              "Media item added."
            );
            setMediaTitle("");
            setMediaUrl("");
          }}
          className="mt-4 grid gap-3 sm:grid-cols-3"
        >
          <input
            type="text"
            required
            value={mediaTitle}
            onChange={(e) => setMediaTitle(e.target.value)}
            placeholder="Media Title"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value as "photo" | "video")}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="photo">Photo</option>
            <option value="video">Video</option>
          </select>
          <input
            type="url"
            required
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            placeholder="Image/Video URL"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <label className="inline-flex items-center gap-2 text-xs sm:col-span-2">
            <input
              type="checkbox"
              checked={hasConsent}
              onChange={(e) => setHasConsent(e.target.checked)}
            />
            Parental consent verified for pupil photos
          </label>
          <button
            type="submit"
            className="w-fit rounded-xl bg-brand-green-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Add to Gallery
          </button>
        </form>
        <ul className="mt-4 divide-y divide-slate-100 text-xs">
          {media.map((m) => (
            <li key={m.id} className="flex items-center justify-between py-2">
              <span>
                [{m.media_type}] {m.title}
              </span>
              <button
                type="button"
                onClick={() =>
                  callCms(
                    { action: "delete", table: "cms_media", id: m.id },
                    "Media removed."
                  )
                }
                className="text-red-700 hover:underline"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      </section>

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
