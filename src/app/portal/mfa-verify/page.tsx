"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function MfaVerifyPage() {
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function initMfa() {
      const supabase = createClient();
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const totpFactor = factors?.totp?.[0];

      if (totpFactor) {
        setFactorId(totpFactor.id);
        setLoading(false);
        return;
      }

      const { data: enrolled, error: enrollError } =
        await supabase.auth.mfa.enroll({
          factorType: "totp",
          friendlyName: "Raudhatul Iman Academy Authenticator",
        });

      if (enrollError || !enrolled) {
        setError(enrollError?.message ?? "Could not start 2FA setup.");
        setLoading(false);
        return;
      }

      setFactorId(enrolled.id);
      setQrCode(enrolled.totp.qr_code);
      setLoading(false);
    }

    initMfa();
  }, []);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { data: challenge, error: challengeErr } =
      await supabase.auth.mfa.challenge({ factorId });

    if (challengeErr || !challenge) {
      setError(challengeErr?.message ?? "Failed to create MFA challenge.");
      setLoading(false);
      return;
    }

    const { error: verifyErr } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: code.trim(),
    });

    if (verifyErr) {
      setError(verifyErr.message);
      setLoading(false);
      return;
    }

    router.push("/portal/admin");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-blue-50/40 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold text-brand-blue-900">
          Two-Step Verification Required
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Admin and Bursar accounts require two-step verification (TOTP).
        </p>

        {qrCode && (
          <div className="mt-4 flex flex-col items-center rounded-xl border border-brand-green-200 bg-brand-green-50/50 p-4">
            <p className="mb-2 text-xs font-medium text-brand-green-800">
              Scan this QR code with your Authenticator app:
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrCode} alt="2FA QR Code" className="h-40 w-40" />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleVerify} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="totp-code"
              className="block text-sm font-medium text-slate-700"
            >
              6-digit Authenticator Code
            </label>
            <input
              id="totp-code"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center text-lg tracking-widest focus:border-brand-blue-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !factorId}
            className="w-full rounded-xl bg-brand-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-700 disabled:opacity-60"
          >
            {loading ? "Verifying..." : "Verify & Continue"}
          </button>
        </form>
      </div>
    </main>
  );
}
