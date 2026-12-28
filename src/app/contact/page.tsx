import { PublicShell } from "@/components/PublicShell";
import { ContactForm } from "@/components/ContactForm";
import { SchoolBankDetailsCard } from "@/components/SchoolBankDetailsCard";
import { getSchoolSettings } from "@/lib/supabase/server";

export default async function ContactPage() {
  const settings = await getSchoolSettings();
  const whatsappDigits = settings.whatsapp.replace(/[^\d]/g, "");

  return (
    <PublicShell>
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
            <h1 className="text-2xl font-bold text-brand-blue-900">
              Contact Us
            </h1>
            <dl className="mt-4 space-y-3 text-sm text-slate-700">
              <div>
                <dt className="font-semibold text-slate-900">Address</dt>
                <dd>{settings.address}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900">Phone</dt>
                <dd>{settings.phone}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900">Email</dt>
                <dd>{settings.email}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900">WhatsApp</dt>
                <dd>
                  {whatsappDigits.length >= 7 ? (
                    <a
                      href={`https://wa.me/${whatsappDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-brand-green-700 hover:underline"
                    >
                      Chat on WhatsApp ({settings.whatsapp})
                    </a>
                  ) : (
                    <span>{settings.whatsapp}</span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <SchoolBankDetailsCard compact />

          <div className="rounded-2xl border border-brand-blue-100 bg-brand-blue-50/50 p-6 text-xs text-slate-600">
            [PLACEHOLDER: Embedded school map will appear once the school address
            coordinates are configured in Admin Control Centre.]
          </div>
        </div>

        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm lg:col-span-3">
          <h2 className="text-xl font-bold text-brand-blue-900">
            Send a Message
          </h2>
          <p className="mt-1 mb-5 text-sm text-slate-600">
            Have a question about admissions, fees, or our sections? Write to us
            below.
          </p>
          <ContactForm />
        </div>
      </div>
    </PublicShell>
  );
}
