import { PublicShell } from "@/components/PublicShell";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/server";

interface VerifiedReceipt {
  receipt_number: string;
  issued_at: string;
  payments: { amount_kobo: number; status: string; method: string };
  students: { full_name: string; admission_number: string };
}

async function fetchReceipt(token: string): Promise<VerifiedReceipt | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("receipts")
      .select(
        "receipt_number, issued_at, payments(amount_kobo, status, method), students(full_name, admission_number)"
      )
      .eq("qr_verification_token", token)
      .maybeSingle();
    return (data as unknown as VerifiedReceipt) ?? null;
  } catch {
    return null;
  }
}

export default async function VerifyReceiptPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const receipt = await fetchReceipt(token);

  return (
    <PublicShell>
      <div className="mx-auto max-w-lg rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-brand-blue-900">
          Receipt Verification
        </h1>
        {!receipt ? (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            Invalid or unknown receipt verification token.
          </p>
        ) : (
          <div className="mt-4 space-y-2 rounded-xl border border-brand-green-200 bg-brand-green-50 p-4 text-sm text-brand-green-900">
            <p className="font-bold">
              ✓ Valid Receipt: {receipt.receipt_number}
            </p>
            <p>
              Student: {receipt.students.full_name} (
              {receipt.students.admission_number})
            </p>
            <p>
              Amount: ₦
              {(Number(receipt.payments.amount_kobo) / 100).toLocaleString()} (
              {receipt.payments.status.toUpperCase()})
            </p>
          </div>
        )}
      </div>
    </PublicShell>
  );
}
