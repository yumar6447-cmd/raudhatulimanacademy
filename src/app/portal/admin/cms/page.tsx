import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { AdminCmsManager } from "@/components/AdminCmsManager";

export default async function AdminCmsPage() {
  const [user, { locale, dict }, settings] = await Promise.all([
    requireRole(["admin"]),
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const [{ data: pages }, { data: media }, { data: news }, { data: events }, { data: faqs }] =
    await Promise.all([
      supabase
        .from("cms_pages")
        .select("id, slug, title, body, is_published")
        .order("slug"),
      supabase
        .from("cms_media")
        .select(
          "id, title, media_type, url, contains_pupil, has_parent_consent, is_published"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("cms_news")
        .select("id, title, is_published")
        .order("created_at", { ascending: false }),
      supabase
        .from("cms_events")
        .select("id, title, event_date, is_published")
        .order("event_date", { ascending: true }),
      supabase
        .from("cms_faqs")
        .select("id, question, is_published")
        .order("sort_order", { ascending: true }),
    ]);

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-blue-900">
            Website &amp; Content Management (CMS)
          </h1>
          <p className="text-sm text-slate-600">
            Manage contact details, news, events, and FAQs without touching code.
          </p>
        </div>
        <Link
          href="/portal/admin"
          className="rounded-xl border border-brand-blue-200 bg-white px-4 py-2 text-xs font-semibold text-brand-blue-800 hover:bg-brand-blue-50"
        >
          ← Back to Admin Control Centre
        </Link>
      </div>

      <AdminCmsManager
        settings={settings}
        pages={pages ?? []}
        media={media ?? []}
        news={news ?? []}
        events={events ?? []}
        faqs={faqs ?? []}
      />
    </PortalShell>
  );
}
