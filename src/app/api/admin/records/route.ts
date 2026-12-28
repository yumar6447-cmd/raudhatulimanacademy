import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import * as XLSX from "xlsx";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/roles";
import {
  provisionRoleAccount,
  provisionStudentAndParent,
} from "@/lib/registration/create-accounts";

const directStudentSchema = z.object({
  action: z.literal("direct_student"),
  full_name: z.string().min(2),
  gender: z.enum(["male", "female"]),
  sections: z.array(z.enum(["western", "islamiyya", "tahfiz"])).min(1),
  student_email: z.string().email().optional().or(z.literal("")),
  student_password: z.string().min(6).optional().or(z.literal("")),
  parent_email: z.string().email(),
  parent_phone: z.string().min(6),
  parent_name: z.string().min(2),
});

const directStaffSchema = z.object({
  action: z.literal("direct_staff"),
  full_name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6).optional().or(z.literal("")),
  phone: z.string().optional(),
  role: z.enum(["admin", "bursar", "teacher", "staff", "facilitator"]),
});

const lifecycleSchema = z.object({
  action: z.literal("lifecycle"),
  studentId: z.string().uuid(),
  lifecycleAction: z.enum([
    "new",
    "active",
    "returning",
    "promoted",
    "transferred",
    "suspended",
    "withdrawn",
    "graduated",
    "returning_registered",
  ]),
  notes: z.string().max(300).optional(),
});

