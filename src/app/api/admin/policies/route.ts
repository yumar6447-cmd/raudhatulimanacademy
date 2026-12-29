import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ policies: [], windows: [], programs: [] });
  }
  const user = await getCurrentUserContext();
  if (!user || !user.roles.includes("admin") || user.aal !== "aal2") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const supabase = await createClient();
  const [{ data: policies }, { data: windows }, { data: programs }] =
    await Promise.all([
      supabase.from("school_policies").select("*").order("updated_at", { ascending: false }),
      supabase.from("registration_windows").select("*").order("created_at", { ascending: false }),
      supabase.from("school_programs").select("*").order("created_at", { ascending: false }),
    ]);

  return NextResponse.json({
    policies: policies ?? [],
    windows: windows ?? [],
    programs: programs ?? [],
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const user = await getCurrentUserContext();
  if (!user || !user.roles.includes("admin") || user.aal !== "aal2") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;
  const supabase = await createClient();

  if (action === "update_agreement") {
    const parsed = z
      .object({
        title: z.string().min(3).max(200),
        version: z.string().min(1).max(30),
        body: z.string().min(10).max(10000),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid agreement content." }, { status: 400 });
    }
    const { error } = await supabase.from("school_policies").upsert(
      {
        policy_key: "registration_agreement",
        title: parsed.data.title,
        version: parsed.data.version,
        body: parsed.data.body,
        status: "published",
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "policy_key" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "set_window") {
    const parsed = z
      .object({
        section_id: z.string().uuid().optional().nullable(),
        class_id: z.string().uuid().optional().nullable(),
        is_open: z.boolean(),
        capacity_limit: z.coerce.number().int().min(0).optional().nullable(),
        opens_at: z.string().optional().nullable(),
        closes_at: z.string().optional().nullable(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid registration window." }, { status: 400 });
    }
    const { error } = await supabase.from("registration_windows").insert({
      section_id: parsed.data.section_id || null,
      class_id: parsed.data.class_id || null,
      is_open: parsed.data.is_open,
      capacity_limit: parsed.data.capacity_limit ?? null,
      opens_at: parsed.data.opens_at || null,
      closes_at: parsed.data.closes_at || null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "hide_reversed_payment") {
    const parsed = z
      .object({
        payment_id: z.string().uuid(),
        hidden: z.boolean(),
        reason: z.string().max(200).optional(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment ID." }, { status: 400 });
    }
    // Only allow hiding reversed payments — never delete payment records or alter balances
    const { data: pay } = await supabase
      .from("payments")
      .select("status")
      .eq("id", parsed.data.payment_id)
      .single();
    if (!pay || pay.status !== "reversed") {
      return NextResponse.json(
        { error: "Only reversed payments can be hidden from portals." },
        { status: 400 }
      );
    }
    const { error } = await supabase
      .from("payments")
      .update({
        hidden_from_portals: parsed.data.hidden,
        hidden_reason: parsed.data.reason ?? null,
      })
      .eq("id", parsed.data.payment_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "save_program") {
    const parsed = z
      .object({
        item_type: z.enum(["program", "project"]),
        title: z.string().min(2).max(160),
        description: z.string().max(2000).optional(),
        status: z.enum(["draft", "published", "archived"]).default("draft"),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid program/project." }, { status: 400 });
    }
    const { error } = await supabase.from("school_programs").insert({
      item_type: parsed.data.item_type,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      status: parsed.data.status,
      created_by: user.id,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
