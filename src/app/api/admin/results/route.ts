import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import * as XLSX from "xlsx";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { computeResultTotalAndGrade, type GradeBand } from "@/lib/results/grading";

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

  const supabase = await createClient();
  const contentType = request.headers.get("content-type") ?? "";

  // Bulk Import Scores (First Term, Second Term, Examination) for any Section
  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("file");
    const sectionId = String(formData.get("section_id") ?? "");
    const classId = String(formData.get("class_id") ?? "");
    if (!(file instanceof File) || !sectionId || !classId) {
      return NextResponse.json(
        { error: "File, section, and class are required." },
        { status: 400 }
      );
    }

    const [{ data: session }, { data: term }, { data: subjects }, { data: config }] =
      await Promise.all([
        supabase
          .from("academic_sessions")
          .select("id")
          .eq("is_current", true)
          .maybeSingle(),
        supabase.from("terms").select("id").eq("is_current", true).maybeSingle(),
        supabase
          .from("subjects")
          .select("id, name")
          .eq("section_id", sectionId),
        supabase
          .from("grading_configs")
          .select("grade_scale")
          .eq("section_id", sectionId)
          .maybeSingle(),
      ]);

    if (!session || !term) {
      return NextResponse.json({ error: "No active session/term." }, { status: 400 });
    }

    const subjMap = new Map(
      (subjects ?? []).map((s) => [s.name.trim().toLowerCase(), s.id])
    );

    const buffer = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buffer, { type: "buffer" });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets[wb.SheetNames[0]]
    );

    let imported = 0;
    const errors: Array<{ row: number; error: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const adm = String(r.admission_number ?? "").trim();
      const subjName = String(r.subject ?? "").trim().toLowerCase();
      const ca1 = Number(r.first_term ?? r.ca1 ?? 0);
      const ca2 = Number(r.second_term ?? r.ca2 ?? 0);
      const exam = Number(r.exam ?? r.examination ?? 0);

      const subjId = subjMap.get(subjName);
      if (!adm || !subjId) {
        errors.push({ row: i + 2, error: "Invalid admission_number or subject" });
        continue;
      }

      const { data: student } = await supabase
        .from("students")
        .select("id")
        .eq("admission_number", adm)
        .maybeSingle();

      if (!student) {
        errors.push({ row: i + 2, error: `Student ${adm} not found` });
        continue;
      }

      const { total, grade, remark } = computeResultTotalAndGrade(
        { ca1, ca2, exam },
        (config?.grade_scale as GradeBand[] | undefined) ?? undefined
      );

      const { error } = await supabase.from("results").upsert(
        {
          student_id: student.id,
          section_id: sectionId,
          class_id: classId,
          subject_id: subjId,
          session_id: session.id,
          term_id: term.id,
          scores: { ca1, ca2, exam },
          total,
          grade,
          remark,
          status: "published",
          entered_by: user.id,
          approved_by: user.id,
          published_at: new Date().toISOString(),
        },
        { onConflict: "student_id,subject_id,session_id,term_id" }
      );

      if (error) errors.push({ row: i + 2, error: error.message });
      else imported += 1;
    }

    return NextResponse.json({ ok: true, imported, errors });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;

  if (action === "save_grading_config") {
    const parsed = z
      .object({
        section_id: z.string().uuid(),
        session_id: z.string().uuid(),
        ca1_weight: z.coerce.number().min(0).max(100),
        ca2_weight: z.coerce.number().min(0).max(100),
        exam_weight: z.coerce.number().min(0).max(100),
        show_positions: z.boolean(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid grading config." }, { status: 400 });
    }

    if (
      parsed.data.ca1_weight + parsed.data.ca2_weight + parsed.data.exam_weight !==
      100
    ) {
      return NextResponse.json(
        { error: "Assessment weights must add up to 100." },
        { status: 400 }
      );
    }

    const { error } = await supabase.from("grading_configs").upsert(
      {
        section_id: parsed.data.section_id,
        session_id: parsed.data.session_id,
        weights: {
          ca1: parsed.data.ca1_weight,
          ca2: parsed.data.ca2_weight,
          exam: parsed.data.exam_weight,
        },
        show_positions: parsed.data.show_positions,
      },
      { onConflict: "section_id,session_id" }
    );

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "toggle_unpaid_restriction") {
    const parsed = z.object({ restrict: z.boolean() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid switch." }, { status: 400 });
    }
    const { error } = await supabase
      .from("school_settings")
      .update({
        restrict_unpaid_results: parsed.data.restrict,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "review_result") {
    const parsed = z
      .object({
        result_id: z.string().uuid(),
        status: z.enum(["approved", "published", "draft"]),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid result action." }, { status: 400 });
    }

    const updateData: Record<string, unknown> = {
      status: parsed.data.status,
      approved_by: user.id,
    };
    if (parsed.data.status === "published") {
      updateData.published_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from("results")
      .update(updateData)
      .eq("id", parsed.data.result_id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
