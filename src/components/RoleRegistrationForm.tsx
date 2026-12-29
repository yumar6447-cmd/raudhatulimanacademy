"use client";

import { useState } from "react";
import Link from "next/link";
import { PasswordInput } from "@/components/PasswordInput";

function generateStrongPassword(len = 14) {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const syms = "@#$%&*!";
  const all = upper + lower + digits + syms;
  const arr = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
    syms[Math.floor(Math.random() * syms.length)],
  ];
  for (let i = arr.length; i < len; i++) {
    arr.push(all[Math.floor(Math.random() * all.length)]);
  }
  return arr.sort(() => Math.random() - 0.5).join("");
}

function generateSchoolEmail(name: string, role: string) {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .join(".") || "user";
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${slug}.${role}.${num}@raudhatulimanacademy.edu.ng`;
}

interface ClassOption {
  id: string;
  name: string;
  section_slug: string;
}

export function RoleRegistrationForm({
  role,
  roleLabel,
  classOptions = [],
}: {
  role: "student" | "bursar" | "teacher" | "staff" | "admin" | "facilitator";
  roleLabel: string;
  classOptions?: ClassOption[];
}) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [sections, setSections] = useState<string[]>(["western"]);
  const [requestedClasses, setRequestedClasses] = useState<
    Record<string, string>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  function handleGenerate() {
    const pw = generateStrongPassword();
    setEmail(generateSchoolEmail(fullName || "user", role));
    setPassword(pw);
    setConfirmPassword(pw);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);

    if (password !== confirmPassword) {
      setResult({
        ok: false,
        text: "Passwords do not match. Please re-enter Confirm Password.",
      });
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
          phone,
          role,
          gender: role === "student" ? gender : undefined,
          sections: role === "student" ? sections : undefined,
          requested_classes: role === "student" ? requestedClasses : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult({ ok: false, text: data.error ?? "Registration failed." });
      } else {
        setResult({
          ok: true,
          text: `Registration submitted (Ref: ${data.reference}). Please save your Login Email (${email}) and the password you created. Super Admin will activate your account.`,
        });
        setPassword("");
        setConfirmPassword("");
      }
    } catch {
      setResult({ ok: false, text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
      <h1 className="text-2xl font-bold text-brand-blue-900">
        {roleLabel} Registration
      </h1>
      <p className="mt-1 text-xs text-slate-600">
        Create or generate your school login email and strong password before
        submitting your registration.
      </p>

      {result && (
        <div
          role="alert"
          className={`mt-4 rounded-xl border px-4 py-3 text-xs ${
            result.ok
              ? "border-brand-green-200 bg-brand-green-50 text-brand-green-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {result.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Full Name *
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Phone Number *
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {role === "student" && (
          <div className="space-y-3 rounded-xl border border-brand-blue-100 bg-brand-blue-50/40 p-3">
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as "male" | "female")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
            <div className="space-y-2 text-xs">
              {(["western", "islamiyya", "tahfiz"] as const).map((sec) => {
                const checked = sections.includes(sec);
                const secClasses = classOptions.filter(
                  (c) => c.section_slug === sec
                );
                return (
                  <div
                    key={sec}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand-blue-100 bg-white px-3 py-2"
                  >
                    <label className="inline-flex items-center gap-1.5 font-semibold capitalize">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSections((prev) =>
                            prev.includes(sec)
                              ? prev.filter((x) => x !== sec)
                              : [...prev, sec]
                          )
                        }
                      />
                      {sec}
                    </label>
                    {checked && (
                      <select
                        value={requestedClasses[sec] ?? ""}
                        onChange={(e) =>
                          setRequestedClasses((prev) => ({
                            ...prev,
                            [sec]: e.target.value,
                          }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                      >
                        <option value="">
                          {secClasses.length > 0
                            ? `Select ${sec} class...`
                            : "No classes uploaded yet"}
                        </option>
                        {secClasses.map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            {cls.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-3 rounded-xl border border-brand-green-200 bg-brand-green-50/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-brand-green-900">
              Login Credentials
            </span>
            <button
              type="button"
              onClick={handleGenerate}
              className="rounded-lg bg-brand-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-green-700"
            >
              Generate Login Email &amp; Strong Password
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Login Email *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Password (min 8 chars) *
            </label>
            <div className="mt-1">
              <PasswordInput
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-white font-mono"
                placeholder="Create a strong password"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Confirm Password *
            </label>
            <div className="mt-1">
              <PasswordInput
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="bg-white font-mono"
                placeholder="Re-enter your password"
              />
            </div>
            {confirmPassword && password !== confirmPassword && (
              <p className="mt-1 text-[11px] font-medium text-red-600">
                Passwords do not match.
              </p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-brand-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-blue-700 disabled:opacity-60"
        >
          {submitting ? "Submitting..." : `Register as ${roleLabel}`}
        </button>
      </form>

      <div className="mt-5 text-center text-xs text-slate-600">
        <Link href="/register" className="text-brand-blue-700 hover:underline">
          ← All Registration Portals
        </Link>
      </div>
    </div>
  );
}
