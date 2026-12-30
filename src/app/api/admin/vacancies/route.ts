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

  if (action === "create_vacancy") {
    const parsed = z
      .object({
        title: z.string().min(2).max(150),
        department: z.string().min(2).max(100),
        description: z.string().min(5).max(2000),
        deadline: z.string().optional(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid vacancy fields." }, { status: 400 });
    }
    const { error } = await supabase.from("staff_vacancies").insert({
      title: parsed.data.title,
      department: parsed.data.department,
      description: parsed.data.description,
      deadline: parsed.data.deadline || null,
      is_open: true,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "update_application_status") {
    const parsed = z
      .object({
        application_id: z.string().uuid(),
        status: z.enum([
          "submitted",
          "shortlisted",
          "interview",
          "hired",
          "rejected",
        ]),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    if (parsed.data.status === "hired") {
      const { data: settingsRow } = await supabase
        .from("school_settings")
        .select("require_staff_interview")
        .eq("id", 1)
        .maybeSingle();

      const requireStaffInterview =
        (settingsRow as { require_staff_interview?: boolean } | null)
          ?.require_staff_interview ?? true;

      if (requireStaffInterview) {
        const { data: completedIv } = await supabase
          .from("applicant_interviews")
          .select("id")
          .eq("application_type", "staff")
          .eq("application_id", parsed.data.application_id)
          .eq("status", "completed")
          .limit(1)
          .maybeSingle();

        if (!completedIv) {
          return NextResponse.json(
            {
              error:
                "Interview required before hiring/approval: schedule and record a completed staff interview first.",
            },
            { status: 400 }
          );
        }
      }
    }

    const { error } = await supabase
      .from("vacancy_applications")
      .update({ status: parsed.data.status, reviewed_by: user.id })
      .eq("id", parsed.data.application_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "edit_vacancy") {
    const parsed = z
      .object({
        vacancy_id: z.string().uuid(),
        title: z.string().min(2).max(150),
        department: z.string().min(2).max(100),
        description: z.string().min(5).max(2000),
        is_open: z.boolean().default(true),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid vacancy." }, { status: 400 });
    }
    const { error } = await supabase
      .from("staff_vacancies")
      .update({
        title: parsed.data.title,
        department: parsed.data.department,
        description: parsed.data.description,
        is_open: parsed.data.is_open,
      })
      .eq("id", parsed.data.vacancy_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete_vacancy") {
    const parsed = z.object({ vacancy_id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid vacancy." }, { status: 400 });
    }
    const { error } = await supabase
      .from("staff_vacancies")
      .delete()
      .eq("id", parsed.data.vacancy_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete_application") {
    const parsed = z
      .object({ application_id: z.string().uuid() })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid application." }, { status: 400 });
    }
    const { error } = await supabase
      .from("vacancy_applications")
      .delete()
      .eq("id", parsed.data.application_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
