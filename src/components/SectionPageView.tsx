import Link from "next/link";
import { PublicShell } from "@/components/PublicShell";
import { getPublishedPage } from "@/lib/cms/queries";

export async function SectionPageView({
  slug,
  defaultTitle,
  defaultSummary,
  highlights,
}: {
  slug: string;
  defaultTitle: string;
  defaultSummary: string;
  highlights: string[];
}) {
  const cmsPage = await getPublishedPage(slug);

  return (
    <PublicShell>
      <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-3xl font-bold text-brand-blue-900">
          {cmsPage?.title ?? defaultTitle}
        </h1>
        <p className="mt-3 text-base text-slate-700">
          {cmsPage?.body ?? defaultSummary}
        </p>

        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {highlights.map((item) => (
            <li
              key={item}
              className="rounded-xl border border-brand-green-100 bg-brand-green-50/50 px-4 py-3 text-sm font-medium text-brand-green-900"
            >
              {item}
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/admissions"
            className="rounded-xl bg-brand-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-blue-700"
          >
            Apply for Admission
          </Link>
          <Link
            href="/contact"
            className="rounded-xl border border-brand-blue-200 px-5 py-2.5 text-sm font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
          >
            Ask a Question
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
