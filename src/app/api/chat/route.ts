import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const user = await getCurrentUserContext();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;
  const supabase = await createClient();

  if (action === "create_thread") {
    const parsed = z
      .object({
        staff_id: z.string().uuid(),
        parent_id: z.string().uuid().optional(),
        student_id: z.string().uuid().optional(),
        subject: z.string().min(2).max(120).default("General"),
      })
      .safeParse(body);

    if (!parsed.success || (!parsed.data.parent_id && !parsed.data.student_id)) {
      return NextResponse.json(
        { error: "Chat must be between a teacher/staff and a parent or student (no student-to-student chat)." },
        { status: 400 }
      );
    }

    // Explicitly block student-to-student chat
    const { data: staffProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", parsed.data.staff_id)
      .single();

    if (
      !staffProfile ||
      !["teacher", "staff", "facilitator", "admin", "bursar"].includes(
        staffProfile.role
      )
    ) {
      return NextResponse.json(
        { error: "Student-to-student private chat is not permitted." },
        { status: 403 }
      );
    }

    const { data, error } = await supabase
      .from("chat_threads")
      .insert({
        staff_id: parsed.data.staff_id,
        parent_id: parsed.data.parent_id ?? null,
        student_id: parsed.data.student_id ?? null,
        subject: parsed.data.subject,
      })
      .select("id")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, threadId: data.id });
  }

  if (action === "send_message") {
    const parsed = z
      .object({
        thread_id: z.string().uuid(),
        body: z.string().min(1).max(2000),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
    }

    const { error } = await supabase.from("chat_messages").insert({
      thread_id: parsed.data.thread_id,
      sender_id: user.id,
      body: parsed.data.body,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "report_message") {
    const parsed = z
      .object({
        message_id: z.string().uuid(),
        reason: z.string().min(3).max(300),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Report reason required." }, { status: 400 });
    }

    const { error } = await supabase
      .from("chat_messages")
      .update({
        is_reported: true,
        reported_by: user.id,
        report_reason: parsed.data.reason,
      })
      .eq("id", parsed.data.message_id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
