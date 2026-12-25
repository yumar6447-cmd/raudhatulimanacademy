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
  if (!user || user.role !== "admin" || user.aal !== "aal2") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;
  const supabase = await createClient();

  if (action === "add_class") {
    const parsed = z
      .object({
        section_id: z.string().uuid(),
        name: z.string().min(1).max(80),
        level_order: z.coerce.number().int().min(1).default(1),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid class fields." }, { status: 400 });
    }
    const { error } = await supabase.from("classes").insert(parsed.data);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "add_subject") {
    const parsed = z
      .object({
        section_id: z.string().uuid(),
        class_id: z.string().uuid().optional(),
        name: z.string().min(1).max(120),
        code: z.string().max(20).optional(),
        is_compulsory: z.boolean().default(true),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subject fields." }, { status: 400 });
    }
    const { error } = await supabase.from("subjects").insert({
      ...parsed.data,
      class_id: parsed.data.class_id || null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "assign_teacher") {
    const parsed = z
      .object({
        teacher_id: z.string().uuid(),
        section_id: z.string().uuid(),
        class_id: z.string().uuid(),
        subject_id: z.string().uuid().optional(),
        session_id: z.string().uuid(),
        term_id: z.string().uuid(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid teacher assignment." }, { status: 400 });
    }
    const { error } = await supabase.from("teacher_assignments").insert({
      ...parsed.data,
      subject_id: parsed.data.subject_id || null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "review_leave") {
    const parsed = z
      .object({
        leaveId: z.string().uuid(),
        status: z.enum(["approved", "rejected"]),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid leave review." }, { status: 400 });
    }
    const { error } = await supabase
      .from("leave_requests")
      .update({ status: parsed.data.status, reviewed_by: user.id })
      .eq("id", parsed.data.leaveId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "review_subject_reg") {
    const parsed = z
      .object({
        regId: z.string().uuid(),
        status: z.enum(["approved", "rejected"]),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subject review." }, { status: 400 });
    }
    const { error } = await supabase
      .from("student_subject_registrations")
      .update({ status: parsed.data.status, approved_by: user.id })
      .eq("id", parsed.data.regId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "add_announcement") {
    const parsed = z
      .object({
        title: z.string().min(2).max(160),
        body: z.string().min(2).max(2000),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid announcement." }, { status: 400 });
    }
    const { error } = await supabase.from("announcements").insert({
      title: parsed.data.title,
      body: parsed.data.body,
      created_by: user.id,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
