import Link from "next/link";
import {
  Award,
  BookOpen,
  Calendar,
  GraduationCap,
  Newspaper,
  ShieldCheck,
  User,
} from "lucide-react";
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
  const [{ dict }, settings, banners, news, events, leadership] =
    await Promise.all([
      getServerI18n(),
      getSchoolSettings(),
      getPublishedBanners(),
      getPublishedNews(3),
      getPublishedEvents(3),
      getPublishedLeadership(),
    ]);

  const hero = banners[0];
  const spotlightLeaders = leadership.slice(0, 2);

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
      {/* Institutional Dark-Green Hero Banner + 2x2 Highlight Grid (matching reference) */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-green-900 via-brand-green-800 to-brand-blue-900 p-6 text-white shadow-lg sm:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-block rounded-full border border-amber-300/40 bg-amber-400/15 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200">
              {settings.school_name}
            </span>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              {hero?.title ?? "Celebrating Excellence, Faith & Knowledge"}
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-brand-green-100 sm:text-base">
              {hero?.subtitle ??
                "Integrated Western Education, Islamiyya, Tahfiz, and Entrepreneurship training for disciplined, confident, and God-fearing learners."}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={hero?.cta_href ?? "/admissions"}
                className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-brand-green-900 shadow-sm transition hover:bg-brand-green-50"
              >
                {hero?.cta_label ?? "Student Registration"}
              </Link>
              <Link
                href="/entrepreneurship"
                className="rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Entrepreneurship
              </Link>
              <Link
                href="/contact"
                className="rounded-xl border border-white/25 px-5 py-2.5 text-sm font-semibold text-brand-green-100 transition hover:bg-white/10"
              >
                Contact Us
              </Link>
            </div>
          </div>

          {/* 2x2 Right Spotlight Grid */}
          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            {spotlightLeaders.map((leader) => (
              <div
                key={leader.id}
                className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm"
              >
                <div className="flex h-20 w-full items-center justify-center overflow-hidden rounded-xl bg-white/90">
                  {leader.photo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={leader.photo_url}
                      alt={leader.full_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User
                      className="h-8 w-8 text-brand-green-700"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <p className="mt-2.5 text-xs font-bold text-white">
                  {leader.rank_title}
                </p>
                <p className="truncate text-[11px] text-brand-green-100">
                  {leader.full_name}
                </p>
              </div>
            ))}

            <Link
              href="/sections/western"
              className="rounded-2xl border border-white/15 bg-white/10 p-4 transition hover:bg-white/15"
            >
              <p className="text-2xl font-extrabold text-white">3 Sections</p>
              <p className="mt-1 text-xs text-brand-green-100">
                Western · Islamiyya · Tahfiz
              </p>
            </Link>

            <Link
              href="/entrepreneurship"
              className="rounded-2xl border border-white/15 bg-white/10 p-4 transition hover:bg-white/15"
            >
              <p className="text-2xl font-extrabold text-white">Skills Hub</p>
              <p className="mt-1 text-xs text-brand-green-100">
                Shop Maker · Tailor &amp; More
              </p>
            </Link>
          </div>
        </div>
      </section>

      {/* Vision, Mission & Core Values (3-Column Card Grid matching Reference Image 1) */}
      <section className="mt-8 grid gap-5 md:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-brand-blue-900">
            Vision
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            To raise morally upright, academically sound, and self-reliant
            students grounded in both Islamic values and modern knowledge.
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-brand-green-800">
            Mission
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            To deliver quality Western Education, Islamiyya, Qur&apos;anic
            memorisation (Tahfiz), and practical entrepreneurship skills in a
            safe, disciplined, and supportive environment.
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-brand-blue-900">
            Core Values
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            Taqwa (God-consciousness) · Academic Excellence · Integrity &amp;
            Discipline · Respect &amp; Service · Practical Self-Reliance.
          </p>
        </article>
      </section>

      {/* Academic Sections */}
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

      {/* School Leadership & Ranks Portfolio */}
      <section className="mt-10 rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-brand-green-900">
              <Award
                className="h-5 w-5 text-brand-green-600"
                aria-hidden="true"
              />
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

      {/* Latest News & Upcoming Events */}
      <section className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-brand-blue-900">
              <Newspaper className="h-5 w-5 text-brand-blue-600" />
              Latest News
            </h2>
            <Link
              href="/news"
              className="text-xs font-semibold text-brand-blue-700 hover:underline"
            >
              View all
            </Link>
          </div>
          {news.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              No news articles published yet. Admin can publish news from the
              Control Centre.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {news.map((item) => (
                <li
                  key={item.id}
                  className="border-b border-slate-100 pb-3 last:border-0 last:pb-0"
                >
                  <Link
                    href={`/news/${item.slug}`}
                    className="font-semibold text-slate-900 hover:text-brand-blue-700"
                  >
                    {item.title}
                  </Link>
                  {item.summary && (
                    <p className="mt-1 text-xs text-slate-600">
                      {item.summary}
                    </p>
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
            <Link
              href="/events"
              className="text-xs font-semibold text-brand-green-700 hover:underline"
            >
              View calendar
            </Link>
          </div>
          {events.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              No upcoming events scheduled yet. Admin can add events from the
              Control Centre.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {events.map((ev) => (
                <li
                  key={ev.id}
                  className="border-b border-slate-100 pb-3 last:border-0 last:pb-0"
                >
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
