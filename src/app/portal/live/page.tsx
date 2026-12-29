import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function LiveClassesPage() {
  const user = await getCurrentUserContext();
  if (!user) redirect("/login/staff");

  const [{ locale, dict }, settings] = await Promise.all([
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: sessions } = await supabase
    .from("live_sessions")
    .select("id, title, session_type, room_name, scheduled_for, status")
    .order("scheduled_for", { ascending: false })
    .limit(30);

  const livekitReady = Boolean(
    process.env.LIVEKIT_API_KEY &&
      process.env.LIVEKIT_API_SECRET &&
      process.env.NEXT_PUBLIC_LIVEKIT_URL
  );

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="space-y-6">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-brand-blue-900">
            Online Classes &amp; Parent Meetings (LiveKit)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Voice, video, and text sessions strictly restricted to assigned
            classes and invited parents.
          </p>
        </div>

        {!livekitReady && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            <p className="font-bold">LiveKit Keys Needed to Join Live Rooms</p>
            <p className="mt-1 text-xs">
              Add these environment variables in <code>.env.local</code> and
              Vercel when you are ready:
            </p>
            <ul className="mt-2 list-inside list-disc font-mono text-xs">
              <li>LIVEKIT_API_KEY</li>
              <li>LIVEKIT_API_SECRET</li>
              <li>NEXT_PUBLIC_LIVEKIT_URL</li>
            </ul>
          </div>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            Scheduled Sessions ({sessions?.length ?? 0})
          </h2>
          {!sessions?.length ? (
            <p className="mt-3 text-sm text-slate-600">
              No online classes or parent meetings scheduled yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {sessions.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div>
                    <p className="font-bold text-slate-900">{s.title}</p>
                    <p className="text-xs text-slate-500">
                      {s.session_type === "parent_meeting"
                        ? "Parent Meeting"
                        : "Online Class"}{" "}
                      · Room: <span className="font-mono">{s.room_name}</span> ·{" "}
                      {new Date(s.scheduled_for).toLocaleString()}
                    </p>
                  </div>
                  <span className="rounded-full bg-brand-blue-50 px-3 py-1 text-xs font-bold uppercase text-brand-blue-900">
                    {s.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5">
            <Link
              href="/portal/chat"
              className="text-xs font-semibold text-brand-blue-700 hover:underline"
            >
              ← Back to Moderated Class Chat
            </Link>
          </div>
        </section>
      </div>
    </PortalShell>
  );
}
