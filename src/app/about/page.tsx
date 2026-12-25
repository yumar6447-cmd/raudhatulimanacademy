import { PublicShell } from "@/components/PublicShell";
import { getPublishedPage } from "@/lib/cms/queries";

export default async function AboutPage() {
  const page = await getPublishedPage("about");

  return (
    <PublicShell>
      <article className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-3xl font-bold text-brand-blue-900">
          {page?.title ?? "About Raudhatul Iman Academy"}
        </h1>

        {page?.body ? (
          <div className="mt-6 whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {page.body}
          </div>
        ) : (
          <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-700">
            <section>
              <h2 className="text-lg font-bold text-brand-green-800">History</h2>
              <p className="mt-2">
                [PLACEHOLDER: School history will be managed by Admin in the Control Centre.]
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-brand-green-800">Vision</h2>
              <p className="mt-2">
                [PLACEHOLDER: School vision statement.]
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-brand-green-800">Mission</h2>
              <p className="mt-2">
                [PLACEHOLDER: School mission statement.]
              </p>
            </section>
          </div>
        )}
      </article>
    </PublicShell>
  );
}
