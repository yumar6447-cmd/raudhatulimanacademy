import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { computeResultTotalAndGrade, type GradeBand } from "@/lib/results/grading";

const resultSchema = z.object({
  student_id: z.string().uuid(),
  section_id: z.string().uuid(),
  class_id: z.string().uuid(),
  subject_id: z.string().uuid(),
  ca1: z.coerce.number().min(0).max(100),
  ca2: z.coerce.number().min(0).max(100),
  exam: z.coerce.number().min(0).max(100),
  status: z.enum(["draft", "submitted"]),
});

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
  const parsed = resultSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid result scores." }, { status: 400 });
  }

  const supabase = await createClient();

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

  const [{ data: session }, { data: term }] = await Promise.all([
    supabase
      .from("academic_sessions")
      .select("id")
      .eq("is_current", true)
      .maybeSingle(),
    supabase.from("terms").select("id").eq("is_current", true).maybeSingle(),
  ]);

  if (!session || !term) {
    return NextResponse.json(
      { error: "No active session or term." },
      { status: 400 }
    );
  }

  const { data: config } = await supabase
    .from("grading_configs")
    .select("grade_scale")
    .eq("section_id", parsed.data.section_id)
    .eq("session_id", session.id)
    .maybeSingle();

  const { total, grade, remark } = computeResultTotalAndGrade(
    {
      ca1: parsed.data.ca1,
      ca2: parsed.data.ca2,
      exam: parsed.data.exam,
    },
    (config?.grade_scale as GradeBand[] | undefined) ?? undefined
  );

  const { error } = await supabase.from("results").upsert(
    {
      student_id: parsed.data.student_id,
      section_id: parsed.data.section_id,
      class_id: parsed.data.class_id,
      subject_id: parsed.data.subject_id,
      session_id: session.id,
      term_id: term.id,
      scores: {
        ca1: parsed.data.ca1,
        ca2: parsed.data.ca2,
        exam: parsed.data.exam,
      },
      total,
      grade,
      remark,
      status: parsed.data.status,
      entered_by: user.id,
    },
    { onConflict: "student_id,subject_id,session_id,term_id" }
  );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, total, grade });
}
