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

  if (action === "create_course") {
    const parsed = z
      .object({
        title: z.string().min(2).max(120),
        description: z.string().max(500).optional(),
        fee_naira: z.coerce.number().min(0),
        capacity: z.coerce.number().int().positive().optional(),
        schedule: z.string().max(160).optional(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid course fields." }, { status: 400 });
    }

    const { error } = await supabase.from("entrepreneurship_courses").insert({
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      fee_kobo: Math.round(parsed.data.fee_naira * 100),
      capacity: parsed.data.capacity ?? null,
      schedule: parsed.data.schedule ?? null,
      is_active: true,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "toggle_course") {
    const parsed = z
      .object({ course_id: z.string().uuid(), is_active: z.boolean() })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const { error } = await supabase
      .from("entrepreneurship_courses")
      .update({ is_active: parsed.data.is_active })
      .eq("id", parsed.data.course_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "edit_course") {
    const parsed = z
      .object({
        course_id: z.string().uuid(),
        title: z.string().min(2).max(120),
        description: z.string().max(500).optional(),
        fee_naira: z.coerce.number().min(0),
        schedule: z.string().max(160).optional(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid course fields." }, { status: 400 });
    }
    const { error } = await supabase
      .from("entrepreneurship_courses")
      .update({
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        fee_kobo: Math.round(parsed.data.fee_naira * 100),
        schedule: parsed.data.schedule ?? null,
      })
      .eq("id", parsed.data.course_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete_course") {
    const parsed = z.object({ course_id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid course." }, { status: 400 });
    }
    const { error } = await supabase
      .from("entrepreneurship_courses")
      .delete()
      .eq("id", parsed.data.course_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "assign_facilitator") {
    const parsed = z
      .object({
        course_id: z.string().uuid(),
        facilitator_id: z.string().uuid(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid assignment." }, { status: 400 });
    }
    const { error } = await supabase
      .from("course_facilitators")
      .upsert(parsed.data, { onConflict: "course_id,facilitator_id" });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "approve_certificate") {
    const parsed = z
      .object({ enrollment_id: z.string().uuid() })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid enrollment." }, { status: 400 });
    }
    const { error } = await supabase
      .from("course_enrollments")
      .update({
        status: "completed",
        certificate_approved_by: user.id,
        certificate_issued_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.enrollment_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "approve_refund") {
    const parsed = z
      .object({ enrollment_id: z.string().uuid() })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid enrollment." }, { status: 400 });
    }
    const { error } = await supabase
      .from("course_enrollments")
      .update({ status: "dropped_refunded" })
      .eq("id", parsed.data.enrollment_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
