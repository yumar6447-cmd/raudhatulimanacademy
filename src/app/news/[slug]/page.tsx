import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { getPublishedNewsBySlug } from "@/lib/cms/queries";

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getPublishedNewsBySlug(slug);
  if (!article) notFound();

  return (
    <PublicShell>
      <article className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
        <Link
          href="/news"
          className="text-xs font-semibold text-brand-blue-700 hover:underline"
        >
          ← Back to News
        </Link>
        <h1 className="mt-3 text-3xl font-bold text-brand-blue-900">
          {article.title}
        </h1>
        {article.published_at && (
          <p className="mt-1 text-xs text-slate-500">
            Published {new Date(article.published_at).toLocaleDateString()}
          </p>
        )}
        <div className="mt-6 whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {article.body}
        </div>
      </article>
    </PublicShell>
  );
}
