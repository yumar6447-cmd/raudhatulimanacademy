import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";

const ALLOWED_TABLES = new Set([
  "cms_banners",
  "cms_pages",
  "cms_news",
  "cms_events",
  "cms_media",
  "cms_faqs",
]);

const mutationSchema = z.object({
  action: z.enum([
    "create",
    "upsert_page",
    "toggle_publish",
    "delete",
    "update_contact",
  ]),
  table: z.string().optional(),
  id: z.string().uuid().optional(),
  is_published: z.boolean().optional(),
  payload: z.record(z.unknown()).optional(),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const user = await getCurrentUserContext();
  if (!user || user.role !== "admin" || user.aal !== "aal2") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = mutationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const supabase = await createClient();
  const { action, table, id, is_published, payload } = parsed.data;

  if (action === "update_contact") {
    const contactSchema = z.object({
      school_name: z.string().min(2).max(120),
      address: z.string().min(2).max(300),
      phone: z.string().min(2).max(60),
      whatsapp: z.string().min(2).max(60),
      email: z.string().email(),
    });
    const valid = contactSchema.safeParse(payload);
    if (!valid.success) {
      return NextResponse.json({ error: "Invalid contact fields." }, { status: 400 });
    }
    const { error } = await supabase
      .from("school_settings")
      .update({
        ...valid.data,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "upsert_page") {
    const pageSchema = z.object({
      slug: z.string().min(2).max(100),
      title: z.string().min(2).max(200),
      body: z.string().min(2),
      is_published: z.boolean().default(true),
    });
    const valid = pageSchema.safeParse(payload);
    if (!valid.success) {
      return NextResponse.json({ error: "Invalid page fields." }, { status: 400 });
    }
    const { error } = await supabase.from("cms_pages").upsert(
      {
        slug: valid.data.slug.trim().toLowerCase(),
        title: valid.data.title,
        body: valid.data.body,
        is_published: valid.data.is_published,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "slug" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (!table || !ALLOWED_TABLES.has(table)) {
    return NextResponse.json({ error: "Invalid CMS table." }, { status: 400 });
  }

  if (action === "create") {
    const { error } = await supabase.from(table).insert(payload ?? {});
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "toggle_publish" && id && typeof is_published === "boolean") {
    const { error } = await supabase
      .from(table)
      .update({ is_published })
      .eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete" && id) {
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
