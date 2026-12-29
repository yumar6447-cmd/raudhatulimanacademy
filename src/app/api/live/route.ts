import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ groups: [], sessions: [], livekitConfigured: false });
  }
  const user = await getCurrentUserContext();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createClient();
  const [{ data: groups }, { data: sessions }] = await Promise.all([
    supabase.from("class_groups").select("id, name, section_id, class_id, is_moderated, created_at").order("created_at", { ascending: false }),
    supabase.from("live_sessions").select("id, title, session_type, room_name, scheduled_for, status").order("scheduled_for", { ascending: false }),
  ]);

  const livekitConfigured = Boolean(
    process.env.LIVEKIT_API_KEY &&
      process.env.LIVEKIT_API_SECRET &&
      process.env.NEXT_PUBLIC_LIVEKIT_URL
  );

  return NextResponse.json({
    groups: groups ?? [],
    sessions: sessions ?? [],
    livekitConfigured,
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const user = await getCurrentUserContext();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const action = body?.action;
  const supabase = await createClient();

  if (action === "create_group") {
    if (!user.roles.includes("admin") && !user.roles.includes("teacher")) {
      return NextResponse.json({ error: "Only Admin or Teacher can create class groups." }, { status: 403 });
    }
    const parsed = z
      .object({
        name: z.string().min(2).max(120),
        section_id: z.string().uuid().optional().nullable(),
        class_id: z.string().uuid().optional().nullable(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid class group." }, { status: 400 });
    }
    const { data: grp, error } = await supabase
      .from("class_groups")
      .insert({
        name: parsed.data.name,
        section_id: parsed.data.section_id || null,
        class_id: parsed.data.class_id || null,
        created_by: user.id,
        is_moderated: true,
        allow_pupil_to_pupil_dm: false,
      })
      .select("id")
      .single();
    if (error || !grp) {
      return NextResponse.json({ error: error?.message ?? "Failed" }, { status: 500 });
    }
    await supabase.from("class_group_members").insert({
      group_id: grp.id,
      user_id: user.id,
      member_role: user.roles.includes("admin") ? "moderator" : "teacher",
    });
    return NextResponse.json({ ok: true, id: grp.id });
  }

  if (action === "schedule_live_session") {
    if (!user.roles.includes("admin") && !user.roles.includes("teacher")) {
      return NextResponse.json({ error: "Only Admin or Teacher can schedule online classes." }, { status: 403 });
    }
    const parsed = z
      .object({
        title: z.string().min(2).max(160),
        session_type: z.enum(["class", "parent_meeting"]).default("class"),
        class_id: z.string().uuid().optional().nullable(),
        scheduled_for: z.string().optional(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid live session." }, { status: 400 });
    }
    const roomName = `ria-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const { data, error } = await supabase
      .from("live_sessions")
      .insert({
        title: parsed.data.title,
        session_type: parsed.data.session_type,
        room_name: roomName,
        class_id: parsed.data.class_id || null,
        host_id: user.id,
        scheduled_for: parsed.data.scheduled_for || new Date().toISOString(),
        status: "scheduled",
      })
      .select("id, room_name")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, session: data });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
