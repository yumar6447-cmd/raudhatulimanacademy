import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function FinanceChartsPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin", "bursar"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [{ data: invoices }, { data: payments }] = await Promise.all([
    supabase.from("invoices").select("total_kobo, paid_kobo, status"),
    supabase.from("payments").select("amount_kobo, method, status"),
  ]);

  const totalBilled = (invoices ?? []).reduce(
    (s, i) => s + Number(i.total_kobo ?? 0),
    0
  );
  const totalCollected = (invoices ?? []).reduce(
    (s, i) => s + Number(i.paid_kobo ?? 0),
    0
  );
  const totalOutstanding = Math.max(0, totalBilled - totalCollected);
  const collectionPct =
    totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

  const byMethod = new Map<string, number>();
  for (const p of payments ?? []) {
    if (p.status !== "verified") continue;
    byMethod.set(
      p.method,
      (byMethod.get(p.method) ?? 0) + Number(p.amount_kobo ?? 0)
    );
  }
  const methodEntries = Array.from(byMethod.entries());
  const maxMethod = Math.max(1, ...methodEntries.map(([, v]) => v));

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-brand-blue-900">
              Finance Analytics (Admin &amp; Bursar Only)
            </h1>
            <p className="text-sm text-slate-600">
              Live collection overview and payment method breakdown. Parents see
              only their own family fees.
            </p>
          </div>
          <Link
            href="/portal/admin/fees"
            className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
          >
            ← Back to Fees Workspace
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm">
            <p className="text-xs text-slate-500">Total Billed</p>
            <p className="mt-1 text-xl font-extrabold text-brand-blue-900">
              ₦{(totalBilled / 100).toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-brand-green-100 bg-white p-5 shadow-sm">
            <p className="text-xs text-slate-500">Total Collected</p>
            <p className="mt-1 text-xl font-extrabold text-brand-green-700">
              ₦{(totalCollected / 100).toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
            <p className="text-xs text-slate-500">Outstanding</p>
            <p className="mt-1 text-xl font-extrabold text-amber-700">
              ₦{(totalOutstanding / 100).toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm">
            <p className="text-xs text-slate-500">Collection Rate</p>
            <p className="mt-1 text-xl font-extrabold text-brand-blue-900">
              {collectionPct}%
            </p>
          </div>
        </div>

        {/* Fast Zero-JS Progress Chart */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-brand-blue-900">
            Collected vs Outstanding
          </h2>
          <div className="mt-4 h-6 w-full overflow-hidden rounded-full bg-amber-100">
            <div
              className="h-full bg-brand-green-600 transition-all"
              style={{ width: `${collectionPct}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-xs font-semibold text-slate-600">
            <span className="text-brand-green-700">
              Collected: {collectionPct}%
            </span>
            <span className="text-amber-700">
              Outstanding: {100 - collectionPct}%
            </span>
          </div>
        </section>

        {/* Payment Methods Bar Chart */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-brand-blue-900">
            Verified Collections by Payment Method
          </h2>
          {methodEntries.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No verified payments recorded yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {methodEntries.map(([method, amountKobo]) => {
                const pct = Math.max(4, Math.round((amountKobo / maxMethod) * 100));
                return (
                  <div key={method}>
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="uppercase text-slate-700">{method}</span>
                      <span className="font-mono text-brand-blue-900">
                        ₦{(amountKobo / 100).toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-1 h-4 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-brand-blue-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