const archiveSchema = z.object({
  action: z.literal("archive_student"),
  studentId: z.string().uuid(),
});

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

  const contentType = request.headers.get("content-type") ?? "";

  // Handle multipart Excel/CSV bulk import
  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

    const rowSchema = z.object({
      full_name: z.string().min(2),
      gender: z.enum(["male", "female"]),
      sections: z.string().min(1),
      parent_name: z.string().min(2),
      parent_email: z.string().email(),
      parent_phone: z.coerce.string().min(6),
      student_email: z.string().email().optional(),
      student_password: z.coerce.string().min(6).optional(),
    });

    const errors: Array<{ row: number; error: string }> = [];
    const created: Array<{
      full_name: string;
      admissionNumber: string;
      studentEmail: string;
      studentPassword: string;
      parentEmail: string;
    }> = [];
    let imported = 0;

    for (let i = 0; i < rows.length; i++) {
      const parsedRow = rowSchema.safeParse(rows[i]);
      if (!parsedRow.success) {
        errors.push({
          row: i + 2,
          error: parsedRow.error.issues[0]?.message ?? "Invalid row",
        });
        continue;
      }

      const rawSections = parsedRow.data.sections
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(
          (s): s is "western" | "islamiyya" | "tahfiz" =>
            s === "western" || s === "islamiyya" || s === "tahfiz"
        );

      if (rawSections.length === 0) {
        errors.push({ row: i + 2, error: "No valid sections (western/islamiyya/tahfiz)." });
        continue;
      }

      try {
        const creds = await provisionStudentAndParent(
          {
            full_name: parsedRow.data.full_name,
            gender: parsedRow.data.gender,
            sections: rawSections,
            student_email: parsedRow.data.student_email,
            student_password: parsedRow.data.student_password,
            parent: {
              guardian_name: parsedRow.data.parent_name,
              phone: parsedRow.data.parent_phone,
              email: parsedRow.data.parent_email,
              data_consent: true,
            },
          },
          user.id
        );
        created.push({
          full_name: parsedRow.data.full_name,
          admissionNumber: creds.admissionNumber,
          studentEmail: creds.studentEmail,
          studentPassword: creds.studentPassword,
          parentEmail: creds.parentEmail,
        });
        imported += 1;
      } catch (err) {
        errors.push({
          row: i + 2,
          error: err instanceof Error ? err.message : "Import failed",
        });
      }
    }

    return NextResponse.json({ ok: true, imported, created, errors });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;

  if (action === "direct_student") {
    const parsed = directStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid student fields." }, { status: 400 });
    }
    try {
      const res = await provisionStudentAndParent(
        {
          full_name: parsed.data.full_name,
          gender: parsed.data.gender,
          sections: parsed.data.sections,
          student_email: parsed.data.student_email || undefined,
          student_password: parsed.data.student_password || undefined,
          parent: {
            guardian_name: parsed.data.parent_name,
            phone: parsed.data.parent_phone,
            email: parsed.data.parent_email,
            data_consent: true,
          },
        },
        user.id
      );
      return NextResponse.json({ ok: true, ...res, credentials: res });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed." },
        { status: 500 }
      );
    }
  }

  if (action === "direct_staff") {
    const parsed = directStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid staff fields." }, { status: 400 });
    }
    try {
      const res = await provisionRoleAccount({
        full_name: parsed.data.full_name,
        email: parsed.data.email,
        password: parsed.data.password || undefined,
        phone: parsed.data.phone,
        role: parsed.data.role,
        actorId: user.id,
      });
      return NextResponse.json({ ok: true, staffId: res.userId, credentials: res });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Could not create staff." },
        { status: 500 }
      );
    }
  }

  const supabase = await createClient();

  if (action === "lifecycle") {
    const parsed = lifecycleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid lifecycle action." }, { status: 400 });
    }

    const statusMap: Record<
      string,
      "new" | "active" | "returning" | "promoted" | "transferred" | "suspended" | "withdrawn" | "graduated"
    > = {
      new: "new",
      active: "active",
      returning: "returning",
      promoted: "promoted",
      transferred: "transferred",
      suspended: "suspended",
      returning_registered: "returning",
      withdrawn: "withdrawn",
      graduated: "graduated",
    };

    const nextStatus = statusMap[parsed.data.lifecycleAction] ?? "active";
    await supabase
      .from("students")
      .update({ status: nextStatus })
      .eq("id", parsed.data.studentId);

    const logAction =
      parsed.data.lifecycleAction === "returning"
        ? "returning_registered"
        : ["promoted", "transferred", "withdrawn", "graduated", "returning_registered"].includes(
            parsed.data.lifecycleAction
          )
        ? parsed.data.lifecycleAction
        : "transferred";

    await supabase.from("student_lifecycle_logs").insert({
      student_id: parsed.data.studentId,
      action: logAction,
      notes: parsed.data.notes ?? `Status set to ${nextStatus}`,
      actor_id: user.id,
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "edit_student") {
    const parsed = z
      .object({
        studentId: z.string().uuid(),
        full_name: z.string().min(2).max(150),
        gender: z.enum(["male", "female"]),
        dob: z.string().optional().or(z.literal("")),
        address: z.string().max(300).optional().or(z.literal("")),
        state: z.string().max(80).optional().or(z.literal("")),
        lga: z.string().max(80).optional().or(z.literal("")),
        email: z.string().email().optional().or(z.literal("")),
        new_password: z.string().min(6).optional().or(z.literal("")),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid student update." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: st, error: stErr } = await admin
      .from("students")
      .update({
        full_name: parsed.data.full_name,
        gender: parsed.data.gender,
        dob: parsed.data.dob || null,
        address: parsed.data.address || null,
        state: parsed.data.state || null,
        lga: parsed.data.lga || null,
      })
      .eq("id", parsed.data.studentId)
      .select("profile_id")
      .single();

    if (stErr || !st) {
      return NextResponse.json(
        { error: stErr?.message ?? "Student not found." },
        { status: 500 }
      );
    }

    const profUpdate: Record<string, unknown> = {
      full_name: parsed.data.full_name,
    };
    if (parsed.data.email) {
      profUpdate.email = parsed.data.email.trim().toLowerCase();
    }
    await admin.from("profiles").update(profUpdate).eq("id", st.profile_id);

    const authUpdate: { email?: string; password?: string } = {};
    if (parsed.data.email) authUpdate.email = parsed.data.email.trim().toLowerCase();
    if (parsed.data.new_password) authUpdate.password = parsed.data.new_password;

    if (Object.keys(authUpdate).length > 0) {
      const { error: authErr } = await admin.auth.admin.updateUserById(
        st.profile_id,
        authUpdate
      );
      if (authErr) {
        return NextResponse.json({ error: authErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({ ok: true });
  }

  if (action === "change_class_bulk") {
    const parsed = z
      .object({
        student_ids: z.array(z.string().uuid()).min(1),
        section_id: z.string().uuid(),
        class_id: z.string().uuid(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Select at least one student, a section, and a class." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: session } = await admin
      .from("academic_sessions")
      .select("id")
      .eq("is_current", true)
      .maybeSingle();

    if (!session) {
      return NextResponse.json(
        { error: "No active academic session found." },
        { status: 400 }
      );
    }

    let updated = 0;
    for (const studentId of parsed.data.student_ids) {
      const { data: existing } = await admin
        .from("student_enrollments")
        .select("id")
        .eq("student_id", studentId)
        .eq("section_id", parsed.data.section_id)
        .eq("is_active", true)
        .maybeSingle();

      if (existing) {
        await admin
          .from("student_enrollments")
          .update({ class_id: parsed.data.class_id })
          .eq("id", existing.id);
      } else {
        await admin.from("student_enrollments").insert({
          student_id: studentId,
          section_id: parsed.data.section_id,
          class_id: parsed.data.class_id,
          session_id: session.id,
          is_active: true,
        });
      }
      updated++;
    }

    return NextResponse.json({ ok: true, count: updated });
  }

  if (action === "archive_student") {
    const parsed = archiveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid student ID." }, { status: 400 });
    }
    const { error } = await supabase
      .from("students")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", parsed.data.studentId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
