import type { UserContext } from "@/lib/auth/roles";
import { ProfilePhotoUploader } from "@/components/ProfilePhotoUploader";

export function PortalProfileCard({
  user,
  phone,
  avatarUrl,
  extra,
}: {
  user: UserContext;
  phone?: string | null;
  avatarUrl?: string | null;
  extra?: Array<{ label: string; value: string }>;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex shrink-0 flex-col items-center sm:pr-2">
          <ProfilePhotoUploader
            currentUrl={avatarUrl ?? user.avatarUrl ?? null}
            fullName={user.fullName}
            size="lg"
          />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-amber-600">
            My Profile Information
          </h2>
          <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs sm:text-sm">
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="w-40 bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                    Full Name:
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-900">
                    {user.fullName}
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                    Email Address:
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs sm:text-sm">
                    {user.email}
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                    Role | Status:
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="font-bold uppercase text-brand-green-700">
                      {user.role}
                    </span>{" "}
                    |{" "}
                    <span className="rounded-full bg-brand-green-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-brand-green-800">
                      {user.status}
                    </span>
                  </td>
                </tr>
                {phone && (
                  <tr>
                    <td className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                      Phone Number:
                    </td>
                    <td className="px-4 py-2.5">{phone}</td>
                  </tr>
                )}
                {(extra ?? []).map((row) => (
                  <tr key={row.label}>
                    <td className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                      {row.label}:
                    </td>
                    <td className="px-4 py-2.5">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
