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
  if (!user || user.role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;
  const supabase = await createClient();

  if (action === "mark_attendance") {
    const parsed = z
      .object({
        student_id: z.string().uuid(),
        section_id: z.string().uuid(),
        class_id: z.string().uuid(),
        attendance_date: z.string().min(8),
        status: z.enum(["present", "absent", "late", "excused"]),
        remarks: z.string().max(200).optional(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid attendance." }, { status: 400 });
    }

    // Server-side assignment check (in addition to RLS)
    const { data: assigned } = await supabase
      .from("teacher_assignments")
      .select("id")
      .eq("teacher_id", user.id)
      .eq("section_id", parsed.data.section_id)
      .eq("class_id", parsed.data.class_id)
      .maybeSingle();

    if (!assigned) {
      return NextResponse.json(
        { error: "You are not assigned to this class." },
        { status: 403 }
      );
    }

    const { error } = await supabase.from("student_attendance").upsert(
      {
        student_id: parsed.data.student_id,
        section_id: parsed.data.section_id,
        class_id: parsed.data.class_id,
        attendance_date: parsed.data.attendance_date,
        status: parsed.data.status,
        remarks: parsed.data.remarks ?? null,
        marked_by: user.id,
      },
      { onConflict: "student_id,section_id,attendance_date" }
    );

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "add_activity") {
    const parsed = z
      .object({
        section_id: z.string().uuid(),
        class_id: z.string().uuid(),
        activity_type: z.enum(["lesson", "activity", "homework", "behaviour"]),
        title: z.string().min(2).max(160),
        description: z.string().min(2).max(2000),
        due_date: z.string().optional(),
        target_student_id: z.string().uuid().optional(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid activity fields." }, { status: 400 });
    }

    const { data: assigned } = await supabase
      .from("teacher_assignments")
      .select("id")
      .eq("teacher_id", user.id)
      .eq("section_id", parsed.data.section_id)
      .eq("class_id", parsed.data.class_id)
      .maybeSingle();

    if (!assigned) {
      return NextResponse.json(
        { error: "You are not assigned to this class." },
        { status: 403 }
      );
    }

    const { error } = await supabase.from("class_activities").insert({
      section_id: parsed.data.section_id,
      class_id: parsed.data.class_id,
      teacher_id: user.id,
      activity_type: parsed.data.activity_type,
      title: parsed.data.title,
      description: parsed.data.description,
      due_date: parsed.data.due_date || null,
      target_student_id: parsed.data.target_student_id || null,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
