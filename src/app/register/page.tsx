import Link from "next/link";
import { PublicShell } from "@/components/PublicShell";

const REGISTRATION_ROLES = [
  {
    slug: "student",
    title: "Student Registration",
    desc: "Register for Student Portal access (Western, Islamiyya, Tahfiz).",
  },
  {
    slug: "teacher",
    title: "Teacher Registration",
    desc: "Register for Teacher Portal (attendance, lessons, results, Tahfiz).",
  },
  {
    slug: "bursar",
    title: "Bursar Registration",
    desc: "Register for Bursar financial & receipt portal.",
  },
  {
    slug: "staff",
    title: "Staff Registration",
    desc: "Register for non-teaching Staff Portal.",
  },
  {
    slug: "facilitator",
    title: "Entrepreneurship Facilitator",
    desc: "Register as a Shop Maker, Tailor, or Entrepreneurship Facilitator.",
  },
  {
    slug: "admin",
    title: "Admin Registration",
    desc: "Request Admin Control Centre access (requires Super Admin approval).",
  },
];

export default function RegisterHubPage() {
  return (
    <PublicShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-3xl font-bold text-brand-blue-900">
            Account Registration Portals
          </h1>
          <p className="mt-2 text-sm text-slate-700">
            Select your role below to generate your school login email and
            strong password and submit your registration.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {REGISTRATION_ROLES.map((r) => (
            <Link
              key={r.slug}
              href={`/register/${r.slug}`}
              className="rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm transition hover:border-brand-blue-300 hover:shadow-md"
            >
              <h2 className="text-lg font-bold text-brand-blue-900">
                {r.title}
              </h2>
              <p className="mt-1.5 text-xs text-slate-600">{r.desc}</p>
              <span className="mt-3 inline-block text-xs font-semibold text-brand-green-700">
                Register →
              </span>
            </Link>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
