import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/roles";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const user = await getCurrentUserContext();
  if (!user || !user.roles.includes("admin") || user.aal !== "aal2") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const fd = await request.formData();
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Please select a PNG or JPG image." }, { status: 400 });
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return NextResponse.json({ error: "Only PNG, JPG, or WebP images are allowed." }, { status: 400 });
    }
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Image must be 5 MB or smaller." }, { status: 400 });
    }
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const admin = createAdminClient();
    await admin.storage.createBucket("school-assets", { public: true }).catch(() => {});
    const path = `leadership/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    const { error: upErr } = await admin.storage
      .from("school-assets")
      .upload(path, bytes, { contentType: file.type, upsert: true });
    if (upErr) {
      return NextResponse.json({ error: upErr.message }, { status: 500 });
    }
    const { data: pub } = admin.storage.from("school-assets").getPublicUrl(path);
    return NextResponse.json({ ok: true, photo_url: pub.publicUrl });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;
  const supabase = await createClient();

  if (action === "update_student_dashboard") {
    const parsed = z
      .object({
        dashboard_title: z.string().min(2).max(120),
        welcome_note: z.string().min(2).max(500),
        registration_guide_url: z.string().max(400).optional().or(z.literal("")),
        clearance_guide_url: z.string().max(400).optional().or(z.literal("")),
        handbook_url: z.string().max(400).optional().or(z.literal("")),
        exam_regulation_url: z.string().max(400).optional().or(z.literal("")),
        show_attendance: z.boolean(),
        show_activities: z.boolean(),
        show_report_card: z.boolean(),
        show_entrepreneurship: z.boolean(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid dashboard settings." }, { status: 400 });
    }

    const { error } = await supabase.from("student_dashboard_config").upsert({
      id: 1,
      dashboard_title: parsed.data.dashboard_title,
      welcome_note: parsed.data.welcome_note,
      registration_guide_url: parsed.data.registration_guide_url || null,
      clearance_guide_url: parsed.data.clearance_guide_url || null,
      handbook_url: parsed.data.handbook_url || null,
      exam_regulation_url: parsed.data.exam_regulation_url || null,
      show_attendance: parsed.data.show_attendance,
      show_activities: parsed.data.show_activities,
      show_report_card: parsed.data.show_report_card,
      show_entrepreneurship: parsed.data.show_entrepreneurship,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "create_leader") {
    const parsed = z
      .object({
        full_name: z.string().min(2).max(150),
        rank_title: z.string().min(2).max(120),
        department: z.string().max(120).optional(),
        photo_url: z.string().max(400).optional(),
        bio: z.string().max(500).optional(),
        sort_order: z.coerce.number().int().min(1).default(1),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid portfolio entry." }, { status: 400 });
    }

    const { error } = await supabase.from("school_leadership").insert({
      full_name: parsed.data.full_name,
      rank_title: parsed.data.rank_title,
      department: parsed.data.department || null,
      photo_url: parsed.data.photo_url || null,
      bio: parsed.data.bio || null,
      sort_order: parsed.data.sort_order,
      is_published: true,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "edit_leader") {
    const parsed = z
      .object({
        id: z.string().uuid(),
        full_name: z.string().min(2).max(150),
        rank_title: z.string().min(2).max(120),
        department: z.string().max(120).optional(),
        photo_url: z.string().max(400).optional(),
        bio: z.string().max(500).optional(),
        sort_order: z.coerce.number().int().min(1).default(1),
        is_published: z.boolean().default(true),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid portfolio update." }, { status: 400 });
    }

    const { error } = await supabase
      .from("school_leadership")
      .update({
        full_name: parsed.data.full_name,
        rank_title: parsed.data.rank_title,
        department: parsed.data.department || null,
        photo_url: parsed.data.photo_url || null,
        bio: parsed.data.bio || null,
        sort_order: parsed.data.sort_order,
        is_published: parsed.data.is_published,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete_leader") {
    const parsed = z.object({ id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    }
    const { error } = await supabase
      .from("school_leadership")
      .delete()
      .eq("id", parsed.data.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
