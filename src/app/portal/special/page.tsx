import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { SpecialFeaturesClient } from "@/components/SpecialFeaturesClient";

export const dynamic = "force-dynamic";

export default async function SpecialFeaturesPage() {
  const user = await getCurrentUserContext();
  if (!user) redirect("/login/staff");

  const [{ locale, dict }, settings] = await Promise.all([
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const hijriDate = new Intl.DateTimeFormat("en-u-ca-islamic", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const supabase = await createClient();
  const [
    { data: comps },
    { data: entries },
    { data: credentials },
    { data: awards },
    { data: elections },
    { data: candidates },
  ] = await Promise.all([
    supabase
      .from("musabaqa_competitions")
      .select("id, title, category, rankings_released")
      .order("created_at", { ascending: false }),
    supabase
      .from("musabaqa_entries")
      .select(
        "id, competition_id, contestant_name, section_name, total_score, judge_name"
      ),
    supabase
      .from("qr_credentials")
      .select("id, token, holder_name, credential_type, issued_date, is_valid")
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("recognition_awards")
      .select("id, award_type, recipient_name, badge_title, period_label")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("prefect_elections")
      .select("id, title, position, is_open")
      .order("created_at", { ascending: false }),
    supabase
      .from("prefect_candidates")
      .select("id, election_id, candidate_name"),
  ]);

  const enrichedComps = (comps ?? []).map((c) => ({
    ...c,
    entries: (entries ?? []).filter((e) => e.competition_id === c.id),
  }));

  const enrichedElections = (elections ?? []).map((el) => ({
    ...el,
    candidates: (candidates ?? []).filter((ca) => ca.election_id === el.id),
  }));

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-brand-blue-900">
          School Special Features
        </h1>
        <p className="text-sm text-slate-600">
          Hijri calendar, Musabaqa scoreboard, QR ID cards &amp; certificates,
          awards, reminders, and secret-ballot elections.
        </p>
      </div>

      <SpecialFeaturesClient
        isAdmin={user.roles.includes("admin")}
        isJudge={user.roles.includes("teacher")}
        hijriDate={hijriDate}
        prayerTown="Kaduna"
        competitions={enrichedComps}
        credentials={credentials ?? []}
        awards={awards ?? []}
        elections={enrichedElections}
      />
    </PortalShell>
  );
}
