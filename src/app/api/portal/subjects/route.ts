import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";

const regSchema = z.object({
  studentId: z.string().uuid(),
  subjectId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const user = await getCurrentUserContext();
  if (!user || !["student", "parent", "admin"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = regSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const supabase = await createClient();
  const [{ data: session }, { data: term }] = await Promise.all([
    supabase
      .from("academic_sessions")
      .select("id")
      .eq("is_current", true)
      .maybeSingle(),
    supabase
      .from("terms")
      .select("id, subject_reg_deadline")
      .eq("is_current", true)
      .maybeSingle(),
  ]);

  if (!session || !term) {
    return NextResponse.json(
      { error: "No active session or term configured." },
      { status: 400 }
    );
  }

  if (
    term.subject_reg_deadline &&
    new Date() > new Date(term.subject_reg_deadline) &&
    user.role !== "admin"
  ) {
    return NextResponse.json(
      { error: "Termly subject registration deadline has passed." },
      { status: 403 }
    );
  }

  const { error } = await supabase
    .from("student_subject_registrations")
    .insert({
      student_id: parsed.data.studentId,
      subject_id: parsed.data.subjectId,
      session_id: session.id,
      term_id: term.id,
      status: "pending",
    });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
