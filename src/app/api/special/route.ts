import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { estimateCampaignCostNaira } from "@/lib/notifications/mailer";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const user = await getCurrentUserContext();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const action = body?.action;
  const supabase = await createClient();

  if (action === "estimate_cost") {
    const channel = body?.channel === "whatsapp" ? "whatsapp" : "sms";
    const count = Math.max(0, Number(body?.recipient_count ?? 0));
    return NextResponse.json(estimateCampaignCostNaira(channel, count));
  }

  if (action === "create_qr_credential") {
    if (!user.roles.includes("admin")) {
      return NextResponse.json({ error: "Admin only" }, { status: 403 });
    }
    const parsed = z
      .object({
        holder_name: z.string().min(2).max(150),
        credential_type: z.enum(["student_id", "staff_id", "certificate"]),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid credential data" }, { status: 400 });
    }
    const token = crypto.randomBytes(12).toString("hex");
    const { data, error } = await supabase
      .from("qr_credentials")
      .insert({
        token,
        holder_name: parsed.data.holder_name,
        credential_type: parsed.data.credential_type,
        is_valid: true,
      })
      .select("id, token, holder_name, credential_type, issued_date, is_valid")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, credential: data });
  }

  if (action === "create_award") {
    if (!user.roles.includes("admin")) {
      return NextResponse.json({ error: "Admin only" }, { status: 403 });
    }
    const parsed = z
      .object({
        award_type: z.enum(["student_of_month", "staff_of_month", "badge"]),
        recipient_name: z.string().min(2).max(150),
        badge_title: z.string().min(2).max(120),
        period_label: z.string().min(2).max(60),
        notes: z.string().max(400).optional(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid award data" }, { status: 400 });
    }
    const { error } = await supabase.from("recognition_awards").insert({
      ...parsed.data,
      is_published: true,
      created_by: user.id,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "create_musabaqa") {
    if (!user.roles.includes("admin")) {
      return NextResponse.json({ error: "Admin only" }, { status: 403 });
    }
    const parsed = z
      .object({
        title: z.string().min(2).max(160),
        category: z.string().min(2).max(100),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid competition" }, { status: 400 });
    }
    const { data, error } = await supabase
      .from("musabaqa_competitions")
      .insert({
        title: parsed.data.title,
        category: parsed.data.category,
        rankings_released: false,
        status: "draft",
        created_by: user.id,
      })
      .select("id")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, id: data?.id });
  }

  if (action === "add_musabaqa_score") {
    if (!user.roles.includes("admin") && !user.roles.includes("teacher")) {
      return NextResponse.json({ error: "Judges/Admin only" }, { status: 403 });
    }
    const parsed = z
      .object({
        competition_id: z.string().uuid(),
        contestant_name: z.string().min(2).max(150),
        section_name: z.string().max(80).optional(),
        tajweed_score: z.coerce.number().min(0).max(100),
        memorization_score: z.coerce.number().min(0).max(100),
        voice_score: z.coerce.number().min(0).max(100),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid score entry" }, { status: 400 });
    }
    const { error } = await supabase.from("musabaqa_entries").insert({
      ...parsed.data,
      judge_name: user.fullName,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "release_musabaqa") {
    if (!user.roles.includes("admin")) {
      return NextResponse.json({ error: "Admin only" }, { status: 403 });
    }
    const { error } = await supabase
      .from("musabaqa_competitions")
      .update({ rankings_released: true, status: "published" })
      .eq("id", String(body?.competition_id));
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "save_campaign_draft") {
    if (!user.roles.includes("admin")) {
      return NextResponse.json({ error: "Admin only" }, { status: 403 });
    }
    const parsed = z
      .object({
        channel: z.enum(["whatsapp", "sms"]),
        audience: z.string().min(2).max(120),
        message_body: z.string().min(5).max(1000),
        recipient_count: z.coerce.number().int().min(0),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reminder campaign" }, { status: 400 });
    }
    const est = estimateCampaignCostNaira(
      parsed.data.channel,
      parsed.data.recipient_count
    );
    const { error } = await supabase.from("messaging_campaigns").insert({
      ...parsed.data,
      estimated_cost_naira: est.totalCostNaira,
      status: "draft",
      created_by: user.id,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, estimate: est });
  }

  if (action === "cast_secret_ballot") {
    const parsed = z
      .object({
        election_id: z.string().uuid(),
        candidate_id: z.string().uuid(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid ballot" }, { status: 400 });
    }
    const { error: recErr } = await supabase
      .from("prefect_voter_receipts")
      .insert({ election_id: parsed.data.election_id, voter_id: user.id });
    if (recErr) {
      return NextResponse.json(
        { error: "You have already voted in this election." },
        { status: 409 }
      );
    }
    const { error: bErr } = await supabase.from("prefect_ballots").insert({
      election_id: parsed.data.election_id,
      candidate_id: parsed.data.candidate_id,
    });
    if (bErr) return NextResponse.json({ error: bErr.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
