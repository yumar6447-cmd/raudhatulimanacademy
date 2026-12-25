import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { getPublishedPage } from "@/lib/cms/queries";

export default async function CustomCmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await getPublishedPage(slug);
  if (!page) notFound();

  return (
    <PublicShell>
      <article className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-3xl font-bold text-brand-blue-900">{page.title}</h1>
        <div className="mt-6 whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {page.body}
        </div>
      </article>
    </PublicShell>
  );
}
