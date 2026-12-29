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
  requested_classes: z.record(z.string()).optional(),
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
          requested_classes: parsed.data.requested_classes,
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
        admission_number: z.string().min(3).max(50).optional().or(z.literal("")),
        gender: z.enum(["male", "female"]),
        dob: z.string().optional().or(z.literal("")),
        address: z.string().max(300).optional().or(z.literal("")),
        state: z.string().max(80).optional().or(z.literal("")),
        lga: z.string().max(80).optional().or(z.literal("")),
        email: z.string().email().optional().or(z.literal("")),
        new_password: z.string().min(6).optional().or(z.literal("")),
        account_status: z.enum(["active", "suspended"]).optional(),
        parent_name: z.string().max(150).optional().or(z.literal("")),
        parent_phone: z.string().max(40).optional().or(z.literal("")),
        enrollments: z
          .array(
            z.object({
              section_id: z.string().uuid(),
              class_id: z.string().uuid(),
            })
          )
          .optional(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid student update." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Prevent duplicate admission numbers when Super Admin changes admission_number
    if (parsed.data.admission_number?.trim()) {
      const adm = parsed.data.admission_number.trim();
      const { data: dup } = await admin
        .from("students")
        .select("id")
        .eq("admission_number", adm)
        .neq("id", parsed.data.studentId)
        .maybeSingle();
      if (dup) {
        return NextResponse.json(
          { error: `Admission number "${adm}" is already assigned to another student.` },
          { status: 409 }
        );
      }
    }

    const studentUpdate: Record<string, unknown> = {
      full_name: parsed.data.full_name,
      gender: parsed.data.gender,
      dob: parsed.data.dob || null,
      address: parsed.data.address || null,
      state: parsed.data.state || null,
      lga: parsed.data.lga || null,
    };
    if (parsed.data.admission_number?.trim()) {
      studentUpdate.admission_number = parsed.data.admission_number.trim();
    }

    const { data: st, error: stErr } = await admin
      .from("students")
      .update(studentUpdate)
      .eq("id", parsed.data.studentId)
      .select("profile_id, admission_number")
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
    if (parsed.data.account_status) {
      profUpdate.status = parsed.data.account_status;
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

    // Update linked primary parent contact if provided
    if (parsed.data.parent_name?.trim() || parsed.data.parent_phone?.trim()) {
      const { data: link } = await admin
        .from("student_parents")
        .select("parent_id")
        .eq("student_id", parsed.data.studentId)
        .limit(1)
        .maybeSingle();
      if (link?.parent_id) {
        const pUpdate: Record<string, unknown> = {};
        if (parsed.data.parent_name?.trim()) pUpdate.full_name = parsed.data.parent_name.trim();
        if (parsed.data.parent_phone?.trim()) pUpdate.phone = parsed.data.parent_phone.trim();
        await admin.from("profiles").update(pUpdate).eq("id", link.parent_id);
      }
    }

    // Add, Edit, or Change registered student's classes per section
    if (parsed.data.enrollments) {
      const [{ data: session }, { data: term }] = await Promise.all([
        admin
          .from("academic_sessions")
          .select("id")
          .eq("is_current", true)
          .maybeSingle(),
        admin
          .from("terms")
          .select("id")
          .eq("is_current", true)
          .maybeSingle(),
      ]);

      if (session && term) {
        const wantedSecIds = new Set(
          parsed.data.enrollments.map((e) => e.section_id)
        );
        // Remove active enrollments for unchecked sections
        const { data: currentEnrs } = await admin
          .from("student_enrollments")
          .select("id, section_id")
          .eq("student_id", parsed.data.studentId)
          .eq("session_id", session.id)
          .eq("term_id", term.id);

        for (const cur of currentEnrs ?? []) {
          if (!wantedSecIds.has(cur.section_id)) {
            await admin
              .from("student_enrollments")
              .delete()
              .eq("id", cur.id);
          }
        }

        for (const item of parsed.data.enrollments) {
          const { data: existing } = await admin
            .from("student_enrollments")
            .select("id")
            .eq("student_id", parsed.data.studentId)
            .eq("section_id", item.section_id)
            .eq("session_id", session.id)
            .eq("term_id", term.id)
            .maybeSingle();

          if (existing) {
            await admin
              .from("student_enrollments")
              .update({ class_id: item.class_id, status: "active" })
              .eq("id", existing.id);
          } else {
            await admin.from("student_enrollments").insert({
              student_id: parsed.data.studentId,
              section_id: item.section_id,
              class_id: item.class_id,
              session_id: session.id,
              term_id: term.id,
              status: "active",
            });
          }
        }
      }
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "super_admin_edit_student",
      entity_type: "students",
      entity_id: parsed.data.studentId,
      details: {
        admission_number: st.admission_number,
        full_name: parsed.data.full_name,
        account_status: parsed.data.account_status ?? null,
      },
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "quick_add_class") {
    const parsed = z
      .object({
        section_id: z.string().uuid(),
        name: z.string().min(2).max(80),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Select a section and enter a valid class name." },
        { status: 400 }
      );
    }
    const admin = createAdminClient();
    const { data: createdClass, error } = await admin
      .from("classes")
      .insert({
        section_id: parsed.data.section_id,
        name: parsed.data.name.trim(),
        is_active: true,
      })
      .select("id, name, section_id")
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, createdClass });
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
    const [{ data: session }, { data: term }] = await Promise.all([
      admin
        .from("academic_sessions")
        .select("id")
        .eq("is_current", true)
        .maybeSingle(),
      admin
        .from("terms")
        .select("id")
        .eq("is_current", true)
        .maybeSingle(),
    ]);

    if (!session || !term) {
      return NextResponse.json(
        { error: "No active academic session or term found." },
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
        .eq("session_id", session.id)
        .eq("term_id", term.id)
        .maybeSingle();

      if (existing) {
        await admin
          .from("student_enrollments")
          .update({ class_id: parsed.data.class_id, status: "active" })
          .eq("id", existing.id);
      } else {
        await admin.from("student_enrollments").insert({
          student_id: studentId,
          section_id: parsed.data.section_id,
          class_id: parsed.data.class_id,
          session_id: session.id,
          term_id: term.id,
          status: "active",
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
    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "archive_student",
      entity_type: "students",
      entity_id: parsed.data.studentId,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "restore_student") {
    const parsed = archiveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid student ID." }, { status: 400 });
    }
    const { error } = await supabase
      .from("students")
      .update({ archived_at: null, status: "active" })
      .eq("id", parsed.data.studentId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "restore_student",
      entity_type: "students",
      entity_id: parsed.data.studentId,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete_student") {
    const parsed = archiveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid student ID." }, { status: 400 });
    }
    const admin = createAdminClient();
    // Protect financial/payment integrity: never delete if invoices/receipts exist
    const { data: invs } = await admin
      .from("invoices")
      .select("id")
      .eq("student_id", parsed.data.studentId)
      .limit(1);
    if (invs && invs.length > 0) {
      return NextResponse.json(
        {
          error:
            "This student has financial/invoice history and cannot be permanently deleted. Use Archive instead.",
        },
        { status: 409 }
      );
    }

    const { data: st } = await admin
      .from("students")
      .select("profile_id, full_name, admission_number")
      .eq("id", parsed.data.studentId)
      .single();

    if (!st) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const { error: delErr } = await admin
      .from("students")
      .delete()
      .eq("id", parsed.data.studentId);
    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "delete_student",
      entity_type: "students",
      entity_id: parsed.data.studentId,
      details: { full_name: st.full_name, admission_number: st.admission_number },
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
