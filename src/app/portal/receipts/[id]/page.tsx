import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { SchoolLogo } from "@/components/SchoolLogo";
import { SchoolBankDetailsCard } from "@/components/SchoolBankDetailsCard";

export default async function ReceiptViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUserContext();
  if (!user) notFound();

  const { id } = await params;
  const supabase = await createClient();

  const [{ data: receipt }, settings] = await Promise.all([
    supabase
      .from("receipts")
      .select(
        "id, receipt_number, qr_verification_token, issued_at, payments(amount_kobo, method, provider_reference, status), invoices(invoice_number), students(full_name, admission_number)"
      )
      .eq("id", id)
      .single(),
    getSchoolSettings(),
  ]);

  if (!receipt) notFound();

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const verifyUrl = `${appUrl}/verify-receipt/${receipt.qr_verification_token}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 140, margin: 1 });

  const payment = receipt.payments as unknown as {
    amount_kobo: number;
    method: string;
    provider_reference: string;
    status: string;
  };
  const invoice = receipt.invoices as unknown as { invoice_number: string };
  const student = receipt.students as unknown as {
    full_name: string;
    admission_number: string;
  };

  return (
    <main className="min-h-screen bg-slate-100 p-6 print:bg-white print:p-0">
      <div className="mx-auto max-w-xl rounded-2xl border border-brand-blue-200 bg-white p-8 shadow-sm print:border-0 print:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <SchoolLogo
              logoUrl={settings.logo_url}
              schoolName={settings.school_name}
              size="md"
            />
            <div>
              <h1 className="text-lg font-bold text-brand-blue-900">
                {settings.school_name}
              </h1>
              <p className="text-xs text-slate-600">{settings.address}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase text-brand-green-700">
              Official Receipt
            </p>
            <p className="font-mono text-sm font-bold">
              {receipt.receipt_number}
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Student Name</dt>
            <dd className="font-semibold">{student.full_name}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Admission Number</dt>
            <dd className="font-mono font-semibold">
              {student.admission_number}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Invoice Number</dt>
            <dd className="font-mono">{invoice.invoice_number}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Payment Method</dt>
            <dd className="uppercase">{payment.method}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Amount Paid</dt>
            <dd className="text-lg font-bold text-brand-green-700">
              ₦{(Number(payment.amount_kobo) / 100).toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Status</dt>
            <dd className="font-semibold uppercase">{payment.status}</dd>
          </div>
        </dl>

        <div className="mt-6">
          <SchoolBankDetailsCard compact />
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
          <div className="text-xs text-slate-500">
            <p>Ref: {payment.provider_reference}</p>
            <p>Issued: {new Date(receipt.issued_at).toLocaleString()}</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt="Receipt QR Verification Code"
            className="h-24 w-24"
          />
        </div>
      </div>
    </main>
  );
}
