import Link from "next/link";
import { Bell, CalendarDays, MessageSquare } from "lucide-react";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { PortalProfileCard } from "@/components/PortalProfileCard";

export const dynamic = "force-dynamic";

export default async function StaffPortalPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["staff"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("phone")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="space-y-6">
        <PortalProfileCard user={user} phone={profile?.phone} />

        <div className="grid gap-4 sm:grid-cols-3">
          <Link
            href="/portal/staff/announcements"
            className="rounded-xl border border-brand-blue-100 bg-white p-5 shadow-sm transition hover:border-brand-blue-300 hover:shadow-md"
          >
            <Bell className="h-7 w-7 text-brand-blue-600" />
            <h2 className="mt-3 font-bold text-brand-blue-900">
              Announcements →
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              View official school updates and notices.
            </p>
          </Link>

          <Link
            href="/portal/staff/leave"
            className="rounded-xl border border-brand-green-100 bg-white p-5 shadow-sm transition hover:border-brand-green-300 hover:shadow-md"
          >
            <CalendarDays className="h-7 w-7 text-brand-green-600" />
            <h2 className="mt-3 font-bold text-brand-green-900">
              Leave Requests →
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Submit and track your staff leave applications.
            </p>
          </Link>

          <Link
            href="/portal/chat"
            className="rounded-xl border border-brand-blue-100 bg-white p-5 shadow-sm transition hover:border-brand-blue-300 hover:shadow-md"
          >
            <MessageSquare className="h-7 w-7 text-indigo-600" />
            <h2 className="mt-3 font-bold text-brand-blue-900">
              School Chat →
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Message assigned staff, parents, and students safely.
            </p>
          </Link>
        </div>
      </div>
    </PortalShell>
  );
}
