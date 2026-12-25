import { PublicShell } from "@/components/PublicShell";
import { getPublishedEvents } from "@/lib/cms/queries";

export default async function EventsPage() {
  const events = await getPublishedEvents(30);

  return (
    <PublicShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-brand-blue-900">
            Events &amp; School Calendar
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Upcoming academic, Islamiyya, Tahfiz, and school community events.
          </p>
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            No upcoming events published yet.
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((ev) => (
              <article
                key={ev.id}
                className="rounded-2xl border border-brand-green-100 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900">
                    {ev.title}
                  </h2>
                  <span className="rounded-full bg-brand-green-100 px-3 py-1 text-xs font-semibold text-brand-green-800">
                    {ev.event_date}
                  </span>
                </div>
                {ev.location && (
                  <p className="mt-1 text-xs font-medium text-brand-blue-700">
                    Location: {ev.location}
                  </p>
                )}
                {ev.description && (
                  <p className="mt-2 text-sm text-slate-700">{ev.description}</p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
