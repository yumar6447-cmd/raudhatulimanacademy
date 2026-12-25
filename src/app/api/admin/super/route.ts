import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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
  const admin = createAdminClient();

  if (action === "create_login") {
    const parsed = z
      .object({
        full_name: z.string().min(2).max(150),
        email: z.string().email(),
        password: z.string().min(6).max(128),
        role: z.enum([
          "admin",
          "bursar",
          "teacher",
          "staff",
          "facilitator",
          "parent",
          "student",
        ]),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login fields." },
        { status: 400 }
      );
    }

    const { data: authUser, error: authErr } =
      await admin.auth.admin.createUser({
        email: parsed.data.email.trim().toLowerCase(),
        password: parsed.data.password,
        email_confirm: true,
      });

    if (authErr || !authUser.user) {
      return NextResponse.json(
        { error: authErr?.message ?? "Could not create login." },
        { status: 500 }
      );
    }

    const { error: pErr } = await admin.from("profiles").insert({
      id: authUser.user.id,
      full_name: parsed.data.full_name,
      email: parsed.data.email.trim().toLowerCase(),
      role: parsed.data.role,
      status: "active",
    });

    if (pErr) return NextResponse.json({ error: pErr.message }, { status: 500 });

    await admin.from("audit_logs").insert({
      actor_id: user.id,
      action: "super_admin_create_login",
      table_name: "profiles",
      record_id: authUser.user.id,
      new_data: { email: parsed.data.email, role: parsed.data.role },
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "update_login") {
    const parsed = z
      .object({
        user_id: z.string().uuid(),
        role: z.enum([
          "admin",
          "bursar",
          "teacher",
          "staff",
          "facilitator",
          "parent",
          "student",
        ]),
        status: z.enum(["active", "suspended", "archived"]),
        new_password: z.string().min(6).optional(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update." }, { status: 400 });
    }

    await admin
      .from("profiles")
      .update({ role: parsed.data.role, status: parsed.data.status })
      .eq("id", parsed.data.user_id);

    if (parsed.data.new_password) {
      await admin.auth.admin.updateUserById(parsed.data.user_id, {
        password: parsed.data.new_password,
      });
    }

    return NextResponse.json({ ok: true });
  }

  if (action === "delete_login") {
    const parsed = z.object({ user_id: z.string().uuid() }).safeParse(body);
    if (!parsed.success || parsed.data.user_id === user.id) {
      return NextResponse.json(
        { error: "Cannot delete current active Super Admin." },
        { status: 400 }
      );
    }

    await admin.auth.admin.deleteUser(parsed.data.user_id);
    return NextResponse.json({ ok: true });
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
