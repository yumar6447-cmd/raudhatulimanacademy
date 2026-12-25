import { PublicShell } from "@/components/PublicShell";
import { getPublishedFaqs } from "@/lib/cms/queries";

export default async function FaqPage() {
  const faqs = await getPublishedFaqs();

  return (
    <PublicShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-brand-blue-900">
            Frequently Asked Questions
          </h1>
        </div>

        <div className="space-y-3">
          {faqs.map((faq) => (
            <details
              key={faq.id}
              className="rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm"
            >
              <summary className="cursor-pointer font-semibold text-brand-blue-900">
                {faq.question}
              </summary>
              <p className="mt-3 text-sm text-slate-700">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
