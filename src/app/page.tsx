import Link from "next/link";
import { Award, BookOpen, Calendar, GraduationCap, Newspaper, ShieldCheck, User } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { getServerI18n } from "@/lib/i18n/server";
import { getSchoolSettings } from "@/lib/supabase/server";
import {
  getPublishedBanners,
  getPublishedEvents,
  getPublishedNews,
} from "@/lib/cms/queries";
import { getPublishedLeadership } from "@/lib/portal/config";

export default async function HomePage() {
  const [{ dict }, settings, banners, news, events, leadership] = await Promise.all([
    getServerI18n(),
    getSchoolSettings(),
    getPublishedBanners(),
    getPublishedNews(3),
    getPublishedEvents(3),
    getPublishedLeadership(),
  ]);

  const hero = banners[0];

  const sections = [
    {
      title: dict.sections.western,
      description: dict.sections.westernDesc,
      href: "/sections/western",
      icon: GraduationCap,
      accent: "border-brand-blue-200 bg-brand-blue-50/60",
      iconColor: "text-brand-blue-700",
    },
    {
      title: dict.sections.islamiyya,
      description: dict.sections.islamiyyaDesc,
      href: "/sections/islamiyya",
      icon: BookOpen,
      accent: "border-brand-green-200 bg-brand-green-50/60",
      iconColor: "text-brand-green-700",
    },
    {
      title: dict.sections.tahfiz,
      description: dict.sections.tahfizDesc,
      href: "/sections/tahfiz",
      icon: ShieldCheck,
      accent: "border-brand-blue-200 bg-white",
      iconColor: "text-brand-blue-700",
    },
  ];

  return (
    <PublicShell>
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-10">
        <h1 className="text-3xl font-bold tracking-tight text-brand-blue-900 sm:text-4xl">
          {hero?.title ?? settings.school_name}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-slate-700 sm:text-lg">
          {hero?.subtitle ?? dict.app.tagline}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={hero?.cta_href ?? "/admissions"}
            className="rounded-xl bg-brand-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-blue-700"
          >
            {hero?.cta_label ?? dict.nav.admissions}
          </Link>
          <Link
            href="/entrepreneurship"
            className="rounded-xl border border-brand-green-300 bg-brand-green-50 px-5 py-2.5 text-sm font-semibold text-brand-green-800 hover:bg-brand-green-100"
          >
            Entrepreneurship
          </Link>
          <Link
            href="/contact"
            className="rounded-xl border border-brand-blue-200 bg-white px-5 py-2.5 text-sm font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
          >
            Contact Us
          </Link>
        </div>
      </section>

      <section className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((sec) => {
          const Icon = sec.icon;
          return (
            <Link
              key={sec.href}
              href={sec.href}
              className={`rounded-2xl border p-6 shadow-sm transition hover:shadow-md ${sec.accent}`}
            >
              <Icon className={`h-8 w-8 ${sec.iconColor}`} aria-hidden="true" />
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                {sec.title}
              </h2>
              <p className="mt-2 text-sm text-slate-700">{sec.description}</p>
            </Link>
          );
        })}
      </section>

      <section className="mt-10 rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-brand-green-900">
              <Award className="h-5 w-5 text-brand-green-600" aria-hidden="true" />
              School Leadership &amp; Ranks Portfolio
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Meet the Head Mistress, Bursar, Examination Officer, and key
              academic &amp; administrative officers of {settings.school_name}.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {leadership.map((leader) => (
            <article
              key={leader.id}
              className="flex flex-col items-center rounded-2xl border border-brand-blue-100 bg-brand-blue-50/30 p-5 text-center transition hover:border-brand-green-300 hover:bg-white hover:shadow-sm"
            >
              <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-brand-green-200 bg-white shadow-sm">
                {leader.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={leader.photo_url}
                    alt={leader.full_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User
                    className="h-9 w-9 text-brand-green-600"
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className="mt-3 rounded-full bg-brand-green-100 px-3 py-0.5 text-[11px] font-bold uppercase text-brand-green-800">
                {leader.rank_title}
              </span>
              <h3 className="mt-2 text-sm font-bold text-slate-900">
                {leader.full_name}
              </h3>
              {leader.department && (
                <p className="text-[11px] font-medium text-brand-blue-700">
                  {leader.department}
                </p>
              )}
              {leader.bio && (
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {leader.bio}
                </p>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-brand-blue-900">
              <Newspaper className="h-5 w-5 text-brand-blue-600" />
              Latest News
            </h2>
            <Link href="/news" className="text-xs font-semibold text-brand-blue-700 hover:underline">
              View all
            </Link>
          </div>
          {news.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              No news articles published yet. Admin can publish news from the Control Centre.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {news.map((item) => (
                <li key={item.id} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                  <Link href={`/news/${item.slug}`} className="font-semibold text-slate-900 hover:text-brand-blue-700">
                    {item.title}
                  </Link>
                  {item.summary && (
                    <p className="mt-1 text-xs text-slate-600">{item.summary}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-brand-green-900">
              <Calendar className="h-5 w-5 text-brand-green-600" />
              Upcoming Events
            </h2>
            <Link href="/events" className="text-xs font-semibold text-brand-green-700 hover:underline">
              View calendar
            </Link>
          </div>
          {events.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              No upcoming events scheduled yet. Admin can add events from the Control Centre.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {events.map((ev) => (
                <li key={ev.id} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                  <p className="font-semibold text-slate-900">{ev.title}</p>
                  <p className="text-xs text-brand-green-700">
                    {ev.event_date} {ev.location ? `· ${ev.location}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
