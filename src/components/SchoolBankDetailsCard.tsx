import React from "react";

interface SchoolBankDetailsCardProps {
  compact?: boolean;
  className?: string;
}

export const SCHOOL_BANK_ACCOUNTS = [
  {
    bank: "FCMB",
    accountNumber: "2000056912",
    accountName: "RAUDHATUL IMAN ACADEMY",
  },
  {
    bank: "STERLING BANK",
    accountNumber: "0096832654",
    accountName: "RAUDHATUL IMAN ACADEMY",
  },
] as const;

export function SchoolBankDetailsCard({
  compact = false,
  className = "",
}: SchoolBankDetailsCardProps) {
  if (compact) {
    return (
      <div
        className={`rounded-xl border border-brand-green/25 bg-brand-green-light/40 p-3.5 text-sm ${className}`}
      >
        <p className="text-xs font-bold uppercase tracking-wide text-brand-green-dark">
          Official School Bank Accounts (Pay Fees Here)
        </p>
        <p className="mt-0.5 text-xs text-slate-600">
          Account Name:{" "}
          <span className="font-semibold text-slate-900">
            RAUDHATUL IMAN ACADEMY
          </span>
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {SCHOOL_BANK_ACCOUNTS.map((acct) => (
            <div
              key={acct.accountNumber}
              className="flex items-center justify-between rounded-lg border border-brand-green/20 bg-white px-3 py-2"
            >
              <span className="text-xs font-bold text-brand-blue-dark">
                {acct.bank}
              </span>
              <span className="font-mono text-sm font-bold tracking-wider text-slate-900 select-all">
                {acct.accountNumber}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-brand-green/30 bg-gradient-to-br from-brand-green-light/60 via-white to-brand-blue-light/40 p-5 shadow-sm ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-green/15 pb-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-green-dark">
            Official School Bank Details
          </p>
          <h3 className="text-base font-bold text-slate-900">
            RAUDHATUL IMAN ACADEMY
          </h3>
        </div>
        <span className="rounded-full bg-brand-green/15 px-3 py-1 text-xs font-semibold text-brand-green-dark">
          Verified Fee Accounts
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {SCHOOL_BANK_ACCOUNTS.map((acct) => (
          <div
            key={acct.accountNumber}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-bold uppercase tracking-wide text-brand-blue-dark">
              {acct.bank}
            </p>
            <p className="mt-1 font-mono text-xl font-extrabold tracking-wider text-slate-900 select-all">
              {acct.accountNumber}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Account Name: {acct.accountName}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-3 text-xs text-slate-600">
        After making a bank transfer or POS deposit, please present your payment
        receipt or reference to the Bursar for confirmation and receipt
        issuance.
      </p>
    </div>
  );
}
