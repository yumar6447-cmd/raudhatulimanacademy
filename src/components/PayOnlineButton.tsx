"use client";

import { useState } from "react";

export function PayOnlineButton({
  invoiceId,
  balanceNaira,
}: {
  invoiceId: string;
  balanceNaira: number;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePay() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId, amountNaira: balanceNaira }),
      });
      const data = await res.json();
      if (!res.ok || !data.authorizationUrl) {
        setError(data.error ?? "Could not start payment.");
        return;
      }
      window.location.href = data.authorizationUrl;
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={loading || balanceNaira <= 0}
        onClick={handlePay}
        className="rounded-xl bg-brand-green-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-green-700 disabled:opacity-60"
      >
        {loading
          ? "Connecting to Paystack..."
          : `Pay ₦${balanceNaira.toLocaleString()} Online`}
      </button>
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}
