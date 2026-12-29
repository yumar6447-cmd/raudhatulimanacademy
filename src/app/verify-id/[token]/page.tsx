import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function VerifyQrCredentialPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!token) notFound();

  let record: {
    holder_name: string;
    credential_type: string;
    issued_date: string;
    is_valid: boolean;
  } | null = null;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("qr_credentials")
      .select("holder_name, credential_type, issued_date, is_valid")
      .eq("token", token)
      .maybeSingle();
    record = data;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-brand-blue-100 bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-bold text-brand-blue-900">
          Raudhatul Iman Academy — Credential Verification
        </h1>

        {!record ? (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <strong>Invalid or Not Found:</strong> No matching ID card or
            certificate was found for this code.
          </div>
        ) : (
          <div className="mt-5 space-y-3 rounded-xl border border-brand-green-200 bg-brand-green-50/40 p-5 text-left text-sm">
            <div>
              <p className="text-xs text-slate-500">Name</p>
              <p className="font-bold text-slate-900">{record.holder_name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Type</p>
              <p className="font-semibold uppercase text-brand-blue-900">
                {record.credential_type.replace("_", " ")}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Date Issued</p>
              <p className="font-medium text-slate-800">{record.issued_date}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Validity</p>
              <p
                className={`inline-block rounded-full px-3 py-0.5 text-xs font-bold uppercase ${
                  record.is_valid
                    ? "bg-brand-green-600 text-white"
                    : "bg-red-600 text-white"
                }`}
              >
                {record.is_valid ? "Valid" : "Revoked / Invalid"}
              </p>
            </div>
          </div>
        )}

        <p className="mt-4 text-[11px] text-slate-500">
          For privacy protection, public checks display only name, type, date,
          and validity.
        </p>

        <Link
          href="/"
          className="mt-5 inline-block text-xs font-semibold text-brand-blue-700 hover:underline"
        >
          ← Return to School Website
        </Link>
      </div>
    </main>
  );
}
