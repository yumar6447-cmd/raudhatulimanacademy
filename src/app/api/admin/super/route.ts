import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import * as XLSX from "xlsx";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext, type UserRole } from "@/lib/auth/roles";
import { provisionRoleAccount } from "@/lib/registration/create-accounts";
import {
  generateSchoolEmail,
  generateStrongPassword,
} from "@/lib/auth/credentials";

const ROLES_ENUM = z.enum([
  "admin",
  "bursar",
  "teacher",
  "staff",
  "facilitator",
  "parent",
  "student",
]);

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

  const admin = createAdminClient();
  const contentType = request.headers.get("content-type") ?? "";

  // Bulk Import Accounts for ANY Role (Excel / CSV)
  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("file");
    const defaultRoleRaw = formData.get("default_role");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

    const created: Array<{
      full_name: string;
      role: string;
      email: string;
      password: string;
      admissionNumber?: string;
    }> = [];
    const errors: Array<{ row: number; error: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const fullName = String(r.full_name ?? r.name ?? "").trim();
      const rawRole = String(r.role ?? defaultRoleRaw ?? "student")
        .trim()
        .toLowerCase();
      const parsedRole = ROLES_ENUM.safeParse(rawRole);

      if (fullName.length < 2 || !parsedRole.success) {
        errors.push({
          row: i + 2,
          error: "Requires valid full_name and role.",
        });
        continue;
      }

      const email = r.email
        ? String(r.email).trim().toLowerCase()
        : generateSchoolEmail(fullName, parsedRole.data);
      const password = r.password
        ? String(r.password).trim()
        : generateStrongPassword();
      const phone = r.phone ? String(r.phone).trim() : undefined;
      const gender =
        String(r.gender ?? "male").toLowerCase() === "female"
          ? "female"
          : "male";

      try {
        const res = await provisionRoleAccount({
          full_name: fullName,
          email,
          password,
          phone,
          role: parsedRole.data,
          gender,
          actorId: user.id,
        });
        created.push({
          full_name: fullName,
          role: parsedRole.data,
          email: res.email,
          password: res.password,
          admissionNumber: res.admissionNumber,
        });
      } catch (err) {
        errors.push({
          row: i + 2,
          error: err instanceof Error ? err.message : "Failed",
        });
      }
    }

    return NextResponse.json({
      ok: true,
      imported: created.length,
      created,
      errors,
    });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;

  if (action === "create_login") {
    const parsed = z
      .object({
        full_name: z.string().min(2).max(150),
        email: z.string().email().optional().or(z.literal("")),
        password: z.string().min(6).max(128).optional().or(z.literal("")),
        phone: z.string().max(40).optional(),
        gender: z.enum(["male", "female"]).optional(),
        role: ROLES_ENUM,
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login fields." },
        { status: 400 }
      );
    }

    try {
      const res = await provisionRoleAccount({
        full_name: parsed.data.full_name,
        email: parsed.data.email || undefined,
        password: parsed.data.password || undefined,
        phone: parsed.data.phone,
        role: parsed.data.role,
        gender: parsed.data.gender,
        actorId: user.id,
      });
      return NextResponse.json({ ok: true, credentials: res });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed." },
        { status: 500 }
      );
    }
  }

  if (action === "update_login") {
    const parsed = z
      .object({
        user_id: z.string().uuid(),
        full_name: z.string().min(2).max(150).optional(),
        email: z.string().email().optional(),
        phone: z.string().max(40).optional(),
        role: ROLES_ENUM,
        status: z.enum(["active", "suspended", "archived"]),
        new_password: z.string().min(6).optional().or(z.literal("")),
        generate_new_password: z.boolean().optional(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update." }, { status: 400 });
    }

    const updateProfile: Record<string, unknown> = {
      role: parsed.data.role,
      status: parsed.data.status,
    };
    if (parsed.data.full_name) updateProfile.full_name = parsed.data.full_name;
    if (parsed.data.email)
      updateProfile.email = parsed.data.email.trim().toLowerCase();
    if (parsed.data.phone !== undefined) updateProfile.phone = parsed.data.phone;

    await admin.from("profiles").update(updateProfile).eq("id", parsed.data.user_id);

    // Sync full_name to students table if this account is a student
    if (parsed.data.role === "student" && parsed.data.full_name) {
      await admin
        .from("students")
        .update({ full_name: parsed.data.full_name })
        .eq("profile_id", parsed.data.user_id);
    }

    let generatedPassword: string | null = null;
    const passwordToSet = parsed.data.generate_new_password
      ? (generatedPassword = generateStrongPassword())
      : parsed.data.new_password || undefined;

    const authUpdate: { email?: string; password?: string } = {};
    if (parsed.data.email) authUpdate.email = parsed.data.email.trim().toLowerCase();
    if (passwordToSet) authUpdate.password = passwordToSet;

    if (Object.keys(authUpdate).length > 0) {
      const { error: authUpdErr } = await admin.auth.admin.updateUserById(
        parsed.data.user_id,
        authUpdate
      );
      if (authUpdErr) {
        return NextResponse.json({ error: authUpdErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({ ok: true, generatedPassword });
  }

  if (action === "delete_login") {
    const parsed = z.object({ user_id: z.string().uuid() }).safeParse(body);
    if (!parsed.success || parsed.data.user_id === user.id) {
      return NextResponse.json(
        { error: "Cannot delete current active Super Admin." },
        { status: 400 }
      );
    }

    const { error } = await admin.auth.admin.deleteUser(parsed.data.user_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "review_registration_request") {
    const parsed = z
      .object({
        request_id: z.string().uuid(),
        decision: z.enum(["approved", "rejected"]),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const { data: reqRow } = await admin
      .from("account_registration_requests")
      .select("*")
      .eq("id", parsed.data.request_id)
      .single();

    if (!reqRow || reqRow.status !== "pending") {
      return NextResponse.json(
        { error: "Registration request not found or already reviewed." },
        { status: 400 }
      );
    }

    if (parsed.data.decision === "rejected") {
      await admin
        .from("account_registration_requests")
        .update({
          status: "rejected",
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", reqRow.id);
      return NextResponse.json({ ok: true });
    }

    const extra = (reqRow.extra_data as Record<string, string>) ?? {};
    const normalizedEmail = reqRow.email.trim().toLowerCase();
    let approvedUserId: string | null = null;
    let credentials: {
      userId: string;
      email: string;
      password: string;
      admissionNumber?: string;
    } | null = null;

    try {
      credentials = await provisionRoleAccount({
        full_name: reqRow.full_name,
        email: normalizedEmail,
        password: extra.initial_password || undefined,
        phone: reqRow.phone ?? undefined,
        role: reqRow.requested_role as UserRole,
        gender: (reqRow.gender as "male" | "female") ?? "male",
        actorId: user.id,
      });
      approvedUserId = credentials.userId;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Approval failed.";
      if (
        !msg.toLowerCase().includes("already") &&
        !msg.toLowerCase().includes("exists")
      ) {
        return NextResponse.json({ error: msg }, { status: 500 });
      }

      // Existing auth user: find them in auth.users, upsert profiles + role table, and activate
      const { data: usersPage } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const authMatch = usersPage?.users.find(
        (u) => u.email?.toLowerCase() === normalizedEmail
      );

      if (!authMatch) {
        return NextResponse.json(
          { error: "Existing auth user could not be located." },
          { status: 500 }
        );
      }

      approvedUserId = authMatch.id;
      if (extra.initial_password) {
        await admin.auth.admin.updateUserById(authMatch.id, {
          password: extra.initial_password,
          email_confirm: true,
        });
      }

      const { error: profErr } = await admin.from("profiles").upsert({
        id: authMatch.id,
        full_name: reqRow.full_name,
        email: normalizedEmail,
        phone: reqRow.phone ?? null,
        role: reqRow.requested_role as UserRole,
        status: "active",
      });

      if (profErr) {
        return NextResponse.json({ error: profErr.message }, { status: 500 });
      }

      if (reqRow.requested_role === "student") {
        const { data: existingSt } = await admin
          .from("students")
          .select("id")
          .eq("profile_id", authMatch.id)
          .maybeSingle();
        if (!existingSt) {
          await admin.from("students").insert({
            profile_id: authMatch.id,
            admission_number: "",
            full_name: reqRow.full_name,
            gender: (reqRow.gender as "male" | "female") ?? "male",
            status: "active",
          });
        }
      } else if (reqRow.requested_role === "parent") {
        const { data: existingPar } = await admin
          .from("parents")
          .select("id")
          .eq("profile_id", authMatch.id)
          .maybeSingle();
        if (!existingPar) {
          await admin.from("parents").insert({
            profile_id: authMatch.id,
            guardian_name: reqRow.full_name,
            phones: reqRow.phone ? [reqRow.phone] : [],
            email: normalizedEmail,
            data_consent: true,
          });
        }
      }
    }

    const { error: updErr } = await admin
      .from("account_registration_requests")
      .update({
        status: "approved",
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", reqRow.id);

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      approvedUserId,
      credentials,
      approvedProfile: {
        id: approvedUserId,
        full_name: reqRow.full_name,
        email: normalizedEmail,
        phone: reqRow.phone ?? null,
        role: reqRow.requested_role,
        status: "active",
        created_at: new Date().toISOString(),
      },
    });
  }

  if (action === "upsert_section") {
    const parsed = z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().min(2).max(120),
        description: z.string().max(400).optional(),
        is_active: z.boolean().default(true),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid section." }, { status: 400 });
    }

    if (parsed.data.id) {
      const { error } = await admin
        .from("sections")
        .update({
          name: parsed.data.name,
          description: parsed.data.description ?? null,
          is_active: parsed.data.is_active,
        })
        .eq("id", parsed.data.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  }

  if (action === "create_session") {
    const parsed = z
      .object({
        name: z.string().min(4).max(30),
        set_current: z.boolean().default(true),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid session." }, { status: 400 });
    }

    if (parsed.data.set_current) {
      await admin
        .from("academic_sessions")
        .update({ is_current: false })
        .neq("id", "00000000-0000-0000-0000-000000000000");
    }

    const { data: session, error } = await admin
      .from("academic_sessions")
      .insert({
        name: parsed.data.name,
        is_current: parsed.data.set_current,
      })
      .select("id")
      .single();

    if (error || !session) {
      return NextResponse.json(
        { error: error?.message ?? "Failed to create session." },
        { status: 500 }
      );
    }

    await admin.from("terms").insert([
      { session_id: session.id, name: "First", is_current: true },
      { session_id: session.id, name: "Second", is_current: false },
      { session_id: session.id, name: "Third", is_current: false },
    ]);

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
