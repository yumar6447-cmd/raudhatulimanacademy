import Link from "next/link";
import { PublicShell } from "@/components/PublicShell";
import { getPublishedNews } from "@/lib/cms/queries";

export default async function NewsPage() {
  const news = await getPublishedNews(30);

  return (
    <PublicShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-brand-blue-900">School News</h1>
          <p className="mt-2 text-sm text-slate-600">
            Announcements, updates, and highlights from Raudhatul Iman Academy.
          </p>
        </div>

        {news.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            No news articles have been published yet.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {news.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm"
              >
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {item.title}
                  </h2>
                  {item.summary && (
                    <p className="mt-2 text-sm text-slate-600">{item.summary}</p>
                  )}
                </div>
                <Link
                  href={`/news/${item.slug}`}
                  className="mt-4 inline-block text-sm font-semibold text-brand-blue-700 hover:underline"
                >
                  Read more →
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
