import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext, USER_ROLES } from "@/lib/auth/roles";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }
  const user = await getCurrentUserContext();
  if (!user || !user.roles.includes("admin") || user.aal !== "aal2") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const admin = createAdminClient();
  const [{ data: profiles }, { data: appointments, error }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, email, role, status")
      .order("full_name"),
    admin
      .from("user_roles")
      .select("id, user_id, role, status, started_at, ended_at, notes")
      .order("started_at", { ascending: false }),
  ]);

  if (error) {
    return NextResponse.json(
      {
        error:
          "Run migration 0013_multi_role_appointments.sql in Supabase SQL Editor to enable multi-role appointments.",
        profiles: profiles ?? [],
        appointments: [],
      },
      { status: 200 }
    );
  }

  return NextResponse.json({
    profiles: profiles ?? [],
    appointments: appointments ?? [],
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }
  const user = await getCurrentUserContext();
  if (!user || !user.roles.includes("admin") || user.aal !== "aal2") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;
  const admin = createAdminClient();
  const supabase = await createClient();

  if (action === "add_appointment") {
    const parsed = z
      .object({
        user_id: z.string().uuid(),
        role: z.enum(USER_ROLES),
        notes: z.string().max(300).optional(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Select a user and a valid role." },
        { status: 400 }
      );
    }

    const { data: existing } = await admin
      .from("user_roles")
      .select("id")
      .eq("user_id", parsed.data.user_id)
      .eq("role", parsed.data.role)
      .eq("status", "active")
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "This user already has that active appointment." },
        { status: 409 }
      );
    }

    const { error } = await admin.from("user_roles").insert({
      user_id: parsed.data.user_id,
      role: parsed.data.role,
      status: "active",
      notes: parsed.data.notes || null,
      assigned_by: user.id,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "appointment_added",
      entity_type: "user_roles",
      entity_id: parsed.data.user_id,
      details: { role: parsed.data.role, notes: parsed.data.notes ?? null },
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "end_appointment") {
    const parsed = z
      .object({
        appointment_id: z.string().uuid(),
        notes: z.string().max(300).optional(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid appointment ID." },
        { status: 400 }
      );
    }

    const { data: appt } = await admin
      .from("user_roles")
      .select("id, user_id, role")
      .eq("id", parsed.data.appointment_id)
      .single();

    if (!appt) {
      return NextResponse.json(
        { error: "Appointment not found." },
        { status: 404 }
      );
    }

    // Keep history — never delete! Just mark ended with timestamp.
    const { error } = await admin
      .from("user_roles")
      .update({
        status: "ended",
        ended_at: new Date().toISOString(),
        ended_by: user.id,
        notes: parsed.data.notes || undefined,
      })
      .eq("id", appt.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Prevent locking out an account that still has other active roles
    const { data: remaining } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", appt.user_id)
      .eq("status", "active");

    if (remaining && remaining.length > 0) {
      const stillHasPrimary = remaining.some((r) => r.role === appt.role);
      if (!stillHasPrimary) {
        await admin
          .from("profiles")
          .update({ role: remaining[0].role })
          .eq("id", appt.user_id);
      }
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "appointment_ended",
      entity_type: "user_roles",
      entity_id: appt.user_id,
      details: { role: appt.role, appointment_id: appt.id },
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
