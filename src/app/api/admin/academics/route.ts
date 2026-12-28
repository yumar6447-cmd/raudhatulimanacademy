import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import * as XLSX from "xlsx";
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

  const supabase = await createClient();
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("file");
    const importType = String(formData.get("import_type") ?? "");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[workbook.SheetNames[0]]
    );

    const [{ data: sections }, { data: classes }, { data: session }, { data: term }] =
      await Promise.all([
        supabase.from("sections").select("id, slug, name"),
        supabase.from("classes").select("id, name, section_id"),
        supabase
          .from("academic_sessions")
          .select("id")
          .eq("is_current", true)
          .maybeSingle(),
        supabase.from("terms").select("id").eq("is_current", true).maybeSingle(),
      ]);

    const secByKey = new Map<string, string>();
    for (const s of sections ?? []) {
      secByKey.set(s.slug.toLowerCase(), s.id);
      secByKey.set(s.name.toLowerCase(), s.id);
    }

    let imported = 0;
    const errors: Array<{ row: number; error: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      try {
        if (importType === "sections") {
          const slug = String(r.slug ?? "").trim().toLowerCase();
          const name = String(r.name ?? "").trim();
          if (!slug || !name) throw new Error("Requires slug and name");
          const { error } = await supabase
            .from("sections")
            .update({ name, description: String(r.description ?? "") || null })
            .eq("slug", slug);
          if (error) throw new Error(error.message);
          imported += 1;
        } else if (importType === "classes") {
          const secKey = String(r.section ?? "").trim().toLowerCase();
          const secId = secByKey.get(secKey);
          const name = String(r.name ?? "").trim();
          if (!secId || !name) throw new Error("Requires valid section and name");
          const { error } = await supabase.from("classes").upsert(
            {
              section_id: secId,
              name,
              level_order: Number(r.level_order ?? 1),
            },
            { onConflict: "section_id,name" }
          );
          if (error) throw new Error(error.message);
          imported += 1;
        } else if (importType === "subjects") {
          const secKey = String(r.section ?? "").trim().toLowerCase();
          const secId = secByKey.get(secKey);
          const name = String(r.name ?? "").trim();
          const className = String(r.class ?? "").trim().toLowerCase();
          const cls = className
            ? (classes ?? []).find(
                (c) =>
                  c.section_id === secId && c.name.toLowerCase() === className
              )
            : undefined;
          if (!secId || !name) throw new Error("Requires valid section and name");
          const { error } = await supabase.from("subjects").insert({
            section_id: secId,
            class_id: cls?.id ?? null,
            name,
            code: r.code ? String(r.code).trim() : null,
            is_compulsory: String(r.is_compulsory ?? "true").toLowerCase() !== "false",
          });
          if (error) throw new Error(error.message);
          imported += 1;
        } else if (importType === "assignments") {
          if (!session || !term) throw new Error("No active session/term");
          const teacherEmail = String(r.teacher_email ?? "").trim().toLowerCase();
          const secId = secByKey.get(String(r.section ?? "").trim().toLowerCase());
          const className = String(r.class ?? "").trim().toLowerCase();
          const cls = (classes ?? []).find(
            (c) => c.section_id === secId && c.name.toLowerCase() === className
          );
          const { data: prof } = await supabase
            .from("profiles")
            .select("id")
            .eq("email", teacherEmail)
            .maybeSingle();
          if (!prof || !secId || !cls) {
            throw new Error("Requires valid teacher_email, section, and class");
          }
          const { error } = await supabase.from("teacher_assignments").insert({
            teacher_id: prof.id,
            section_id: secId,
            class_id: cls.id,
            session_id: session.id,
            term_id: term.id,
          });
          if (error) throw new Error(error.message);
          imported += 1;
        }
      } catch (err) {
        errors.push({
          row: i + 2,
          error: err instanceof Error ? err.message : "Failed",
        });
      }
    }

    return NextResponse.json({ ok: true, imported, errors });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;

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

  if (action === "edit_section") {
    const parsed = z
      .object({
        id: z.string().uuid(),
        name: z.string().min(2).max(120),
        description: z.string().max(400).optional(),
        is_active: z.boolean().default(true),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid section." }, { status: 400 });
    }
    const { error } = await supabase
      .from("sections")
      .update({
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        is_active: parsed.data.is_active,
      })
      .eq("id", parsed.data.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "edit_class") {
    const parsed = z
      .object({
        id: z.string().uuid(),
        section_id: z.string().uuid(),
        name: z.string().min(1).max(80),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid class." }, { status: 400 });
    }
    const { error } = await supabase
      .from("classes")
      .update({ section_id: parsed.data.section_id, name: parsed.data.name })
      .eq("id", parsed.data.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete_class") {
    const parsed = z.object({ id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid class." }, { status: 400 });
    }
    const { error } = await supabase
      .from("classes")
      .delete()
      .eq("id", parsed.data.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "edit_subject") {
    const parsed = z
      .object({
        id: z.string().uuid(),
        section_id: z.string().uuid(),
        class_id: z.string().uuid().optional().or(z.literal("")),
        name: z.string().min(1).max(120),
        code: z.string().max(20).optional(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subject." }, { status: 400 });
    }
    const { error } = await supabase
      .from("subjects")
      .update({
        section_id: parsed.data.section_id,
        class_id: parsed.data.class_id || null,
        name: parsed.data.name,
        code: parsed.data.code || null,
      })
      .eq("id", parsed.data.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete_subject") {
    const parsed = z.object({ id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subject." }, { status: 400 });
    }
    const { error } = await supabase
      .from("subjects")
      .delete()
      .eq("id", parsed.data.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete_assignment") {
    const parsed = z.object({ id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid assignment." }, { status: 400 });
    }
    const { error } = await supabase
      .from("teacher_assignments")
      .delete()
      .eq("id", parsed.data.id);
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
