import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/roles";

const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024; // 25 MB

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

  const supabase = await createClient();
  const contentType = request.headers.get("content-type") ?? "";

  // Multipart form upload for Lesson Record, Homework, or Remark (Word, PDF, and any format)
  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const action = String(formData.get("action") ?? "");
    if (action !== "add_activity") {
      return NextResponse.json(
        { error: "Unsupported multipart action." },
        { status: 400 }
      );
    }

    const activityType = String(formData.get("activity_type") ?? "lesson");
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const dueDate = String(formData.get("due_date") ?? "").trim() || null;
    const targetsRaw = String(formData.get("targets") ?? "[]");

    if (
      !["lesson", "activity", "homework", "behaviour"].includes(activityType)
    ) {
      return NextResponse.json(
        { error: "Invalid activity type." },
        { status: 400 }
      );
    }

    if (title.length < 2) {
      return NextResponse.json(
        { error: "Title must be at least 2 characters." },
        { status: 400 }
      );
    }

    let targets: Array<{ section_id: string; class_id: string }> = [];
    try {
      const parsed = JSON.parse(targetsRaw);
      if (Array.isArray(parsed)) targets = parsed;
    } catch {
      targets = [];
    }

    if (targets.length === 0) {
      return NextResponse.json(
        { error: "Select at least one assigned class." },
        { status: 400 }
      );
    }

    // Optional file attachment (Word, PDF, Excel, PPT, Images, or any format)
    let attachmentUrl: string | null = null;
    let attachmentName: string | null = null;
    const file = formData.get("file");

    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        return NextResponse.json(
          { error: "Attachment must be 25 MB or smaller." },
          { status: 400 }
        );
      }

      const admin = createAdminClient();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `activities/${user.id}-${Date.now()}-${safeName}`;
      const bytes = Buffer.from(await file.arrayBuffer());

      await admin.storage
        .createBucket("school-assets", { public: true })
        .catch(() => {});

      const { error: uploadErr } = await admin.storage
        .from("school-assets")
        .upload(storagePath, bytes, {
          contentType: file.type || "application/octet-stream",
          upsert: true,
        });

      if (uploadErr) {
        return NextResponse.json(
          { error: `Attachment upload failed: ${uploadErr.message}` },
          { status: 500 }
        );
      }

      const { data: pub } = admin.storage
        .from("school-assets")
        .getPublicUrl(storagePath);
      attachmentUrl = pub.publicUrl;
      attachmentName = file.name;
    }

    let postedCount = 0;
    for (const target of targets) {
      const { data: assigned } = await supabase
        .from("teacher_assignments")
        .select("id")
        .eq("teacher_id", user.id)
        .eq("section_id", target.section_id)
        .eq("class_id", target.class_id)
        .maybeSingle();

      if (!assigned) continue;

      const payload: Record<string, unknown> = {
        section_id: target.section_id,
        class_id: target.class_id,
        teacher_id: user.id,
        activity_type: activityType,
        title,
        description: description || `Attached file: ${attachmentName ?? ""}`,
        due_date: dueDate,
      };
      if (attachmentUrl) {
        payload.attachment_url = attachmentUrl;
        payload.attachment_name = attachmentName;
      }

      const { error } = await supabase.from("class_activities").insert(payload);
      if (error && attachmentUrl) {
        // Fallback if migration 0012 has not been run yet
        delete payload.attachment_url;
        delete payload.attachment_name;
        payload.description = `${payload.description}\n\nAttachment: ${attachmentUrl}`;
        const retry = await supabase.from("class_activities").insert(payload);
        if (!retry.error) postedCount++;
      } else if (!error) {
        postedCount++;
      }
    }

    if (postedCount === 0) {
      return NextResponse.json(
        { error: "Could not post to selected class(es). Check your assignment." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      ok: true,
      count: postedCount,
      attachment_url: attachmentUrl,
      attachment_name: attachmentName,
    });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;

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

  if (action === "mark_attendance_bulk") {
    const parsed = z
      .object({
        student_ids: z.array(z.string().uuid()).min(1),
        section_id: z.string().uuid(),
        class_id: z.string().uuid(),
        attendance_date: z.string().min(8),
        status: z.enum(["present", "absent", "late", "excused"]),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Select at least one student and a valid status." },
        { status: 400 }
      );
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

    const rows = parsed.data.student_ids.map((sid) => ({
      student_id: sid,
      section_id: parsed.data.section_id,
      class_id: parsed.data.class_id,
      attendance_date: parsed.data.attendance_date,
      status: parsed.data.status,
      marked_by: user.id,
    }));

    const { error } = await supabase
      .from("student_attendance")
      .upsert(rows, { onConflict: "student_id,section_id,attendance_date" });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, count: rows.length });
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
