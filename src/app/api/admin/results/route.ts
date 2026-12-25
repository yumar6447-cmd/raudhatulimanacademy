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
