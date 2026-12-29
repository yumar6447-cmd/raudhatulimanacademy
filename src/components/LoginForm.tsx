"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Dictionary } from "@/lib/i18n/config";
import { PasswordInput } from "@/components/PasswordInput";

interface LoginFormProps {
  portalType: "student" | "parent" | "staff";
  title: string;
  dict: Dictionary;
  initialError?: string;
}

export function LoginForm({
  portalType,
  title,
  dict,
  initialError,
}: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    initialError === "suspended" ? dict.auth.suspended : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portalType }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.error === "rate_limited") {
          setErrorMsg(dict.auth.rateLimited);
        } else if (data.error === "suspended") {
          setErrorMsg(dict.auth.suspended);
        } else if (res.status === 503) {
          setErrorMsg(data.error);
        } else {
          setErrorMsg(data.message ?? dict.auth.invalidCredentials);
        }
        return;
      }

      router.push(data.redirectTo);
      router.refresh();
    } catch {
      setErrorMsg(dict.auth.invalidCredentials);
    } finally {
      setLoading(false);
    }
  }

  const signUpHref =
    portalType === "student"
      ? "/admissions"
      : portalType === "parent"
      ? "/admissions"
      : "/register";

  const signUpLabel =
    portalType === "student"
      ? "Student Registration"
      : portalType === "parent"
      ? "Student Registration"
      : "Staff / Teacher / Bursar Sign Up";

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-5 flex rounded-xl border border-brand-blue-100 bg-brand-blue-50/50 p-1 text-xs font-semibold">
        <span className="flex-1 rounded-lg bg-brand-blue-600 py-2 text-center text-white shadow-sm">
          Sign In (Existing Account)
        </span>
        <Link
          href={signUpHref}
          className="flex-1 rounded-lg py-2 text-center text-brand-blue-800 hover:bg-white"
        >
          Sign Up (Register)
        </Link>
      </div>

      <h1 className="text-2xl font-bold text-brand-blue-900">{title}</h1>

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-slate-700"
          >
            {dict.auth.emailLabel}
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-slate-700"
          >
            {dict.auth.passwordLabel}
          </label>
          <div className="mt-1">
            <PasswordInput
              id="password"
              required
              minLength={6}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-brand-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-blue-700 disabled:opacity-60"
        >
          {loading ? dict.auth.signingIn : dict.auth.signInButton}
        </button>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
        <Link href="/" className="text-brand-blue-700 hover:underline">
          ← {dict.nav.home}
        </Link>
        <Link
          href={signUpHref}
          className="font-semibold text-brand-green-700 hover:underline"
        >
          New here? {signUpLabel} →
        </Link>
      </div>
    </div>
  );
}
